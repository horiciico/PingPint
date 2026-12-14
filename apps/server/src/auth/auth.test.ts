import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { buildApp } from '../app.js'
import { getDb } from '../db.js'
import { requireAdmin, requireAuth } from './guards.js'
import type { Mail } from './mail.js'
import { cleanUp, newEmailToken } from './tokens.js'

const DOMAIN = '@auth.test.invalid'
const PASSWORD = 'Abcdefg1'
const account = { name: 'Ana', email: `ana${DOMAIN}`, password: PASSWORD, language: 'en' }

describe.skipIf(!process.env.DATABASE_URL)('auth API (C-003)', () => {
  let app: ReturnType<typeof buildApp>['app']
  let mails: Mail[]

  const clean = () => getDb().user.deleteMany({ where: { email: { endsWith: DOMAIN } } })
  const post = (url: string, payload?: object, ip = '127.0.0.1') =>
    app.inject({ method: 'POST', url, payload, remoteAddress: ip })
  /** The same request on a new server, whose rate limits are empty. */
  const fresh = async (url: string, payload: object) => {
    const other = buildApp({ mailer: async (mail) => void mails.push(mail), appUrl: 'https://pp.test' }).app
    try {
      return await other.inject({ method: 'POST', url, payload })
    } finally {
      await other.close()
    }
  }
  /** Lets the emails that are sent without waiting arrive. */
  const sent = (count: number) => vi.waitFor(() => expect(mails).toHaveLength(count))
  const me = (token?: string) =>
    app.inject({ method: 'GET', url: '/api/auth/me', cookies: token ? { pp_session: token } : {} })
  const session = (res: Awaited<ReturnType<typeof post>>) => res.cookies.find((c) => c.name === 'pp_session')
  const linkToken = (mail = mails.at(-1)!) => /verify\?token=([\w-]+)/.exec(mail.text)![1]
  const resetToken = (mail = mails.at(-1)!) => /reset-password\?token=([\w-]+)/.exec(mail.text)![1]
  const login = (email = account.email) => post('/api/auth/login', { email, password: PASSWORD })
  /** Registers the account and confirms its email, as a user clicking the link would. */
  const registerVerified = async () => {
    await post('/api/auth/register', account)
    await post('/api/auth/verify', { token: linkToken() })
  }

  beforeEach(async () => {
    await clean()
    mails = []
    app = buildApp({ mailer: async (mail) => void mails.push(mail), appUrl: 'https://pp.test' }).app
    app.get('/test/admin', { preHandler: [requireAuth, requireAdmin] }, async () => ({ ok: true }))
  })
  afterEach(() => app.close())
  afterAll(clean)

  describe('register', () => {
    it('creates an unconfirmed host, emails the link and does not sign them in', async () => {
      const res = await post('/api/auth/register', account)
      expect(res.statusCode).toBe(201)
      expect(res.json()).toEqual({ email: account.email })
      expect(session(res)).toBeUndefined()
      const row = await getDb().user.findUniqueOrThrow({ where: { email: account.email } })
      expect(row.emailVerifiedAt).toBeNull()
      expect(mails).toHaveLength(1)
      expect(mails[0].to).toBe(account.email)
      expect(mails[0].text).toContain(`https://pp.test/verify?token=${linkToken()}`)
    })

    it('stores only the hash of the link token, valid for 1 hour', async () => {
      await post('/api/auth/register', account)
      const [row] = await getDb().emailToken.findMany({ where: { user: { email: account.email } } })
      expect(row.tokenHash).toMatch(/^[0-9a-f]{64}$/)
      expect(row.tokenHash).not.toContain(linkToken())
      expect(row.expiresAt.getTime() - row.createdAt.getTime()).toBeCloseTo(60 * 60 * 1000, -3)
    })

    it.each([
      ['APP_URL', 'https://env.test', 'https://env.test/verify?token='],
      ['the development address without APP_URL', undefined, 'http://localhost:5173/verify?token='],
    ])('builds the link from %s', async (_why, appUrl, link) => {
      vi.stubEnv('APP_URL', appUrl)
      const sent: Mail[] = []
      const other = buildApp({ mailer: async (mail) => void sent.push(mail) }).app
      try {
        await other.inject({ method: 'POST', url: '/api/auth/register', payload: account })
        expect(sent[0].text).toContain(link)
      } finally {
        vi.unstubAllEnvs()
        await other.close()
      }
    })

    it('still creates the account when the email cannot be sent', async () => {
      const failing = buildApp({ mailer: () => Promise.reject(new Error('smtp down')) }).app
      try {
        const res = await failing.inject({ method: 'POST', url: '/api/auth/register', payload: account })
        expect(res.statusCode).toBe(201)
      } finally {
        await failing.close()
      }
    })

    it('stores a bcrypt hash, not the password', async () => {
      await post('/api/auth/register', account)
      const row = await getDb().user.findUniqueOrThrow({ where: { email: account.email } })
      expect(row.passwordHash).toMatch(/^\$2[aby]\$10\$/)
      expect(row.passwordHash).not.toContain(PASSWORD)
    })

    it('trims and lowercases the email', async () => {
      const res = await post('/api/auth/register', { ...account, email: `  ANA${DOMAIN.toUpperCase()} ` })
      expect(res.json().email).toBe(account.email)
    })

    it('changes nothing, and sends nothing, while the pending sign-up still has a working link', async () => {
      await post('/api/auth/register', account)
      const res = await fresh('/api/auth/register', { ...account, name: 'Mallory', password: 'Mallory12' })
      expect(res.statusCode).toBe(201)
      expect(res.json()).toEqual({ email: account.email })
      expect(mails).toHaveLength(1)
      await post('/api/auth/verify', { token: linkToken() })
      expect((await login()).json().user.name).toBe('Ana')
    })

    it('replaces a pending sign-up once its link has expired: new name, new password, new link', async () => {
      await post('/api/auth/register', account)
      const first = linkToken()
      await getDb().emailToken.updateMany({ where: { user: { email: account.email } }, data: { expiresAt: new Date(Date.now() - 1000) } })
      const res = await fresh('/api/auth/register', { ...account, name: 'Ana P', password: 'Newpass12' })
      expect(res.statusCode).toBe(201)
      expect(await getDb().user.count({ where: { email: account.email } })).toBe(1)
      expect((await post('/api/auth/verify', { token: first })).statusCode).toBe(400)
      expect((await post('/api/auth/verify', { token: linkToken() })).statusCode).toBe(200)
      expect((await post('/api/auth/login', { email: account.email, password: PASSWORD })).statusCode).toBe(401)
      const res2 = await post('/api/auth/login', { email: account.email, password: 'Newpass12' })
      expect(res2.json().user.name).toBe('Ana P')
    })

    it('does not replace a disabled pending sign-up', async () => {
      await post('/api/auth/register', account)
      await getDb().user.update({ where: { email: account.email }, data: { isActive: false } })
      expect((await fresh('/api/auth/register', account)).statusCode).toBe(409)
    })

    it('rejects an email that already has a confirmed account, whatever its case', async () => {
      await registerVerified()
      const res = await fresh('/api/auth/register', { ...account, email: account.email.toUpperCase() })
      expect(res.statusCode).toBe(409)
      expect(res.json().message).toMatch(/already/i)
    })

    it('cannot be used to create an admin', async () => {
      await post('/api/auth/register', { ...account, role: 'ADMIN', emailVerifiedAt: new Date() })
      const row = await getDb().user.findUniqueOrThrow({ where: { email: account.email } })
      expect(row.role).toBe('HOST')
      expect(row.emailVerifiedAt).toBeNull()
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

    it('allows 5 registrations a minute from one address', async () => {
      for (let i = 0; i < 5; i++) {
        expect((await post('/api/auth/register', { ...account, email: `r${i}${DOMAIN}` })).statusCode).toBe(201)
      }
      expect((await post('/api/auth/register', { ...account, email: `r5${DOMAIN}` })).statusCode).toBe(429)
    })

    it('allows one registration per email every 30 seconds', async () => {
      await post('/api/auth/register', account)
      const res = await post('/api/auth/register', { ...account, email: account.email.toUpperCase() }, '203.0.113.9')
      expect(res.statusCode).toBe(429)
      expect(res.json().message).toMatch(/wait \d+ seconds/i)
      expect(Number(res.headers['retry-after'])).toBeGreaterThan(0)
    })
  })

  describe('login', () => {
    beforeEach(registerVerified)

    it('signs in with the right password, whatever the email case', async () => {
      const res = await login(account.email.toUpperCase())
      expect(res.statusCode).toBe(200)
      expect(res.json()).toEqual({
        user: { id: expect.any(String), name: 'Ana', email: account.email, role: 'HOST' },
      })
      expect(session(res)).toMatchObject({ httpOnly: true, sameSite: 'Lax', path: '/', maxAge: 48 * 60 * 60 })
    })

    it('signs a token that expires after 48 hours', async () => {
      const token = session(await login())!.value
      const claims = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString())
      expect(claims.exp - claims.iat).toBe(48 * 60 * 60)
      expect(claims.role).toBe('HOST')
    })

    it('refuses an unconfirmed email with 403, but only after the right password', async () => {
      await getDb().user.update({ where: { email: account.email }, data: { emailVerifiedAt: null } })
      const res = await login()
      expect(res.statusCode).toBe(403)
      expect(res.json()).toEqual({
        code: 'unverified',
        message: expect.stringMatching(/confirm your email/i),
        reason: 'unverified',
      })
      expect(session(res)).toBeUndefined()
      const wrong = await post('/api/auth/login', { email: account.email, password: 'Wrong1234' })
      expect(wrong.statusCode).toBe(401)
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

  describe('verify', () => {
    const verify = (token: unknown) => post('/api/auth/verify', { token })
    beforeEach(() => post('/api/auth/register', account))

    it('confirms the email once; then the account can log in', async () => {
      expect((await login()).statusCode).toBe(403)
      const res = await verify(linkToken())
      expect(res.statusCode).toBe(200)
      expect(res.json()).toEqual({})
      expect(session(res)).toBeUndefined()
      expect((await login()).statusCode).toBe(200)
    })

    it('refuses the same link a second time', async () => {
      await verify(linkToken())
      const again = await verify(linkToken())
      expect(again.statusCode).toBe(400)
      expect(again.json().message).toMatch(/expired or was already used/i)
    })

    it('refuses a link older than 1 hour', async () => {
      vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 60 * 60 * 1000 + 1000 })
      try {
        expect((await verify(linkToken())).statusCode).toBe(400)
      } finally {
        vi.useRealTimers()
      }
      expect((await login()).statusCode).toBe(403)
    })

    it('lets only one of two clicks at the same moment use the link', async () => {
      const codes = (await Promise.all([verify(linkToken()), verify(linkToken())])).map((r) => r.statusCode)
      expect(codes.sort()).toEqual([200, 400])
    })

    it.each([['unknown', 'x'.repeat(43)], ['empty', ''], ['missing', undefined], ['too long', 'x'.repeat(201)]])(
      'refuses an %s token',
      async (_why, token) => {
        expect((await verify(token)).statusCode).toBe(400)
      },
    )
  })

  describe('resend', () => {
    const resend = (email: string) => post('/api/auth/resend-verification', { email, language: 'en' })
    beforeEach(() => post('/api/auth/register', account))

    it('sends a new link and makes the older one stop working', async () => {
      const first = linkToken()
      const res = await resend(` ${account.email.toUpperCase()}`)
      expect(res.statusCode).toBe(204)
      await sent(2)
      expect(linkToken()).not.toBe(first)
      expect((await post('/api/auth/verify', { token: first })).statusCode).toBe(400)
      expect((await post('/api/auth/verify', { token: linkToken() })).statusCode).toBe(200)
    })

    it('answers the same, and sends nothing, for an unknown or already confirmed email', async () => {
      await post('/api/auth/verify', { token: linkToken() })
      for (const email of [`nobody${DOMAIN}`, account.email]) expect((await resend(email)).statusCode).toBe(204)
      expect(mails).toHaveLength(1)
    })

    it('sends nothing to a disabled account', async () => {
      await getDb().user.update({ where: { email: account.email }, data: { isActive: false } })
      expect((await resend(account.email)).statusCode).toBe(204)
      expect(mails).toHaveLength(1)
    })

    it('allows one email per address every 30 seconds', async () => {
      expect((await resend(account.email)).statusCode).toBe(204)
      await sent(2)
      const res = await resend(account.email.toUpperCase())
      expect(res.statusCode).toBe(429)
      expect(res.json().message).toMatch(/wait \d+ seconds/i)
      expect(Number(res.headers['retry-after'])).toBeGreaterThan(0)
      expect((await resend(`other${DOMAIN}`)).statusCode).toBe(204)
      expect(mails).toHaveLength(2)
    })

    it('allows 5 requests a minute from one address, whatever the emails', async () => {
      for (let i = 0; i < 5; i++) expect((await resend(`n${i}${DOMAIN}`)).statusCode).toBe(204)
      const res = await resend(`n5${DOMAIN}`)
      expect(res.statusCode).toBe(429)
      expect(res.json().message).toMatch(/too many requests from your network/i)
      expect((await post('/api/auth/resend-verification', { email: `n6${DOMAIN}`, language: 'en' }, '203.0.113.7')).statusCode).toBe(204)
    })

    it('answers before the email is prepared, so the answer time reveals nothing', async () => {
      let release!: () => void
      const slow = buildApp({
        mailer: () => new Promise<void>((resolve) => (release = resolve)),
        appUrl: 'https://pp.test',
      }).app
      try {
        const res = await slow.inject({ method: 'POST', url: '/api/auth/resend-verification', payload: { email: account.email, language: 'en' } })
        expect(res.statusCode).toBe(204)
      } finally {
        await vi.waitFor(() => expect(release).toBeTypeOf('function'))
        release()
        await slow.close()
      }
    })

    it('rejects a bad email', async () => {
      const res = await resend('not-an-email')
      expect(res.statusCode).toBe(400)
      expect(res.json().errors.email).toEqual(expect.any(String))
    })
  })

  describe('clean-up', () => {
    const DAY = 24 * 60 * 60 * 1000
    const ago = (days: number) => new Date(Date.now() - days * DAY)

    it('deletes links expired over 7 days ago and sign-ups never confirmed in 7 days', async () => {
      await registerVerified()
      await post('/api/auth/register', { ...account, email: `old${DOMAIN}` }, '203.0.113.1')
      await post('/api/auth/register', { ...account, email: `new${DOMAIN}` }, '203.0.113.2')
      const db = getDb()
      // Old: the confirmed account's used link and the old sign-up. updatedAt is set by hand with raw SQL,
      // since Prisma overwrites it on every update.
      await db.emailToken.updateMany({ where: { user: { email: { in: [account.email, `old${DOMAIN}`] } } }, data: { expiresAt: ago(8) } })
      await db.$executeRaw`UPDATE "User" SET "updatedAt" = ${ago(8)} WHERE email IN (${account.email}, ${`old${DOMAIN}`})`

      await cleanUp()

      const left = await db.user.findMany({ where: { email: { endsWith: DOMAIN } }, select: { email: true } })
      expect(left.map((u) => u.email).sort()).toEqual([account.email, `new${DOMAIN}`])
      expect(await db.emailToken.count({ where: { user: { email: account.email } } })).toBe(0)
      expect(await db.emailToken.count({ where: { user: { email: `new${DOMAIN}` } } })).toBe(1)
    })
  })

  describe('password reset', () => {
    const NEW = 'Newpass12'
    const forgot = (email = account.email) => post('/api/auth/forgot-password', { email, language: 'en' })
    const check = (token: string) => post('/api/auth/reset-password/check', { token })
    const reset = (token: string, password = NEW) => post('/api/auth/reset-password', { token, password, language: 'en' })
    const userId = async () => (await getDb().user.findUniqueOrThrow({ where: { email: account.email } })).id
    beforeEach(registerVerified)

    it('emails a reset link to a confirmed account, stored as a hash for 1 hour', async () => {
      const res = await forgot(` ${account.email.toUpperCase()}`)
      expect(res.statusCode).toBe(204)
      expect(mails.at(-1)!.to).toBe(account.email)
      expect(mails.at(-1)!.text).toContain(`https://pp.test/reset-password?token=${resetToken()}`)
      const row = await getDb().emailToken.findFirstOrThrow({ where: { purpose: 'RESET_PASSWORD', user: { email: account.email } } })
      expect(row.tokenHash).toMatch(/^[0-9a-f]{64}$/)
      expect(row.expiresAt.getTime() - row.createdAt.getTime()).toBeCloseTo(60 * 60 * 1000, -3)
    })

    it('says there is no account for an unknown email, a pending sign-up or a disabled account', async () => {
      await post('/api/auth/register', { ...account, email: `pending${DOMAIN}` })
      await getDb().user.update({ where: { email: account.email }, data: { isActive: false } })
      const sent = mails.length
      for (const email of [`nobody${DOMAIN}`, `pending${DOMAIN}`, account.email]) {
        const res = await forgot(email)
        expect(res.statusCode).toBe(404)
        expect(res.json().message).toMatch(/no account with this email/i)
        expect(res.json().errors.email).toEqual(expect.any(String))
      }
      expect(mails).toHaveLength(sent)
    })

    it('allows one request per address each minute', async () => {
      expect((await forgot()).statusCode).toBe(204)
      const res = await forgot(account.email.toUpperCase())
      expect(res.statusCode).toBe(429)
      expect(res.json().message).toMatch(/wait \d+ seconds/i)
      expect(Number(res.headers['retry-after'])).toBeGreaterThan(30)
    })

    it('allows 5 requests a minute from one address, whatever the emails', async () => {
      for (let i = 0; i < 5; i++) expect((await forgot(`n${i}${DOMAIN}`)).statusCode).toBe(404)
      const res = await forgot(`n5${DOMAIN}`)
      expect(res.statusCode).toBe(429)
      expect(res.json().message).toMatch(/too many requests from your network/i)
    })

    it('refuses the link of an account disabled after it was sent', async () => {
      await forgot()
      await getDb().user.update({ where: { email: account.email }, data: { isActive: false } })
      expect((await check(resetToken())).statusCode).toBe(400)
      expect((await reset(resetToken())).statusCode).toBe(400)
      expect(mails.at(-1)!.subject).toMatch(/reset your/i) // no "password changed" email
    })

    it('checks a link without using it up', async () => {
      await forgot()
      expect((await check(resetToken())).statusCode).toBe(200)
      expect((await check(resetToken())).statusCode).toBe(200)
      expect((await reset(resetToken())).statusCode).toBe(200)
    })

    it('sets the new password once, and emails a notice', async () => {
      await forgot()
      const token = resetToken()
      const res = await reset(token)
      expect(res.statusCode).toBe(200)
      expect(res.json()).toEqual({})
      expect(mails.at(-1)!.subject).toMatch(/password was changed/i)
      expect(mails.at(-1)!.text).toContain('https://pp.test/forgot-password')
      expect((await login()).statusCode).toBe(401)
      expect((await post('/api/auth/login', { email: account.email, password: NEW })).statusCode).toBe(200)
      for (const res2 of [await check(token), await reset(token, 'Another12')]) {
        expect(res2.statusCode).toBe(400)
        expect(res2.json().message).toMatch(/expired or was already used/i)
      }
    })

    it('refuses the current password, and a weak one, without using up the link', async () => {
      await forgot()
      for (const [password, problem] of [[PASSWORD, /different from your current one/], ['weakpass1', /capital/]] as const) {
        const res = await reset(resetToken(), password)
        expect(res.statusCode).toBe(400)
        expect(res.json().errors.password).toMatch(problem)
      }
      expect((await check(resetToken())).statusCode).toBe(200)
    })

    it('logs out every session opened before the reset', async () => {
      const before = session(await login())!.value
      await forgot()
      await reset(resetToken())
      expect((await me(before)).statusCode).toBe(401)
      const after = session(await post('/api/auth/login', { email: account.email, password: NEW }))!.value
      expect((await me(after)).statusCode).toBe(200)
    })

    it('refuses a link older than 1 hour', async () => {
      await forgot()
      vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 60 * 60 * 1000 + 1000 })
      try {
        expect((await check(resetToken())).statusCode).toBe(400)
        expect((await reset(resetToken())).statusCode).toBe(400)
      } finally {
        vi.useRealTimers()
      }
    })

    it('lets only one of two saves at the same moment use the link', async () => {
      await forgot()
      const codes = (await Promise.all([reset(resetToken()), reset(resetToken(), 'Another12')])).map((r) => r.statusCode)
      expect(codes.sort()).toEqual([200, 400])
    })

    it('keeps confirmation and reset links apart; a new reset link replaces only the older reset link', async () => {
      const id = await userId()
      const verifyLink = await newEmailToken(id, 'VERIFY_EMAIL')
      const firstReset = await newEmailToken(id, 'RESET_PASSWORD')
      const secondReset = await newEmailToken(id, 'RESET_PASSWORD')
      expect((await check(verifyLink)).statusCode).toBe(400)
      expect((await post('/api/auth/verify', { token: secondReset })).statusCode).toBe(400)
      expect((await check(firstReset)).statusCode).toBe(400)
      expect((await check(secondReset)).statusCode).toBe(200)
      expect((await post('/api/auth/verify', { token: verifyLink })).statusCode).toBe(200)
    })

    it.each([['forgot-password', {}], ['reset-password/check', {}], ['reset-password', { token: 'x' }]])(
      '%s rejects a malformed body',
      async (path, body) => {
        expect((await post(`/api/auth/${path}`, body)).statusCode).toBe(400)
      },
    )
  })

  describe('session', () => {
    let token: string
    beforeEach(async () => {
      await registerVerified()
      token = session(await login())!.value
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

    it('accepts a session from before password resets existed, until the password is reset', async () => {
      const { userId } = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString())
      const old = app.jwt.sign({ userId, role: 'HOST' }) // no password stamp
      expect((await me(old)).statusCode).toBe(200)
      await getDb().user.update({ where: { id: userId }, data: { passwordChangedAt: new Date() } })
      expect((await me(old)).statusCode).toBe(401)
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

  describe('error codes, which the web app translates (C-004)', () => {
    const answer = async (url: string, payload: object) => (await fresh(url, payload)).json()

    it.each([
      ['name_required', 'name', { name: '  ' }],
      ['name_too_long', 'name', { name: 'a'.repeat(51) }],
      ['email_required', 'email', { email: undefined }],
      ['email_invalid', 'email', { email: 'not-an-email' }],
      ['email_too_long', 'email', { email: `${'a'.repeat(64)}@${'b'.repeat(60)}.${'c'.repeat(60)}.${'d'.repeat(60)}.invalid` }],
      ['password_missing', 'password', { password: undefined }],
      ['password_too_short', 'password', { password: 'Ab1' }],
      ['password_no_capital', 'password', { password: 'abcdefg1' }],
    ])('%s', async (code, field, change) => {
      const body = await answer('/api/auth/register', { ...account, ...change })
      expect(body.code).toBe('invalid_fields')
      expect(body.errorCodes[field]).toBe(code)
      expect(body.errors[field]).toEqual(expect.any(String))
    })

    it('login: missing or oversized password', async () => {
      expect((await answer('/api/auth/login', { email: account.email })).errorCodes.password).toBe('password_required')
      const long = await answer('/api/auth/login', { email: account.email, password: 'a'.repeat(1001) })
      expect(long.errorCodes.password).toBe('password_too_long')
    })

    it('a bad or used-up link', async () => {
      expect((await answer('/api/auth/verify', { token: '' })).errorCodes.token).toBe('link_invalid')
      expect((await answer('/api/auth/verify', { token: 'nope' })).code).toBe('link_gone')
      expect((await answer('/api/auth/reset-password/check', { token: 'nope' })).code).toBe('link_gone')
    })

    it('accounts: taken email, wrong password, unknown email, no session', async () => {
      await registerVerified()
      const taken = await answer('/api/auth/register', account)
      expect([taken.code, taken.errorCodes.email]).toEqual(['email_taken', 'email_used'])
      expect((await answer('/api/auth/login', { email: account.email, password: 'Wrong1234' })).code).toBe('wrong_credentials')
      const unknown = await answer('/api/auth/forgot-password', { email: `no${DOMAIN}`, language: 'en' })
      expect([unknown.code, unknown.errorCodes.email]).toEqual(['no_account', 'email_no_account'])
      expect((await me()).json().code).toBe('not_logged_in')
      const host = session(await login())!.value
      const admin = await app.inject({ method: 'GET', url: '/test/admin', cookies: { pp_session: host } })
      expect(admin.json().code).toBe('forbidden')
    })

    it('the current password again', async () => {
      await registerVerified()
      await post('/api/auth/forgot-password', { email: account.email, language: 'en' })
      await sent(2)
      const res = await post('/api/auth/reset-password', { token: resetToken(), password: PASSWORD, language: 'en' })
      expect(res.json().errorCodes.password).toBe('password_same')
    })

    it.each([
      ['register_wait', '/api/auth/register', account, 1],
      ['resend_wait', '/api/auth/resend-verification', { email: account.email, language: 'en' }, 1],
      ['forgot_wait', '/api/auth/forgot-password', { email: account.email, language: 'en' }, 1],
      ['login_limited', '/api/auth/login', { email: account.email, password: PASSWORD }, 10],
    ])('%s', async (code, url, payload, allowed) => {
      for (let i = 0; i < allowed; i++) await post(url, payload)
      const res = await post(url, payload)
      expect(res.statusCode).toBe(429)
      expect(res.json().code).toBe(code)
    })

    it('network_wait', async () => {
      for (let i = 0; i < 5; i++) await post('/api/auth/forgot-password', { email: `n${i}${DOMAIN}` })
      expect((await post('/api/auth/forgot-password', { email: `n5${DOMAIN}`, language: 'en' })).json().code).toBe('network_wait')
    })
  })

  describe('the language of the emails (D-029)', () => {
    const subjects = {
      verify: { en: 'Confirm your PingPint email', ro: 'Confirmă emailul PingPint' },
      reset: { en: 'Reset your PingPint password', ro: 'Resetează parola PingPint' },
      changed: { en: 'Your PingPint password was changed', ro: 'Parola PingPint a fost schimbată' },
    }

    it.each(['en', 'ro'] as const)('every email follows the %s of the screen that asked for it', async (language) => {
      await post('/api/auth/register', { ...account, language })
      expect(mails.at(-1)!.subject).toBe(subjects.verify[language])
      const resent = await fresh('/api/auth/resend-verification', { email: account.email, language })
      expect(resent.statusCode).toBe(204)
      await sent(2)
      expect(mails.at(-1)!.subject).toBe(subjects.verify[language])
      await post('/api/auth/verify', { token: linkToken() })
      await post('/api/auth/forgot-password', { email: account.email, language })
      await sent(3)
      expect(mails.at(-1)!.subject).toBe(subjects.reset[language])
      await post('/api/auth/reset-password', { token: resetToken(), password: 'Newpass12', language })
      await sent(4)
      expect(mails.at(-1)!.subject).toBe(subjects.changed[language])
    })

    it.each([
      ['register', { name: 'Ana', email: account.email, password: PASSWORD }],
      ['resend-verification', { email: account.email }],
      ['forgot-password', { email: account.email }],
      ['reset-password', { token: 'x', password: PASSWORD }],
    ])('%s is refused without a language it knows, and sends nothing', async (route, body) => {
      for (const language of [undefined, 'fr']) {
        const res = await fresh(`/api/auth/${route}`, { ...body, language })
        expect(res.statusCode).toBe(400)
        expect(res.json().errorCodes.language).toBe('invalid_fields')
      }
      expect(mails).toHaveLength(0)
    })
  })
})
