import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest'
import { buildApp } from '../app.js'
import { getDb } from '../db.js'
import { requireAdmin, requireAuth } from './guards.js'

const DOMAIN = '@auth.test.invalid'
const PASSWORD = 'Abcdefg1'
const account = { name: 'Ana', email: `ana${DOMAIN}`, password: PASSWORD }

describe.skipIf(!process.env.DATABASE_URL)('auth API (C-001)', () => {
  let app: ReturnType<typeof buildApp>['app']

  const clean = () => getDb().user.deleteMany({ where: { email: { endsWith: DOMAIN } } })
  const post = (url: string, payload?: object) => app.inject({ method: 'POST', url, payload })
  const me = (token?: string) =>
    app.inject({ method: 'GET', url: '/api/auth/me', cookies: token ? { pp_session: token } : {} })
  const session = (res: Awaited<ReturnType<typeof post>>) => res.cookies.find((c) => c.name === 'pp_session')

  beforeEach(async () => {
    await clean()
    app = buildApp().app
    app.get('/test/admin', { preHandler: [requireAuth, requireAdmin] }, async () => ({ ok: true }))
  })
  afterEach(() => app.close())
  afterAll(clean)

  describe('register', () => {
    it('creates a host, signs them in and never returns the password', async () => {
      const res = await post('/api/auth/register', account)
      expect(res.statusCode).toBe(201)
      expect(res.json()).toEqual({
        user: { id: expect.any(String), name: 'Ana', email: account.email, role: 'HOST' },
      })
      expect(session(res)).toMatchObject({ httpOnly: true, sameSite: 'Lax', path: '/', maxAge: 48 * 60 * 60 })
    })

    it('signs a token that expires after 48 hours', async () => {
      const token = session(await post('/api/auth/register', account))!.value
      const claims = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString())
      expect(claims.exp - claims.iat).toBe(48 * 60 * 60)
      expect(claims.role).toBe('HOST')
    })

    it('stores a bcrypt hash, not the password', async () => {
      await post('/api/auth/register', account)
      const row = await getDb().user.findUniqueOrThrow({ where: { email: account.email } })
      expect(row.passwordHash).toMatch(/^\$2[aby]\$10\$/)
      expect(row.passwordHash).not.toContain(PASSWORD)
    })

    it('trims and lowercases the email', async () => {
      const res = await post('/api/auth/register', { ...account, email: `  ANA${DOMAIN.toUpperCase()} ` })
      expect(res.json().user.email).toBe(account.email)
    })

    it('rejects an email that is already used, whatever its case', async () => {
      await post('/api/auth/register', account)
      const res = await post('/api/auth/register', { ...account, email: account.email.toUpperCase() })
      expect(res.statusCode).toBe(409)
      expect(res.json().message).toMatch(/already/i)
    })

    it('cannot be used to create an admin', async () => {
      const res = await post('/api/auth/register', { ...account, role: 'ADMIN' })
      expect(res.json().user.role).toBe('HOST')
    })

    it.each([
      ['name', { name: '   ' }],
      ['name', { name: 'a'.repeat(51) }],
      ['email', { email: 'not-an-email' }],
      ['password', { password: 'abcdefg1' }],
    ])('rejects a bad %s', async (field, change) => {
      const res = await post('/api/auth/register', { ...account, ...change })
      expect(res.statusCode).toBe(400)
      expect(res.json().errors[field]).toEqual(expect.any(String))
    })

    it('rejects a missing body', async () => {
      expect((await post('/api/auth/register')).statusCode).toBe(400)
    })
  })

  describe('login', () => {
    beforeEach(async () => {
      await post('/api/auth/register', account)
    })

    it('signs in with the right password, whatever the email case', async () => {
      const res = await post('/api/auth/login', { email: account.email.toUpperCase(), password: PASSWORD })
      expect(res.statusCode).toBe(200)
      expect(res.json().user.email).toBe(account.email)
      expect(session(res)?.httpOnly).toBe(true)
    })

    it('answers the same for a wrong password, an unknown email and a disabled account', async () => {
      const wrong = await post('/api/auth/login', { email: account.email, password: 'Wrong1234' })
      const unknown = await post('/api/auth/login', { email: `no${DOMAIN}`, password: PASSWORD })
      await getDb().user.update({ where: { email: account.email }, data: { isActive: false } })
      const disabled = await post('/api/auth/login', { email: account.email, password: PASSWORD })
      for (const res of [wrong, unknown, disabled]) {
        expect(res.statusCode).toBe(401)
        expect(res.json()).toEqual(wrong.json())
        expect(session(res)).toBeUndefined()
      }
    })

    it('blocks the 11th attempt in a minute with a friendly explanation', async () => {
      const attempt = () => post('/api/auth/login', { email: account.email, password: 'Wrong1234' })
      for (let i = 0; i < 10; i++) expect((await attempt()).statusCode).toBe(401)
      const res = await attempt()
      expect(res.statusCode).toBe(429)
      expect(res.json().message).toMatch(/too many login attempts/i)
      expect(res.json().message).toMatch(/security/i)
      expect(Number(res.headers['retry-after'])).toBeGreaterThan(0)
    })
  })

  it('counts login attempts per client address, as given by the proxy in front', async () => {
    const attempt = (forwardedFor: string) =>
      app.inject({
        method: 'POST',
        url: '/api/auth/login',
        payload: { email: `no${DOMAIN}`, password: PASSWORD },
        headers: { 'x-forwarded-for': forwardedFor },
      })
    for (let i = 0; i < 10; i++) await attempt('203.0.113.1')
    expect((await attempt('203.0.113.1')).statusCode).toBe(429)
    expect((await attempt('203.0.113.2')).statusCode).toBe(401)
    // An address the client adds itself, before the proxy's, changes nothing.
    expect((await attempt('198.51.100.9, 203.0.113.1')).statusCode).toBe(429)
  })

  describe('session', () => {
    let token: string
    beforeEach(async () => {
      token = session(await post('/api/auth/register', account))!.value
    })
    const admin = (t?: string) =>
      app.inject({ method: 'GET', url: '/test/admin', cookies: t ? { pp_session: t } : {} })

    it('me returns the signed-in user', async () => {
      const res = await me(token)
      expect(res.statusCode).toBe(200)
      expect(res.json().user).toMatchObject({ email: account.email, role: 'HOST' })
    })

    it('me refuses a missing, forged or expired token', async () => {
      const { userId } = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString())
      const expired = app.jwt.sign({ userId, role: 'HOST', exp: Math.floor(Date.now() / 1000) - 10 })
      for (const bad of [undefined, `${token}x`, expired]) {
        expect((await me(bad)).statusCode).toBe(401)
      }
    })

    it('a disabled account loses access at once', async () => {
      await getDb().user.update({ where: { email: account.email }, data: { isActive: false } })
      expect((await me(token)).statusCode).toBe(401)
    })

    it('logout clears the cookie', async () => {
      const res = await post('/api/auth/logout')
      expect(res.statusCode).toBe(204)
      expect(session(res)?.value).toBe('')
    })

    it('admin routes answer 401 without a login and 403 to a host', async () => {
      expect((await admin()).statusCode).toBe(401)
      expect((await admin(token)).statusCode).toBe(403)
    })

    it('admin routes let an admin in, judged by the database role', async () => {
      await getDb().user.update({ where: { email: account.email }, data: { role: 'ADMIN' } })
      expect((await admin(token)).statusCode).toBe(200)
    })
  })
})
