import { REASON_MAX, type Role } from '@pingpint/shared'
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { buildApp } from '../app.js'
import type { Mail } from '../auth/mail.js'
import { getDb } from '../db.js'

const DOMAIN = '@adminaccounts.test.invalid'
const UNKNOWN_ID = '00000000-0000-4000-8000-000000000000'

describe.skipIf(!process.env.DATABASE_URL)('admin: delete an account with a reason (C-012)', () => {
  let app: ReturnType<typeof buildApp>['app']
  let mails: Mail[]
  let boss: { id: string }
  let admin: string
  let hostSession: string
  let ana: { id: string }

  const clean = () => getDb().user.deleteMany({ where: { email: { endsWith: DOMAIN } } })

  async function account(name: string, role: Role = 'HOST') {
    return getDb().user.create({
      data: { name, role, email: `${name}${DOMAIN}`, passwordHash: 'secret-hash', emailVerifiedAt: new Date() },
    })
  }
  const token = (user: { id: string }, role: Role) => app.jwt.sign({ userId: user.id, role })
  const quizOf = (ownerId: string, title: string) =>
    getDb().quiz.create({
      data: {
        title,
        ownerId,
        questions: { create: [{ position: 0, text: 'Q?', options: { create: [{ position: 0, text: 'A', isCorrect: true }] } }] },
      },
    })
  const remove = (id: string, payload: object | undefined, session: string | undefined = admin) =>
    app.inject({ method: 'DELETE', url: `/api/admin/users/${id}`, payload, cookies: session ? { pp_session: session } : {} })
  const exists = async (id: string) => (await getDb().user.findUnique({ where: { id } })) !== null
  const me = (session: string) => app.inject({ method: 'GET', url: '/api/auth/me', cookies: { pp_session: session } })

  /** Lets the email, which is sent without waiting, go through. */
  const settle = () => new Promise((resolve) => setImmediate(resolve))

  async function setup(mailer: (mail: Mail) => Promise<void>) {
    app = buildApp({ mailer, appUrl: 'https://pp.test', adminEmail: ` Server${DOMAIN} ` }).app
    await app.ready()
  }

  beforeEach(async () => {
    await clean()
    mails = []
    await setup(async (mail) => void mails.push(mail))
    boss = await account('boss', 'ADMIN')
    admin = token(boss, 'ADMIN')
    hostSession = token(await account('host'), 'HOST')
    ana = await account('ana')
  })
  afterEach(() => app.close())
  afterAll(clean)

  it('needs a session, and an admin; the account stays', async () => {
    const visitor = await remove(ana.id, { reason: 'Spam' }, '')
    expect([visitor.statusCode, visitor.json().code]).toEqual([401, 'not_logged_in'])
    const notAdmin = await remove(ana.id, { reason: 'Spam' }, hostSession)
    expect([notAdmin.statusCode, notAdmin.json().code]).toEqual([403, 'forbidden'])
    // A session that says admin, for an account that is a host now.
    const demoted = await remove(ana.id, { reason: 'Spam' }, token(ana, 'ADMIN'))
    expect(demoted.statusCode).toBe(403)
    expect(await exists(ana.id)).toBe(true)
    expect(mails).toEqual([])
  })

  it.each([[UNKNOWN_ID], ['not-an-id']])('answers 404 user_not_found for %s', async (id) => {
    const res = await remove(id, { reason: 'Spam' })
    expect([res.statusCode, res.json().code]).toEqual([404, 'user_not_found'])
    expect(mails).toEqual([])
  })

  it.each([
    ['nothing', undefined],
    ['an empty body', {}],
    ['an empty reason', { reason: '' }],
    ['spaces only', { reason: '   \n ' }],
    ['a number', { reason: 5 }],
    ['a reason that is too long', { reason: 'x'.repeat(REASON_MAX + 1) }],
  ])('refuses %s with reason_invalid, and the account stays', async (_name, body) => {
    const res = await remove(ana.id, body)
    expect(res.statusCode).toBe(400)
    expect(res.json().errorCodes).toEqual({ reason: 'reason_invalid' })
    expect(await exists(ana.id)).toBe(true)
    expect(mails).toEqual([])
  })

  it('cannot delete yourself, and cannot delete the admin from the environment', async () => {
    const own = await remove(boss.id, { reason: 'Spam' })
    expect([own.statusCode, own.json().code]).toEqual([409, 'cannot_delete_self'])
    const env = await account('server', 'ADMIN') // its email is ADMIN_EMAIL, written differently
    const server = await remove(env.id, { reason: 'Spam' })
    expect([server.statusCode, server.json().code]).toEqual([409, 'cannot_delete_env_admin'])
    expect(await exists(boss.id)).toBe(true)
    expect(await exists(env.id)).toBe(true)
    expect(mails).toEqual([])
  })

  it('deletes the account with its quizzes, questions, answers and email tokens, and nobody else’s', async () => {
    const quiz = await quizOf(ana.id, 'Pub night')
    const other = await quizOf(boss.id, 'Keep me')
    await getDb().emailToken.create({ data: { userId: ana.id, tokenHash: 'hash-of-ana', expiresAt: new Date(Date.now() + 60_000) } })
    const res = await remove(ana.id, { reason: '  Spam  ' })
    expect(res.statusCode).toBe(204)
    expect(res.body).toBe('')
    expect(await exists(ana.id)).toBe(false)
    expect(await getDb().quiz.count({ where: { id: quiz.id } })).toBe(0)
    expect(await getDb().question.count({ where: { quizId: quiz.id } })).toBe(0)
    expect(await getDb().answerOption.count({ where: { question: { quizId: quiz.id } } })).toBe(0)
    expect(await getDb().emailToken.count({ where: { userId: ana.id } })).toBe(0)
    expect(await getDb().quiz.count({ where: { id: other.id } })).toBe(1)
    // Nothing of the account is left: not even its email.
    expect(await getDb().user.count({ where: { email: `ana${DOMAIN}` } })).toBe(0)
    const again = await remove(ana.id, { reason: 'Spam' })
    expect(again.statusCode).toBe(404)
  })

  it('lets the same email register again, as a new account', async () => {
    await remove(ana.id, { reason: 'Spam' })
    const res = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: { name: 'Ana Again', email: `ana${DOMAIN}`, password: 'Valid-Pass-1', language: 'en' },
    })
    expect(res.statusCode).toBe(201)
    const created = await getDb().user.findUniqueOrThrow({ where: { email: `ana${DOMAIN}` } })
    expect(created.id).not.toBe(ana.id)
    expect(created.name).toBe('Ana Again')
  })

  it('logs the user out at once: the session from before no longer works', async () => {
    const session = token(ana, 'HOST')
    expect((await me(session)).statusCode).toBe(200)
    await remove(ana.id, { reason: 'Spam' })
    expect((await me(session)).statusCode).toBe(401)
  })

  it('can delete another admin', async () => {
    const mihai = await account('mihai', 'ADMIN')
    expect((await remove(mihai.id, { reason: 'Left the company' })).statusCode).toBe(204)
    expect(await exists(mihai.id)).toBe(false)
  })

  it('emails the user once, in Romanian and English, with the reason', async () => {
    await remove(ana.id, { reason: '  Posted only advertising.  ' })
    await settle()
    expect(mails).toHaveLength(1)
    const [mail] = mails
    expect(mail.to).toBe(`ana${DOMAIN}`)
    expect(mail.subject).toBe('Contul tău PingPint a fost șters · Your PingPint account was deleted')
    for (const part of [mail.text, mail.html]) expect(part).toContain('Posted only advertising.')
    expect(mail.text.indexOf('Salut')).toBeLessThan(mail.text.indexOf('Hi ana'))
  })

  it('still deletes the account when the email cannot be sent', async () => {
    await app.close()
    await setup(() => Promise.reject(new Error('SMTP is down')))
    admin = token(boss, 'ADMIN')
    const res = await remove(ana.id, { reason: 'Spam' })
    await settle()
    expect(res.statusCode).toBe(204)
    expect(await exists(ana.id)).toBe(false)
  })

  it('sends no email when another admin deleted the account a moment earlier', async () => {
    // The account was found, and was gone when this admin's delete ran.
    const gone = vi.spyOn(getDb().user, 'deleteMany').mockResolvedValueOnce({ count: 0 })
    const res = await remove(ana.id, { reason: 'Spam' })
    gone.mockRestore()
    await settle()
    expect([res.statusCode, res.json().code]).toEqual([404, 'user_not_found'])
    expect(mails).toEqual([])
  })
})
