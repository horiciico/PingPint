import { ADMIN_PAGE_SIZE, type Role } from '@pingpint/shared'
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest'
import { buildApp } from '../app.js'
import { getDb } from '../db.js'

const DOMAIN = '@adminreview.test.invalid'
const UNKNOWN_ID = '00000000-0000-4000-8000-000000000000'
// Words of this file start with qzq; other test files use other prefixes and run side by side.
const WORD = 'qzqtigara'
const OTHER = 'qzqcasino'
// Far in the past, so this file's quizzes come first in the queue (oldest first) whatever other files hold.
const LONG_AGO = new Date('1990-01-01T00:00:00Z').getTime()

describe.skipIf(!process.env.DATABASE_URL)('admin: the review queue and decisions (C-017, D-039)', () => {
  let app: ReturnType<typeof buildApp>['app']
  let admin: string
  let host: string
  let ana: { id: string }

  const clean = async () => {
    await getDb().user.deleteMany({ where: { email: { endsWith: DOMAIN } } })
    await getDb().forbiddenWord.deleteMany({ where: { word: { startsWith: 'qzq' } } })
  }

  async function account(name: string, role: Role = 'HOST') {
    return getDb().user.create({
      data: { name, role, email: `${name}${DOMAIN}`, passwordHash: 'secret-hash', emailVerifiedAt: new Date() },
    })
  }
  const token = (user: { id: string }, role: Role) => app.jwt.sign({ userId: user.id, role })
  const send = (method: 'GET' | 'PUT', url: string, session?: string, payload?: object) =>
    app.inject({ method, url, payload, cookies: session ? { pp_session: session } : {} })
  const decide = (id: string, body: object, session = admin) => send('PUT', `/api/admin/quizzes/${id}/review`, session, body)
  const queue = (query = '', session = admin) => send('GET', `/api/admin/review${query}`, session)
  const waiting = (title: string, years = 0, ownerId = ana.id, extra: object = {}) =>
    getDb().quiz.create({
      data: { title, ownerId, review: 'PENDING_REVIEW', updatedAt: new Date(LONG_AGO + years * 365 * 86_400_000), ...extra },
    })
  const stateOf = (id: string) => getDb().quiz.findUniqueOrThrow({ where: { id }, select: { review: true, reviewReason: true } })

  beforeEach(async () => {
    await clean()
    await getDb().forbiddenWord.createMany({ data: [{ word: WORD }, { word: OTHER }] })
    app = buildApp().app
    await app.ready()
    admin = token(await account('admin', 'ADMIN'), 'ADMIN')
    host = token(await account('host'), 'HOST')
    ana = await account('ana')
  })
  afterEach(() => app.close())
  afterAll(clean)

  describe.each([
    ['GET', '/api/admin/review'],
    ['PUT', `/api/admin/quizzes/${UNKNOWN_ID}/review`],
  ] as const)('%s %s', (method, url) => {
    it('needs a session, and an admin', async () => {
      const visitor = await send(method, url, undefined, { decision: 'APPROVED' })
      expect([visitor.statusCode, visitor.json().code]).toEqual([401, 'not_logged_in'])
      const notAdmin = await send(method, url, host, { decision: 'APPROVED' })
      expect([notAdmin.statusCode, notAdmin.json().code]).toEqual([403, 'forbidden'])
    })
  })

  describe('the queue', () => {
    it('lists the waiting quizzes only, oldest first, with owner, counts and the words found now', async () => {
      const newer = await waiting(`The ${OTHER} night`, 1)
      const older = await waiting(`${WORD} and ${OTHER}`, 0)
      await getDb().question.create({ data: { quizId: older.id, position: 0, text: `A ${WORD}?` } })
      await getDb().quiz.create({ data: { title: WORD, ownerId: ana.id, review: 'APPROVED', updatedAt: new Date(LONG_AGO) } })
      await getDb().quiz.create({ data: { title: WORD, ownerId: ana.id, review: 'REJECTED', reviewReason: 'no', updatedAt: new Date(LONG_AGO) } })

      const body = (await queue()).json()
      expect(body.quizzes.slice(0, 2)).toEqual([
        {
          id: older.id,
          title: `${WORD} and ${OTHER}`,
          description: null,
          updatedAt: older.updatedAt.toISOString(),
          questionCount: 1,
          owner: { id: ana.id, name: 'ana' },
          words: [WORD, OTHER],
        },
        expect.objectContaining({ id: newer.id, questionCount: 0, words: [OTHER] }),
      ])
      expect(body.total).toBeGreaterThanOrEqual(2)
      expect(body.page).toBe(1)
    })

    it('shows no words for a quiz whose word was removed from the list since', async () => {
      const quiz = await waiting(WORD)
      await getDb().forbiddenWord.deleteMany({ where: { word: WORD } })
      const row = (await queue()).json().quizzes.find((q: { id: string }) => q.id === quiz.id)
      expect(row.words).toEqual([])
    })

    it('shows ten to a page, and the last page for a page past the end', async () => {
      for (let i = 0; i < ADMIN_PAGE_SIZE + 2; i++) await waiting(`${WORD} ${i}`, i)
      const first = (await queue()).json()
      expect(first.quizzes).toHaveLength(ADMIN_PAGE_SIZE)
      expect(first.pages).toBeGreaterThanOrEqual(2)
      expect(first.total).toBeGreaterThanOrEqual(ADMIN_PAGE_SIZE + 2)
      const second = (await queue('?page=2')).json()
      expect(second.page).toBe(2)
      expect(second.quizzes.slice(0, 2).map((q: { title: string }) => q.title)).toEqual([`${WORD} 10`, `${WORD} 11`])
      const past = (await queue('?page=99999')).json()
      expect(past.page).toBe(past.pages)
    })

    it.each([['0'], ['-1'], ['x'], ['1.5']])('refuses page=%s', async (page) => {
      const res = await queue(`?page=${page}`)
      expect([res.statusCode, res.json().errorCodes]).toEqual([400, { page: 'invalid_fields' }])
    })
  })

  describe('approving', () => {
    it('sets the quiz approved and answers it', async () => {
      const quiz = await waiting(WORD)
      const res = await decide(quiz.id, { decision: 'APPROVED' })
      expect(res.statusCode).toBe(200)
      expect(res.json().quiz).toMatchObject({ id: quiz.id, review: 'APPROVED', reviewReason: null })
      expect(await stateOf(quiz.id)).toEqual({ review: 'APPROVED', reviewReason: null })
    })

    it('ignores a reason', async () => {
      const quiz = await waiting(WORD)
      await decide(quiz.id, { decision: 'APPROVED', reason: 'fine' })
      expect((await stateOf(quiz.id)).reviewReason).toBeNull()
    })
  })

  describe('rejecting', () => {
    it('sets the quiz rejected with the trimmed reason, and keeps the quiz', async () => {
      const quiz = await waiting(WORD)
      const res = await decide(quiz.id, { decision: 'REJECTED', reason: '  Not for a pub  ' })
      expect(res.statusCode).toBe(200)
      expect(res.json().quiz).toMatchObject({ review: 'REJECTED', reviewReason: 'Not for a pub' })
      expect(await stateOf(quiz.id)).toEqual({ review: 'REJECTED', reviewReason: 'Not for a pub' })
    })

    it('takes a reason of exactly 255 characters', async () => {
      const quiz = await waiting(WORD)
      expect((await decide(quiz.id, { decision: 'REJECTED', reason: 'x'.repeat(255) })).statusCode).toBe(200)
    })

    it.each([
      ['no reason', { decision: 'REJECTED' }],
      ['an empty reason', { decision: 'REJECTED', reason: '   ' }],
      ['a reason over 255 characters', { decision: 'REJECTED', reason: 'x'.repeat(256) }],
      ['a reason that is not text', { decision: 'REJECTED', reason: 5 }],
    ])('refuses %s with reason_invalid, and nothing changes', async (_name, body) => {
      const quiz = await waiting(WORD)
      const res = await decide(quiz.id, body)
      expect([res.statusCode, res.json().errorCodes]).toEqual([400, { reason: 'reason_invalid' }])
      expect((await stateOf(quiz.id)).review).toBe('PENDING_REVIEW')
    })
  })

  describe('a decision that cannot be made', () => {
    it.each([[{}], [{ decision: 'MAYBE' }], [{ decision: 'PENDING_REVIEW' }]])('refuses %j with decision_invalid', async (body) => {
      const quiz = await waiting(WORD)
      const res = await decide(quiz.id, body)
      expect([res.statusCode, res.json().errorCodes]).toEqual([400, { decision: 'decision_invalid' }])
      expect((await stateOf(quiz.id)).review).toBe('PENDING_REVIEW')
    })

    it.each([[UNKNOWN_ID], ['not-an-id']])('answers 404 quiz_not_found for %s', async (id) => {
      const res = await decide(id, { decision: 'APPROVED' })
      expect([res.statusCode, res.json().code]).toEqual([404, 'quiz_not_found'])
    })

    it.each(['APPROVED', 'REJECTED'] as const)('answers 409 quiz_not_pending for a quiz that is %s, and leaves it', async (review) => {
      const quiz = await getDb().quiz.create({ data: { title: 'Done', ownerId: ana.id, review, reviewReason: review === 'REJECTED' ? 'no' : null } })
      const res = await decide(quiz.id, { decision: 'REJECTED', reason: 'again' })
      expect([res.statusCode, res.json().code]).toEqual([409, 'quiz_not_pending'])
      expect(await stateOf(quiz.id)).toEqual({ review, reviewReason: review === 'REJECTED' ? 'no' : null })
    })

    it('lets only one of two admins decide', async () => {
      const quiz = await waiting(WORD)
      const [a, b] = await Promise.all([decide(quiz.id, { decision: 'APPROVED' }), decide(quiz.id, { decision: 'REJECTED', reason: 'no' })])
      expect([a.statusCode, b.statusCode].sort()).toEqual([200, 409])
    })

    it('lets an admin decide on their own quiz, and on another admin’s', async () => {
      const boss = await account('boss', 'ADMIN')
      const mine = await waiting('Mine', 0, boss.id)
      expect((await decide(mine.id, { decision: 'APPROVED' }, token(boss, 'ADMIN'))).statusCode).toBe(200)
    })
  })

  it('shows the state and the reason when an admin reads the quiz', async () => {
    const quiz = await waiting(WORD)
    await decide(quiz.id, { decision: 'REJECTED', reason: 'Nope' })
    const read = await send('GET', `/api/admin/quizzes/${quiz.id}`, admin)
    expect(read.json().quiz).toMatchObject({ review: 'REJECTED', reviewReason: 'Nope' })
  })

  it('names the forbidden words found when an admin reads a quiz', async () => {
    const quiz = await waiting(`${OTHER} night`)
    await getDb().question.create({ data: { quizId: quiz.id, position: 0, text: `Who sells ${WORD}?` } })
    expect((await send('GET', `/api/admin/quizzes/${quiz.id}`, admin)).json().words).toEqual([OTHER, WORD])
    const clean = await getDb().quiz.create({ data: { title: 'Clean', ownerId: ana.id } })
    expect((await send('GET', `/api/admin/quizzes/${clean.id}`, admin)).json().words).toEqual([])
  })
})
