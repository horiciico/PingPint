import { REASON_MAX, type Role } from '@pingpint/shared'
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { buildApp } from '../app.js'
import type { Mail } from '../auth/mail.js'
import { getDb } from '../db.js'

const DOMAIN = '@admindelete.test.invalid'
const UNKNOWN_ID = '00000000-0000-4000-8000-000000000000'

describe.skipIf(!process.env.DATABASE_URL)('admin: delete a quiz with a reason (C-011)', () => {
  let app: ReturnType<typeof buildApp>['app']
  let mails: Mail[]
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
    app.inject({ method: 'DELETE', url: `/api/admin/quizzes/${id}`, payload, cookies: session ? { pp_session: session } : {} })
  const exists = async (id: string) => (await getDb().quiz.findUnique({ where: { id } })) !== null

  /** Lets the email, which is sent without waiting, go through. */
  const settle = () => new Promise((resolve) => setImmediate(resolve))

  async function setup(mailer: (mail: Mail) => Promise<void>) {
    app = buildApp({ mailer, appUrl: 'https://pp.test' }).app
    await app.ready()
  }

  beforeEach(async () => {
    await clean()
    mails = []
    await setup(async (mail) => void mails.push(mail))
    admin = token(await account('admin', 'ADMIN'), 'ADMIN')
    hostSession = token(await account('host'), 'HOST')
    ana = await account('ana')
  })
  afterEach(() => app.close())
  afterAll(clean)

  it('needs a session, and an admin; the quiz stays', async () => {
    const quiz = await quizOf(ana.id, 'Pub night')
    const visitor = await remove(quiz.id, { reason: 'Spam' }, '')
    expect([visitor.statusCode, visitor.json().code]).toEqual([401, 'not_logged_in'])
    const notAdmin = await remove(quiz.id, { reason: 'Spam' }, hostSession)
    expect([notAdmin.statusCode, notAdmin.json().code]).toEqual([403, 'forbidden'])
    // Its own creator cannot use the admin route either.
    const creator = await remove(quiz.id, { reason: 'Spam' }, token(ana, 'ADMIN'))
    expect(creator.statusCode).toBe(403)
    expect(await exists(quiz.id)).toBe(true)
    expect(mails).toEqual([])
  })

  it.each([
    ['nothing', undefined],
    ['an empty body', {}],
    ['an empty reason', { reason: '' }],
    ['spaces only', { reason: '   \n ' }],
    ['a number', { reason: 5 }],
    ['a reason that is too long', { reason: 'x'.repeat(REASON_MAX + 1) }],
  ])('refuses %s with reason_invalid, and the quiz stays', async (_name, body) => {
    const quiz = await quizOf(ana.id, 'Pub night')
    const res = await remove(quiz.id, body)
    expect(res.statusCode).toBe(400)
    expect(res.json().code).toBe('invalid_fields')
    expect(res.json().errorCodes).toEqual({ reason: 'reason_invalid' })
    expect(await exists(quiz.id)).toBe(true)
    expect(mails).toEqual([])
  })

  it('accepts a reason of exactly the longest size, trimmed', async () => {
    const quiz = await quizOf(ana.id, 'Pub night')
    const res = await remove(quiz.id, { reason: `  ${'x'.repeat(REASON_MAX)}  ` })
    expect(res.statusCode).toBe(204)
    expect(await exists(quiz.id)).toBe(false)
  })

  it.each([[UNKNOWN_ID], ['not-an-id']])('answers 404 quiz_not_found for %s', async (id) => {
    const res = await remove(id, { reason: 'Spam' })
    expect([res.statusCode, res.json().code]).toEqual([404, 'quiz_not_found'])
    expect(mails).toEqual([])
  })

  it('deletes the quiz with its questions and answers, and keeps the other quizzes', async () => {
    const quiz = await quizOf(ana.id, 'Pub night')
    const other = await quizOf(ana.id, 'Keep me')
    const res = await remove(quiz.id, { reason: 'Bad language' })
    expect(res.statusCode).toBe(204)
    expect(res.body).toBe('')
    expect(await exists(quiz.id)).toBe(false)
    expect(await getDb().question.count({ where: { quizId: quiz.id } })).toBe(0)
    expect(await getDb().answerOption.count({ where: { question: { quizId: quiz.id } } })).toBe(0)
    expect(await exists(other.id)).toBe(true)
    expect(await getDb().question.count({ where: { quizId: other.id } })).toBe(1)
    expect(await getDb().user.count({ where: { id: ana.id } })).toBe(1)
    // Gone for the admin's own read too.
    const again = await remove(quiz.id, { reason: 'Bad language' })
    expect(again.statusCode).toBe(404)
  })

  it('emails the owner once, in Romanian and English, with the title and the reason', async () => {
    const quiz = await quizOf(ana.id, 'Pub night')
    await remove(quiz.id, { reason: '  Insults other players.  ' })
    await settle()
    expect(mails).toHaveLength(1)
    const [mail] = mails
    expect(mail.to).toBe(`ana${DOMAIN}`)
    expect(mail.subject).toBe('Quiz-ul tău a fost șters · Your quiz was deleted')
    for (const part of [mail.text, mail.html]) {
      expect(part).toContain('Pub night')
      expect(part).toContain('Insults other players.')
    }
    expect(mail.text.indexOf('Salut')).toBeLessThan(mail.text.indexOf('Hi ana'))
  })

  it('still deletes the quiz when the email cannot be sent', async () => {
    await app.close()
    await setup(() => Promise.reject(new Error('SMTP is down')))
    admin = token(await getDb().user.findFirstOrThrow({ where: { email: `admin${DOMAIN}` } }), 'ADMIN')
    const quiz = await quizOf(ana.id, 'Pub night')
    const res = await remove(quiz.id, { reason: 'Spam' })
    await settle()
    expect(res.statusCode).toBe(204)
    expect(await exists(quiz.id)).toBe(false)
  })

  it('sends no email when another admin deleted the quiz a moment earlier', async () => {
    const quiz = await quizOf(ana.id, 'Pub night')
    // The quiz was found, and was gone when this admin's delete ran.
    const gone = vi.spyOn(getDb().quiz, 'deleteMany').mockResolvedValueOnce({ count: 0 })
    const res = await remove(quiz.id, { reason: 'Spam' })
    gone.mockRestore()
    await settle()
    expect([res.statusCode, res.json().code]).toEqual([404, 'quiz_not_found'])
    expect(mails).toEqual([])
  })

  it('lets an admin delete the quiz of another admin, and of themselves', async () => {
    const mihai = await account('mihai', 'ADMIN')
    const theirs = await quizOf(mihai.id, 'Theirs')
    expect((await remove(theirs.id, { reason: 'Spam' })).statusCode).toBe(204)
    const boss = await getDb().user.findFirstOrThrow({ where: { email: `admin${DOMAIN}` } })
    const mine = await quizOf(boss.id, 'Mine')
    expect((await remove(mine.id, { reason: 'Test' })).statusCode).toBe(204)
  })
})
