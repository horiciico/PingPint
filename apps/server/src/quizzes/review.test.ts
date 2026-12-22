import type { Role } from '@pingpint/shared'
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest'
import { buildApp } from '../app.js'
import { getDb } from '../db.js'

const DOMAIN = '@quizreview.test.invalid'
// The words of these tests all start with qzr (words.test.ts uses qzx, and the two files run side by side), so no other test file's quiz can match them.
const WORD = 'qzrtigara'
const OTHER = 'qzrcasino'

const option = (text: string, isCorrect = false) => ({ text, isCorrect })
const question = (text: string, answer = 'Yes') => ({ text, options: [option(answer, true), option('No')] })

describe.skipIf(!process.env.DATABASE_URL)('quiz review on save (C-016, D-038)', () => {
  let app: ReturnType<typeof buildApp>['app']
  let ana: string
  let admin: string

  const clean = async () => {
    await getDb().user.deleteMany({ where: { email: { endsWith: DOMAIN } } })
    await getDb().forbiddenWord.deleteMany({ where: { word: { startsWith: 'qzr' } } })
  }

  async function signedIn(name: string, role: Role = 'HOST') {
    const user = await getDb().user.create({
      data: { name, role, email: `${name}${DOMAIN}`, passwordHash: 'unused', emailVerifiedAt: new Date() },
    })
    return app.jwt.sign({ userId: user.id, role })
  }

  const send = (method: 'GET' | 'POST' | 'PUT', url: string, token: string, payload?: object) =>
    app.inject({ method, url, payload, cookies: { pp_session: token } })
  const create = async (payload: object = { title: 'Pub night' }) => (await send('POST', '/api/quizzes', ana, payload)).json()
  const save = async (id: string, payload: object) => {
    const res = await send('PUT', `/api/quizzes/${id}`, ana, payload)
    expect(res.statusCode).toBe(200)
    return res.json()
  }
  const read = async (id: string) => (await send('GET', `/api/quizzes/${id}`, ana)).json().quiz

  beforeEach(async () => {
    await clean()
    await getDb().forbiddenWord.createMany({ data: [{ word: WORD }, { word: OTHER }] })
    app = buildApp().app
    await app.ready()
    ana = await signedIn('ana')
    admin = await signedIn('admin', 'ADMIN')
  })
  afterEach(() => app.close())
  afterAll(clean)

  it('starts approved, with nothing flagged', async () => {
    const { quiz, flaggedWords } = await create()
    expect(quiz.review).toBe('APPROVED')
    expect(flaggedWords).toEqual([])
  })

  it('a clean save stays approved and names no words', async () => {
    const { quiz } = await create()
    const saved = await save(quiz.id, { title: 'Pub night', questions: [question('Capital of France?', 'Paris')] })
    expect(saved.quiz.review).toBe('APPROVED')
    expect(saved.flaggedWords).toEqual([])
  })

  it.each([
    ['the title', { title: `A ${WORD} night` }],
    ['the description', { title: 'Pub night', description: `About ${WORD}` }],
    ['a question', { title: 'Pub night', questions: [question(`Who sells ${WORD}?`)] }],
    ['an answer', { title: 'Pub night', questions: [question('Which one?', `The ${WORD}`)] }],
  ])('saves the quiz and flags it when %s holds a forbidden word', async (_where, body) => {
    const { quiz } = await create()
    const saved = await save(quiz.id, { questions: [], ...body })
    expect(saved.quiz.review).toBe('PENDING_REVIEW')
    expect(saved.flaggedWords).toEqual([WORD])
    expect((await read(quiz.id)).review).toBe('PENDING_REVIEW')
    const listed = (await send('GET', '/api/quizzes', ana)).json().quizzes
    expect(listed.find((q: { id: string }) => q.id === quiz.id).review).toBe('PENDING_REVIEW')
  })

  it('ignores capitals and diacritics, and matches whole words only', async () => {
    const { quiz } = await create()
    const hit = await save(quiz.id, { title: 'QZRȚIGARĂ!', questions: [] })
    expect(hit.flaggedWords).toEqual([WORD])
    const miss = await save(quiz.id, { title: `${WORD}s and x${WORD}`, questions: [] })
    expect(miss.flaggedWords).toEqual([])
    expect(miss.quiz.review).toBe('APPROVED')
  })

  it('names each word once, in the order found', async () => {
    const { quiz } = await create()
    const saved = await save(quiz.id, {
      title: `${OTHER} and ${WORD}`,
      description: `${WORD} again`,
      questions: [question(`${OTHER}?`)],
    })
    expect(saved.flaggedWords).toEqual([OTHER, WORD])
  })

  it('checks the whole quiz on every save, so a quiz approved before is flagged again', async () => {
    const { quiz } = await create()
    expect((await save(quiz.id, { title: 'Clean', questions: [] })).quiz.review).toBe('APPROVED')
    expect((await save(quiz.id, { title: WORD, questions: [] })).quiz.review).toBe('PENDING_REVIEW')
    await getDb().quiz.update({ where: { id: quiz.id }, data: { review: 'APPROVED' } }) // an admin approved it
    expect((await save(quiz.id, { title: WORD, questions: [] })).quiz.review).toBe('PENDING_REVIEW')
  })

  it('makes a pending quiz approved again once the word is gone', async () => {
    const { quiz } = await create()
    await save(quiz.id, { title: WORD, questions: [] })
    const fixed = await save(quiz.id, { title: 'Fixed', questions: [] })
    expect(fixed.quiz.review).toBe('APPROVED')
    expect(fixed.flaggedWords).toEqual([])
  })

  it('flags a new quiz created with a forbidden word', async () => {
    const res = await send('POST', '/api/quizzes', ana, { title: WORD, description: 'x' })
    expect(res.statusCode).toBe(201)
    expect(res.json().quiz.review).toBe('PENDING_REVIEW')
    expect(res.json().flaggedWords).toEqual([WORD])
  })

  it('does not flag anything when the list is empty', async () => {
    await getDb().forbiddenWord.deleteMany({ where: { word: { startsWith: 'qzr' } } })
    const { quiz } = await create()
    expect((await save(quiz.id, { title: WORD, questions: [] })).flaggedWords).toEqual([])
  })

  it('leaves the review state alone when the save is refused', async () => {
    const { quiz } = await create()
    await save(quiz.id, { title: WORD, questions: [] })
    const res = await send('PUT', `/api/quizzes/${quiz.id}`, ana, { title: 'x'.repeat(101), questions: [] })
    expect(res.statusCode).toBe(400)
    expect((await read(quiz.id)).review).toBe('PENDING_REVIEW')
  })

  it('shows the review state to an admin reading the quiz, without a way to change it (D-034)', async () => {
    const { quiz } = await create()
    await save(quiz.id, { title: WORD, questions: [] })
    const res = await send('GET', `/api/admin/quizzes/${quiz.id}`, admin)
    expect(res.json().quiz.review).toBe('PENDING_REVIEW')
    expect((await send('PUT', `/api/admin/quizzes/${quiz.id}`, admin, { title: 'x', questions: [] })).statusCode).toBe(404)
  })
})
