import bcrypt from 'bcryptjs'
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { buildApp } from '../app.js'
import { getDb } from '../db.js'
import { ensureAdmin } from './admin.js'
import type { Mail } from './mail.js'
import { newEmailToken } from './tokens.js'

const DOMAIN = '@admin.test.invalid'
const PASSWORD = 'Abcdefg1'
const env = { ADMIN_EMAIL: `boss${DOMAIN}`, ADMIN_PASSWORD: PASSWORD, ADMIN_USERNAME: 'boss.admintest' }

describe.skipIf(!process.env.DATABASE_URL)('the admin from the environment (D-031)', () => {
  let app: ReturnType<typeof buildApp>['app']
  let mails: Mail[]
  const log = { error: vi.fn<(message: string) => void>() }

  const clean = () => getDb().user.deleteMany({ where: { email: { endsWith: DOMAIN } } })
  const find = (email = env.ADMIN_EMAIL) => getDb().user.findUnique({ where: { email } })
  const post = (url: string, payload: object) => app.inject({ method: 'POST', url, payload })
  const login = (name: string, password = PASSWORD) => post('/api/auth/login', { email: name, password })
  const addHost = async (email: string, extra: object = {}) =>
    getDb().user.create({
      data: { name: 'Ana', email, passwordHash: await bcrypt.hash('Other-pass-1', 10), emailVerifiedAt: new Date(), ...extra },
    })

  beforeEach(async () => {
    await clean()
    mails = []
    log.error.mockClear()
    app = buildApp({ mailer: async (mail) => void mails.push(mail), adminEmail: ` Boss${DOMAIN} ` }).app
  })
  afterEach(() => app.close())
  afterAll(clean)

  describe('at server start', () => {
    it('creates a confirmed admin who logs in with the email or the username', async () => {
      await ensureAdmin(env, log)
      expect(await find()).toMatchObject({ name: 'Admin', role: 'ADMIN', isActive: true, username: env.ADMIN_USERNAME })
      expect((await login(env.ADMIN_EMAIL)).json().user.role).toBe('ADMIN')
      expect((await login(' Boss.AdminTest ')).statusCode).toBe(200)
      expect((await login(env.ADMIN_USERNAME, 'Wrong1234')).json().code).toBe('wrong_credentials')
      expect((await login('nobody.admintest')).json().code).toBe('wrong_credentials')
      expect(log.error).not.toHaveBeenCalled()
    })

    it('changes nothing on a second start', async () => {
      await ensureAdmin(env, log)
      const before = await find()
      await ensureAdmin(env, log)
      expect(await find()).toEqual(before)
    })

    it('works without a username, and keeps one set before', async () => {
      const { ADMIN_USERNAME, ...noName } = env
      await ensureAdmin(noName, log)
      expect((await find())!.username).toBeNull()
      await ensureAdmin(env, log)
      await ensureAdmin(noName, log)
      expect((await find())!.username).toBe(ADMIN_USERNAME)
    })

    it('does nothing when no admin is configured', async () => {
      await ensureAdmin({ ADMIN_EMAIL: '', ADMIN_PASSWORD: '', ADMIN_USERNAME: '' }, log)
      await ensureAdmin({}, log)
      expect(await find()).toBeNull()
      expect(log.error).not.toHaveBeenCalled()
    })

    it.each([
      ['only the email', { ADMIN_PASSWORD: '' }],
      ['only the password', { ADMIN_EMAIL: '' }],
      ['an invalid email', { ADMIN_EMAIL: 'not-an-email' }],
      ['a weak password', { ADMIN_PASSWORD: 'short' }],
      ['a username with @', { ADMIN_USERNAME: 'boss@bar' }],
      ['a too short username', { ADMIN_USERNAME: 'ab' }],
    ])('logs an error and creates nothing with %s', async (_case, change) => {
      await ensureAdmin({ ...env, ...change }, log)
      expect(await find()).toBeNull()
      expect(log.error).toHaveBeenCalledOnce()
      expect(log.error.mock.calls[0][0]).not.toContain(PASSWORD)
    })

    it('takes over an account with that email: admin, new password, old sessions ended', async () => {
      await addHost(env.ADMIN_EMAIL, { emailVerifiedAt: null, isActive: false })
      await ensureAdmin(env, log)
      const user = (await find())!
      expect(user).toMatchObject({ name: 'Ana', role: 'ADMIN', isActive: true })
      expect(user.emailVerifiedAt).not.toBeNull()
      expect(user.passwordChangedAt).not.toBeNull()
      expect((await login(env.ADMIN_EMAIL)).statusCode).toBe(200)
      expect((await login(env.ADMIN_EMAIL, 'Other-pass-1')).statusCode).toBe(401)
    })

    it('keeps the quizzes of an account it takes over', async () => {
      const host = await addHost(env.ADMIN_EMAIL)
      const quiz = await getDb().quiz.create({ data: { title: 'Pub night', ownerId: host.id } })
      await ensureAdmin(env, log)
      expect(await getDb().quiz.findMany({ where: { ownerId: host.id } })).toEqual([quiz])
    })

    it('sets the password from the environment again after it changes', async () => {
      await ensureAdmin(env, log)
      await ensureAdmin({ ...env, ADMIN_PASSWORD: 'Newpass123' }, log)
      expect((await login(env.ADMIN_EMAIL, 'Newpass123')).statusCode).toBe(200)
      expect((await login(env.ADMIN_EMAIL)).statusCode).toBe(401)
    })

    it('keeps the previous admin an admin when the email changes, and moves the username', async () => {
      await ensureAdmin(env, log)
      await ensureAdmin({ ...env, ADMIN_EMAIL: `next${DOMAIN}` }, log)
      expect(await find()).toMatchObject({ role: 'ADMIN', username: null })
      expect(await find(`next${DOMAIN}`)).toMatchObject({ role: 'ADMIN', username: env.ADMIN_USERNAME })
    })
  })

  describe('password reset', () => {
    const forgot = (email: string) => post('/api/auth/forgot-password', { email, language: 'en' })

    beforeEach(() => ensureAdmin(env, log))

    it('is answered for this admin as if there were no account', async () => {
      const res = await forgot(env.ADMIN_EMAIL)
      expect(res.statusCode).toBe(404)
      expect(res.json().code).toBe('no_account')
      expect(mails).toHaveLength(0)
    })

    it('refuses a reset link of this admin', async () => {
      const token = await newEmailToken((await find())!.id, 'RESET_PASSWORD')
      expect((await post('/api/auth/reset-password/check', { token })).json().code).toBe('link_gone')
      const res = await post('/api/auth/reset-password', { token, password: 'Newpass123', language: 'en' })
      expect(res.json().code).toBe('link_gone')
      expect((await login(env.ADMIN_EMAIL)).statusCode).toBe(200)
    })

    it('works again for the previous admin once the email in the environment changes', async () => {
      const next = `next${DOMAIN}`
      await ensureAdmin({ ...env, ADMIN_EMAIL: next }, log)
      await app.close()
      app = buildApp({ mailer: async (mail) => void mails.push(mail), adminEmail: next }).app
      expect((await forgot(env.ADMIN_EMAIL)).statusCode).toBe(204)
      expect((await forgot(next)).statusCode).toBe(404)
    })

    it('still works for another admin', async () => {
      await addHost(`other${DOMAIN}`, { role: 'ADMIN' })
      expect((await forgot(`other${DOMAIN}`)).statusCode).toBe(204)
    })
  })

  it('asks for the email or username when it is missing', async () => {
    const res = await post('/api/auth/login', { email: '  ', password: PASSWORD })
    expect(res.json().errorCodes.email).toBe('login_required')
  })
})
