import type { Role } from '@pingpint/shared'
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest'
import { buildApp } from '../app.js'
import { getDb } from '../db.js'

const DOMAIN = '@quizrejected.test.invalid'
const UNKNOWN_ID = '00000000-0000-4000-8000-000000000000'
// This file's words start with qzj (the other review tests use qzr, qzq and qzx and run side by side).
const WORD = 'qzjtigara'

describe.skipIf(!process.env.DATABASE_URL)('a rejected quiz and the request for another review (C-018, D-039)', () => {
  let app: ReturnType<typeof buildApp>['app']
  let ana: string
  let bob: string
  let quizId: string

  const clean = async () => {
    await getDb().user.deleteMany({ where: { email: { endsWith: DOMAIN } } })
    await getDb().forbiddenWord.deleteMany({ where: { word: { startsWith: 'qzj' } } })
  }

  async function signedIn(name: string, role: Role = 'HOST') {
    const user = await getDb().user.create({
      data: { name, role, email: `${name}${DOMAIN}`, passwordHash: 'unused', emailVerifiedAt: new Date() },
    })
    return { token: app.jwt.sign({ userId: user.id, role }), id: user.id }
  }

  const send = (method: 'GET' | 'POST' | 'PUT', url: string, token: string, payload?: object) =>
    app.inject({ method, url, payload, cookies: { pp_session: token } })
  const request = (id = quizId, token = ana) => send('POST', `/api/quizzes/${id}/review-request`, token)
  const save = async (title: string) => (await send('PUT', `/api/quizzes/${quizId}`, ana, { title, questions: [] })).json()
  const state = () => getDb().quiz.findUniqueOrThrow({ where: { id: quizId }, select: { review: true, reviewReason: true } })
  const reject = () => getDb().quiz.update({ where: { id: quizId }, data: { review: 'REJECTED', reviewReason: 'Not for a pub' } })

  beforeEach(async () => {
    await clean()
    await getDb().forbiddenWord.create({ data: { word: WORD } })
    app = buildApp().app
    await app.ready()
    const owner = await signedIn('ana')
    ana = owner.token
    bob = (await signedIn('bob')).token
    quizId = (await getDb().quiz.create({ data: { title: 'Pub night', ownerId: owner.id } })).id
    await reject()
  })
  afterEach(() => app.close())
  afterAll(clean)

  it('shows the host the state and the reason, on the quiz and in the list', async () => {
    const one = (await send('GET', `/api/quizzes/${quizId}`, ana)).json().quiz
    expect(one).toMatchObject({ review: 'REJECTED', reviewReason: 'Not for a pub' })
    const listed = (await send('GET', '/api/quizzes', ana)).json().quizzes[0]
    expect(listed).toMatchObject({ review: 'REJECTED', reviewReason: 'Not for a pub' })
  })

  describe('saving', () => {
    it('keeps a rejected quiz rejected, whatever the text, and keeps the reason', async () => {
      const clean = await save('A clean title')
      expect(clean.quiz).toMatchObject({ review: 'REJECTED', reviewReason: 'Not for a pub' })
      expect(clean.flaggedWords).toEqual([])
      const flagged = await save(`About ${WORD}`)
      expect(flagged.quiz.review).toBe('REJECTED')
      expect(flagged.flaggedWords).toEqual([WORD])
      expect(await state()).toEqual({ review: 'REJECTED', reviewReason: 'Not for a pub' })
    })
  })

  describe('asking for another review', () => {
    it('puts the quiz back in the queue without a change, and keeps the reason', async () => {
      const res = await request()
      expect(res.statusCode).toBe(200)
      expect(res.json()).toMatchObject({ quiz: { id: quizId, review: 'PENDING_REVIEW', reviewReason: 'Not for a pub' }, flaggedWords: [] })
      expect(await state()).toEqual({ review: 'PENDING_REVIEW', reviewReason: 'Not for a pub' })
    })

    it('keeps the quiz pending through a save with no forbidden word: only an admin approves it', async () => {
      await request()
      const saved = await save('A clean title')
      expect(saved.quiz).toMatchObject({ review: 'PENDING_REVIEW', reviewReason: 'Not for a pub' })
      expect(await state()).toEqual({ review: 'PENDING_REVIEW', reviewReason: 'Not for a pub' })
    })

    it('names the forbidden words the quiz holds now', async () => {
      await getDb().quiz.update({ where: { id: quizId }, data: { title: `About ${WORD}` } })
      expect((await request()).json().flaggedWords).toEqual([WORD])
    })

    it('keeps the quiz pending even when no word matches any more', async () => {
      expect((await request()).json().quiz.review).toBe('PENDING_REVIEW')
    })

    it.each(['APPROVED', 'PENDING_REVIEW'] as const)('answers 409 quiz_not_rejected for a quiz that is %s', async (review) => {
      await getDb().quiz.update({ where: { id: quizId }, data: { review, reviewReason: null } })
      const res = await request()
      expect([res.statusCode, res.json().code]).toEqual([409, 'quiz_not_rejected'])
      expect((await state()).review).toBe(review)
    })

    it('lets only one of two requests through', async () => {
      const [a, b] = await Promise.all([request(), request()])
      expect([a.statusCode, b.statusCode].sort()).toEqual([200, 409])
    })

    it('answers 404 for an unknown id and for someone else’s quiz', async () => {
      expect((await request(UNKNOWN_ID)).statusCode).toBe(404)
      expect((await request('not-an-id')).statusCode).toBe(404)
      const other = await request(quizId, bob)
      expect([other.statusCode, other.json().code]).toEqual([404, 'quiz_not_found'])
      expect((await state()).review).toBe('REJECTED')
    })

    it('needs a session', async () => {
      const res = await app.inject({ method: 'POST', url: `/api/quizzes/${quizId}/review-request` })
      expect(res.statusCode).toBe(401)
    })
  })
})
