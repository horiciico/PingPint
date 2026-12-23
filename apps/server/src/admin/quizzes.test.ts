import { ADMIN_PAGE_SIZE, type Role } from '@pingpint/shared'
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest'
import { buildApp } from '../app.js'
import { getDb } from '../db.js'

const DOMAIN = '@adminquizzes.test.invalid'
const UNKNOWN_ID = '00000000-0000-4000-8000-000000000000'

describe.skipIf(!process.env.DATABASE_URL)("admin: a user's quizzes (C-010)", () => {
  let app: ReturnType<typeof buildApp>['app']
  let admin: string
  let host: string
  let ana: { id: string }

  const clean = () => getDb().user.deleteMany({ where: { email: { endsWith: DOMAIN } } })

  async function account(name: string, role: Role = 'HOST') {
    return getDb().user.create({
      data: { name, role, email: `${name}${DOMAIN}`, passwordHash: 'secret-hash', emailVerifiedAt: new Date() },
    })
  }
  const token = (user: { id: string }, role: Role) => app.jwt.sign({ userId: user.id, role })
  const get = (url: string, session?: string) =>
    app.inject({ method: 'GET', url, cookies: session ? { pp_session: session } : {} })
  const list = (id: string, query = '', session = admin) => get(`/api/admin/users/${id}/quizzes${query}`, session)
  const quizOf = (ownerId: string, title: string, minutesAgo = 0) =>
    getDb().quiz.create({ data: { title, ownerId, updatedAt: new Date(Date.now() - minutesAgo * 60_000) } })

  beforeEach(async () => {
    await clean()
    app = buildApp().app
    await app.ready()
    const boss = await account('admin', 'ADMIN')
    admin = token(boss, 'ADMIN')
    host = token(await account('host'), 'HOST')
    ana = await account('ana')
  })
  afterEach(() => app.close())
  afterAll(clean)

  describe('the list', () => {
    it('needs a session, and an admin', async () => {
      const visitor = await get(`/api/admin/users/${ana.id}/quizzes`)
      expect([visitor.statusCode, visitor.json().code]).toEqual([401, 'not_logged_in'])
      const notAdmin = await list(ana.id, '', host)
      expect([notAdmin.statusCode, notAdmin.json().code]).toEqual([403, 'forbidden'])
      // A session that says admin, for an account that is a host now.
      const demoted = await list(ana.id, '', token(ana, 'ADMIN'))
      expect(demoted.statusCode).toBe(403)
    })

    it("lists only that user's quizzes, the last changed first, without their questions", async () => {
      const other = await account('other')
      await quizOf(other.id, 'Not Ana’s')
      await quizOf(ana.id, 'Old', 30)
      const fresh = await quizOf(ana.id, 'Fresh', 1)
      await getDb().question.create({ data: { quizId: fresh.id, position: 0, text: 'Q?' } })

      const body = (await list(ana.id)).json()
      expect(body.user).toEqual({ id: ana.id, name: 'ana', email: `ana${DOMAIN}` })
      expect(body).toMatchObject({ page: 1, pages: 1, total: 2 })
      expect(body.quizzes.map((q: { title: string }) => q.title)).toEqual(['Fresh', 'Old'])
      expect(body.quizzes[0]).toEqual({
        id: fresh.id,
        title: 'Fresh',
        description: null,
        review: 'APPROVED',
        reviewReason: null,
        createdAt: fresh.createdAt.toISOString(),
        updatedAt: fresh.updatedAt.toISOString(),
        _count: { questions: 1 },
      })
      expect(JSON.stringify(body)).not.toContain('secret-hash')
    })

    it('shows the quizzes of an admin too', async () => {
      const boss = await getDb().user.findFirstOrThrow({ where: { email: `admin${DOMAIN}` } })
      await quizOf(boss.id, 'Mine')
      const body = (await list(boss.id)).json()
      expect(body.quizzes.map((q: { title: string }) => q.title)).toEqual(['Mine'])
    })

    it('answers an empty page, not an error, for a user with no quizzes', async () => {
      const body = (await list(ana.id)).json()
      expect(body).toMatchObject({ quizzes: [], page: 1, pages: 1, total: 0 })
    })

    it('pages by ten, and answers the last page for a page past the end', async () => {
      for (let n = 0; n < 12; n++) await quizOf(ana.id, `Quiz ${String(n).padStart(2, '0')}`, n)
      const first = (await list(ana.id)).json()
      expect([first.quizzes.length, first.page, first.pages, first.total]).toEqual([ADMIN_PAGE_SIZE, 1, 2, 12])
      const second = (await list(ana.id, '?page=2')).json()
      expect(second.quizzes.map((q: { title: string }) => q.title)).toEqual(['Quiz 10', 'Quiz 11'])
      const past = (await list(ana.id, '?page=99')).json()
      expect([past.page, past.quizzes.length]).toEqual([2, 2])
    })

    it.each(['0', '-1', 'x', '1.5', ''])('refuses the page %j', async (page) => {
      const res = await list(ana.id, `?page=${page}`)
      expect(res.statusCode).toBe(400)
      expect(res.json().errorCodes.page).toBe('invalid_fields')
    })

    it.each([UNKNOWN_ID, 'not-an-id'])('answers 404 for the user %s', async (id) => {
      const res = await list(id)
      expect([res.statusCode, res.json().code]).toEqual([404, 'user_not_found'])
    })
  })

  describe('one quiz', () => {
    async function fullQuiz() {
      const quiz = await quizOf(ana.id, 'Friday')
      await getDb().quiz.update({ where: { id: quiz.id }, data: { description: 'Ten rounds' } })
      // Saved out of order, to see them come back by position.
      await getDb().question.create({
        data: {
          quizId: quiz.id,
          position: 1,
          text: 'Second?',
          timeLimitSec: 30,
          points: 500,
          options: { create: [{ position: 0, text: 'No', isCorrect: false }] },
        },
      })
      await getDb().question.create({
        data: {
          quizId: quiz.id,
          position: 0,
          text: 'First?',
          options: {
            create: [
              { position: 1, text: 'Yes', isCorrect: true },
              { position: 0, text: 'Maybe', isCorrect: false },
            ],
          },
        },
      })
      return quiz
    }

    it('needs a session, and an admin', async () => {
      const quiz = await fullQuiz()
      const visitor = await get(`/api/admin/quizzes/${quiz.id}`)
      expect([visitor.statusCode, visitor.json().code]).toEqual([401, 'not_logged_in'])
      const notAdmin = await get(`/api/admin/quizzes/${quiz.id}`, host)
      expect([notAdmin.statusCode, notAdmin.json().code]).toEqual([403, 'forbidden'])
      const demoted = await get(`/api/admin/quizzes/${quiz.id}`, token(ana, 'ADMIN'))
      expect(demoted.statusCode).toBe(403)
    })

    it('answers the whole quiz, in order, with the correct answers marked, and whose it is', async () => {
      const quiz = await fullQuiz()
      const res = await get(`/api/admin/quizzes/${quiz.id}`, admin)
      expect(res.statusCode).toBe(200)
      const body = res.json()
      expect(body.owner).toEqual({ id: ana.id, name: 'ana' })
      expect(body.quiz).toMatchObject({ id: quiz.id, title: 'Friday', description: 'Ten rounds' })
      expect(body.quiz.questions.map((q: { text: string; position: number }) => [q.position, q.text])).toEqual([
        [0, 'First?'],
        [1, 'Second?'],
      ])
      expect(body.quiz.questions[0]).toMatchObject({ timeLimitSec: 20, points: 1000 })
      expect(body.quiz.questions[1]).toMatchObject({ timeLimitSec: 30, points: 500 })
      expect(body.quiz.questions[0].options.map((o: { text: string; isCorrect: boolean }) => [o.text, o.isCorrect])).toEqual([
        ['Maybe', false],
        ['Yes', true],
      ])
      expect(JSON.stringify(body)).not.toContain('ownerId')
    })

    it.each([UNKNOWN_ID, 'not-an-id'])('answers 404 for the quiz %s', async (id) => {
      const res = await get(`/api/admin/quizzes/${id}`, admin)
      expect([res.statusCode, res.json().code]).toEqual([404, 'quiz_not_found'])
    })

    // Deleting, with a reason, is the one change an admin makes (delete.test.ts).
    it('cannot change a quiz: no such route, and the quiz stays as it was (D-034)', async () => {
      const quiz = await fullQuiz()
      const res = await app.inject({ method: 'PUT', url: `/api/admin/quizzes/${quiz.id}`, payload: {}, cookies: { pp_session: admin } })
      expect(res.statusCode).toBe(404)
      expect(await getDb().quiz.count({ where: { id: quiz.id } })).toBe(1)
    })

    it('still keeps the host routes to the creator: an admin gets 404 on the quiz of someone else', async () => {
      const quiz = await fullQuiz()
      const res = await get(`/api/quizzes/${quiz.id}`, admin)
      expect([res.statusCode, res.json().code]).toEqual([404, 'quiz_not_found'])
    })
  })
})
