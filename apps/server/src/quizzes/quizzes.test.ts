import type { Role } from '@pingpint/shared'
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest'
import { buildApp } from '../app.js'
import { getDb } from '../db.js'

const DOMAIN = '@quiz.test.invalid'
const UNKNOWN_ID = '00000000-0000-4000-8000-000000000000'

const option = (text: string, isCorrect = false) => ({ text, isCorrect })
const question = (text: string, extra: object = {}) => ({ text, options: [option('Yes', true), option('No')], ...extra })

describe.skipIf(!process.env.DATABASE_URL)('quiz API (C-016)', () => {
  let app: ReturnType<typeof buildApp>['app']
  let ana: string
  let bob: string
  let admin: string

  const clean = () => getDb().user.deleteMany({ where: { email: { endsWith: DOMAIN } } })

  /** A confirmed account, as the session cookie that signs it in. */
  async function signedIn(name: string, role: Role = 'HOST') {
    const user = await getDb().user.create({
      data: { name, role, email: `${name}${DOMAIN}`, passwordHash: 'unused', emailVerifiedAt: new Date() },
    })
    return app.jwt.sign({ userId: user.id, role })
  }

  const send = (method: 'GET' | 'POST' | 'PUT' | 'DELETE', url: string, token?: string, payload?: object) =>
    app.inject({ method, url, payload, cookies: token ? { pp_session: token } : {} })
  const create = async (token = ana, payload: object = { title: 'Pub night' }) =>
    (await send('POST', '/api/quizzes', token, payload)).json().quiz
  const save = (id: string, payload: object, token = ana) => send('PUT', `/api/quizzes/${id}`, token, payload)
  const read = async (id: string, token = ana) => (await send('GET', `/api/quizzes/${id}`, token)).json().quiz
  const list = async (token = ana) => (await send('GET', '/api/quizzes', token)).json().quizzes

  beforeEach(async () => {
    await clean()
    app = buildApp().app
    await app.ready()
    ana = await signedIn('ana')
    bob = await signedIn('bob')
    admin = await signedIn('admin', 'ADMIN')
  })
  afterEach(() => app.close())
  afterAll(clean)

  it.each([
    ['GET', '/api/quizzes'],
    ['POST', '/api/quizzes'],
    ['GET', `/api/quizzes/${UNKNOWN_ID}`],
    ['PUT', `/api/quizzes/${UNKNOWN_ID}`],
    ['DELETE', `/api/quizzes/${UNKNOWN_ID}`],
  ] as const)('%s %s needs a session', async (method, url) => {
    const res = await send(method, url)
    expect(res.statusCode).toBe(401)
    expect(res.json().code).toBe('not_logged_in')
  })

  describe('create', () => {
    it('returns 201 with the new quiz, its texts trimmed', async () => {
      const res = await send('POST', '/api/quizzes', ana, { title: '  Pub night  ', description: ' Friday ' })
      expect(res.statusCode).toBe(201)
      expect(res.json().quiz).toEqual({
        id: expect.any(String),
        title: 'Pub night',
        description: 'Friday',
        review: 'APPROVED',
        reviewReason: null,
        createdAt: expect.any(String),
        updatedAt: expect.any(String),
        questions: [],
      })
    })

    it('accepts an empty quiz, even with no body at all', async () => {
      for (const payload of [undefined, {}, { title: '', description: '  ' }]) {
        const res = await send('POST', '/api/quizzes', ana, payload)
        expect(res.statusCode).toBe(201)
        expect(res.json().quiz).toMatchObject({ title: '', description: null, questions: [] })
      }
    })

    it('keeps a description of null', async () => {
      expect((await create(ana, { title: 'A', description: null })).description).toBeNull()
    })
  })

  describe('list', () => {
    it('shows only your quizzes, the last changed first, with their question counts', async () => {
      const first = await create(ana, { title: 'First' })
      await create(ana, { title: 'Second' })
      await create(bob, { title: 'Not yours' })
      await save(first.id, { title: 'First again', questions: [question('One?'), question('Two?')] })

      const quizzes = await list()
      expect(quizzes.map((quiz: { title: string }) => quiz.title)).toEqual(['First again', 'Second'])
      expect(quizzes[0]).toEqual({
        id: first.id,
        title: 'First again',
        description: null,
        review: 'APPROVED',
        reviewReason: null,
        createdAt: expect.any(String),
        updatedAt: expect.any(String),
        _count: { questions: 2 },
      })
      expect(quizzes[1]._count).toEqual({ questions: 0 })
    })

    it('does not show an admin the quizzes of others', async () => {
      await create(ana)
      expect(await list(admin)).toEqual([])
    })
  })

  describe('save', () => {
    it('replaces the title, the description and the questions, in the order sent', async () => {
      const { id } = await create()
      await save(id, { title: 'Old', questions: [question('Gone?')] })

      const res = await save(id, {
        title: ' New ',
        description: 'About',
        questions: [
          question(' Second letter? ', { timeLimitSec: 30, points: 500, options: [option(' B ', true), option('A')] }),
          question('Another?'),
        ],
      })
      expect(res.statusCode).toBe(200)
      const saved = res.json().quiz
      expect(saved).toEqual(await read(id))
      expect(saved).toMatchObject({ title: 'New', description: 'About' })
      expect(saved.questions).toHaveLength(2)
      expect(saved.questions[0]).toEqual({
        id: expect.any(String),
        position: 0,
        text: 'Second letter?',
        timeLimitSec: 30,
        points: 500,
        options: [
          { id: expect.any(String), position: 0, text: 'B', isCorrect: true },
          { id: expect.any(String), position: 1, text: 'A', isCorrect: false },
        ],
      })
      expect(saved.questions[1]).toMatchObject({ position: 1, text: 'Another?', timeLimitSec: 20, points: 1000 })
      expect(await getDb().question.count({ where: { quizId: id } })).toBe(2)
    })

    it.each([
      ['no questions', []],
      ['a question with nothing in it', [{}]],
      ['one option, none marked correct', [{ text: '', options: [{}] }]],
      ['four options, none marked correct', [question('Which?', { options: ['a', 'b', 'c', 'd'].map((t) => option(t)) })]],
    ])('saves a quiz in any state: %s', async (_name, questions) => {
      const { id } = await create()
      const res = await save(id, { questions })
      expect(res.statusCode).toBe(200)
      expect(res.json().quiz.title).toBe('')
      expect(res.json().quiz.questions).toHaveLength(questions.length)
    })

    it('fills in what a question leaves out', async () => {
      const { id } = await create()
      const res = await save(id, { questions: [{ options: [{}] }, {}] })
      expect(res.json().quiz.questions).toMatchObject([
        { text: '', timeLimitSec: 20, points: 1000, options: [{ text: '', isCorrect: false }] },
        { text: '', options: [] },
      ])
    })

    it('accepts values on the limits', async () => {
      const { id } = await create()
      const full = question('q'.repeat(300), {
        timeLimitSec: 120,
        points: 10000,
        options: [option('o'.repeat(200), true), option('b'), option('c'), option('d')],
      })
      const res = await save(id, {
        title: 't'.repeat(100),
        description: 'd'.repeat(500),
        questions: [full, ...Array.from({ length: 99 }, () => question('?', { timeLimitSec: 5, points: 1 }))],
      })
      expect(res.statusCode).toBe(200)
      expect(res.json().quiz.questions).toHaveLength(100)
    })

    const long = (size: number) => 'x'.repeat(size)
    const withQuestion = (extra: object) => ({ questions: [question('Ok?', extra)] })

    it.each<[string, object, string, string]>([
      ['a title over 100 characters', { title: long(101), questions: [] }, 'title', 'title_too_long'],
      ['a title that is not text', { title: 5, questions: [] }, 'title', 'invalid_fields'],
      ['a title with a null character', { title: 'a\u0000b', questions: [] }, 'title', 'invalid_fields'],
      ['a description over 500 characters', { description: long(501), questions: [] }, 'description', 'description_too_long'],
      ['no list of questions', { title: 'A' }, 'questions', 'invalid_fields'],
      ['101 questions', { questions: Array.from({ length: 101 }, () => ({})) }, 'questions', 'too_many_questions'],
      ['a question that is not an object', { questions: ['?'] }, 'questions.0', 'invalid_fields'],
      ['a question over 300 characters', withQuestion({ text: long(301) }), 'questions.0.text', 'question_text_too_long'],
      ['4 seconds', withQuestion({ timeLimitSec: 4 }), 'questions.0.timeLimitSec', 'time_limit_invalid'],
      ['121 seconds', withQuestion({ timeLimitSec: 121 }), 'questions.0.timeLimitSec', 'time_limit_invalid'],
      ['half a second', withQuestion({ timeLimitSec: 20.5 }), 'questions.0.timeLimitSec', 'time_limit_invalid'],
      ['0 points', withQuestion({ points: 0 }), 'questions.0.points', 'points_invalid'],
      ['10001 points', withQuestion({ points: 10001 }), 'questions.0.points', 'points_invalid'],
      [
        '5 options',
        withQuestion({ options: ['a', 'b', 'c', 'd', 'e'].map((t) => option(t)) }),
        'questions.0.options',
        'too_many_options',
      ],
      [
        '2 options marked correct',
        withQuestion({ options: [option('a', true), option('b', true)] }),
        'questions.0.options',
        'more_than_one_correct',
      ],
      [
        'an option over 200 characters',
        withQuestion({ options: [option('a'), option(long(201))] }),
        'questions.0.options.1.text',
        'option_text_too_long',
      ],
      [
        'a correct mark that is not true or false',
        withQuestion({ options: [{ text: 'a', isCorrect: 'yes' }] }),
        'questions.0.options.0.isCorrect',
        'invalid_fields',
      ],
    ])('refuses %s and keeps the quiz as it was', async (_name, payload, field, code) => {
      const { id } = await create()
      await save(id, { title: 'Kept', questions: [question('Kept?')] })
      const before = await read(id)

      const res = await save(id, payload)
      expect(res.statusCode).toBe(400)
      expect(res.json()).toMatchObject({ code: 'invalid_fields', errorCodes: { [field]: code } })
      expect(res.json().errors[field]).toEqual(expect.any(String))
      expect(await read(id)).toEqual(before)
    })

    it('refuses a new quiz with a title that is too long', async () => {
      const res = await send('POST', '/api/quizzes', ana, { title: long(101) })
      expect(res.statusCode).toBe(400)
      expect(res.json().errorCodes).toEqual({ title: 'title_too_long' })
      expect(await list()).toEqual([])
    })
  })

  describe('delete', () => {
    it('removes the quiz with its questions and options', async () => {
      const { id } = await create()
      const saved = (await save(id, { questions: [question('One?')] })).json().quiz

      const res = await send('DELETE', `/api/quizzes/${id}`, ana)
      expect(res.statusCode).toBe(204)
      expect(await list()).toEqual([])
      expect(await getDb().question.count({ where: { quizId: id } })).toBe(0)
      expect(await getDb().answerOption.count({ where: { questionId: saved.questions[0].id } })).toBe(0)
    })

    it('happens to every quiz of an account that is removed', async () => {
      const { id } = await create()
      await save(id, { questions: [question('One?')] })
      await getDb().user.delete({ where: { email: `ana${DOMAIN}` } })
      expect(await getDb().quiz.count({ where: { id } })).toBe(0)
      expect(await getDb().question.count({ where: { quizId: id } })).toBe(0)
    })
  })

  describe('a quiz that is not yours', () => {
    it.each([
      ['GET', undefined],
      ['PUT', { title: 'Taken', questions: [] }],
      ['DELETE', undefined],
    ] as const)('%s answers 404, also to an admin, and changes nothing', async (method, payload) => {
      const { id } = await create()
      await save(id, { title: 'Mine', questions: [question('Mine?')] })
      const before = await read(id)

      for (const token of [bob, admin]) {
        const res = await send(method, `/api/quizzes/${id}`, token, payload)
        expect(res.statusCode).toBe(404)
        expect(res.json().code).toBe('quiz_not_found')
      }
      expect(await read(id)).toEqual(before)
    })

    it.each(['GET', 'PUT', 'DELETE'] as const)('%s answers 404 for an id that is unknown or malformed', async (method) => {
      for (const id of [UNKNOWN_ID, 'nope']) {
        const res = await send(method, `/api/quizzes/${id}`, ana, method === 'PUT' ? { questions: [] } : undefined)
        expect(res.statusCode).toBe(404)
        expect(res.json().code).toBe('quiz_not_found')
      }
    })
  })
})
