import type { Role } from '@pingpint/shared'
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { buildApp } from '../app.js'
import { getDb } from '../db.js'
import { createRechecker } from './recheck.js'

const DOMAIN = '@quizrecheck.test.invalid'
// This file's words start with qzk (the other test files use other prefixes and run side by side).
const WORD = 'qzktigara'
const OTHER = 'qzkcasino'
const LOG = () => ({ error: vi.fn() })

describe.skipIf(!process.env.DATABASE_URL)('scanning the approved quizzes when a word is added (D-040)', () => {
  let ana: string

  const clean = async () => {
    await getDb().user.deleteMany({ where: { email: { endsWith: DOMAIN } } })
    await getDb().forbiddenWord.deleteMany({ where: { word: { startsWith: 'qzk' } } })
  }
  const quiz = (title: string, extra: object = {}) => getDb().quiz.create({ data: { title, ownerId: ana, ...extra } })
  const stateOf = (id: string) => getDb().quiz.findUniqueOrThrow({ where: { id }, select: { review: true, reviewReason: true, updatedAt: true } })
  const scan = async (words: string[], size = 2, db?: never) => {
    const rechecker = createRechecker(LOG(), size, db)
    rechecker.start(words)
    await rechecker.idle()
  }

  beforeEach(async () => {
    await clean()
    ana = (await getDb().user.create({ data: { name: 'ana', email: `ana${DOMAIN}`, passwordHash: 'x', emailVerifiedAt: new Date(), createdAt: new Date('2020-01-01T00:00:00Z') } })).id
  })
  afterAll(clean)

  it.each([
    ['the title', { title: `A ${WORD} night` }],
    ['the description', { title: 'Pub night', description: `About ${WORD}` }],
  ])('holds an approved quiz whose %s holds the word, and leaves its saved date alone', async (_where, data) => {
    const held = await getDb().quiz.create({ data: { ...data, ownerId: ana, updatedAt: new Date('2026-01-01T10:00:00Z') } })
    await scan([WORD])
    expect(await stateOf(held.id)).toEqual({ review: 'PENDING_REVIEW', reviewReason: null, updatedAt: held.updatedAt })
  })

  it('holds a quiz whose question or answer holds the word, whatever the case or diacritics', async () => {
    const byQuestion = await quiz('One')
    await getDb().question.create({ data: { quizId: byQuestion.id, position: 0, text: `Who sells ${WORD.toUpperCase()}?` } })
    const byAnswer = await quiz('Two')
    const q = await getDb().question.create({ data: { quizId: byAnswer.id, position: 0, text: 'Which?' } })
    await getDb().answerOption.create({ data: { questionId: q.id, position: 0, text: 'Qzkțigară', isCorrect: true } })
    await scan([WORD])
    expect((await stateOf(byQuestion.id)).review).toBe('PENDING_REVIEW')
    expect((await stateOf(byAnswer.id)).review).toBe('PENDING_REVIEW')
  })

  it('leaves a quiz without the word, and one that only holds part of it', async () => {
    const clean = await quiz('Clean')
    const part = await quiz(`${WORD}s and x${WORD}`)
    await scan([WORD])
    expect((await stateOf(clean.id)).review).toBe('APPROVED')
    expect((await stateOf(part.id)).review).toBe('APPROVED')
  })

  it('looks only for the new word, so a word seen before does not send a quiz back to the queue', async () => {
    await getDb().forbiddenWord.create({ data: { word: OTHER } })
    const seen = await quiz(`${OTHER} night`)
    await scan([WORD])
    expect((await stateOf(seen.id)).review).toBe('APPROVED')
  })

  it('leaves the quizzes that are pending or rejected as they are, with their reason', async () => {
    const pending = await quiz(WORD, { review: 'PENDING_REVIEW', reviewReason: 'Before' })
    const rejected = await quiz(WORD, { review: 'REJECTED', reviewReason: 'Not for a pub' })
    await scan([WORD])
    expect(await stateOf(pending.id)).toMatchObject({ review: 'PENDING_REVIEW', reviewReason: 'Before' })
    expect(await stateOf(rejected.id)).toMatchObject({ review: 'REJECTED', reviewReason: 'Not for a pub' })
  })

  it('checks every quiz when there are more than one batch', async () => {
    const made = await Promise.all([1, 2, 3, 4, 5].map((n) => quiz(`${WORD} ${n}`)))
    await scan([WORD], 2)
    expect((await Promise.all(made.map((m) => stateOf(m.id)))).map((s) => s.review)).toEqual(Array(5).fill('PENDING_REVIEW'))
  })

  it('checks a batch that fills exactly, then finds nothing more', async () => {
    const made = await Promise.all([1, 2].map((n) => quiz(`${WORD} ${n}`)))
    const everyone = await getDb().quiz.count({ where: { review: 'APPROVED' } })
    await scan([WORD], everyone)
    expect((await stateOf(made[0].id)).review).toBe('PENDING_REVIEW')
  })

  it('skips a quiz the host saved after it was read, since the save checks it whole', async () => {
    const racing = await quiz(`${WORD} night`)
    const real = getDb()
    const db = {
      quiz: {
        findMany: async (args: never) => {
          const rows = await real.quiz.findMany(args)
          await real.quiz.update({ where: { id: racing.id }, data: { title: 'Clean now' } })
          return rows
        },
        updateMany: (args: never) => real.quiz.updateMany(args),
      },
    } as never
    await scan([WORD], 2, db)
    expect((await stateOf(racing.id)).review).toBe('APPROVED')
  })

  it('goes on when a quiz is deleted while the scan runs', async () => {
    const made = await Promise.all([1, 2, 3, 4].map((n) => quiz(`${WORD} ${n}`)))
    const real = getDb()
    let deleted = false
    const db = {
      quiz: {
        findMany: async (args: never) => {
          const rows = await real.quiz.findMany(args)
          if (!deleted && rows.length) {
            deleted = true
            await real.quiz.deleteMany({ where: { id: rows[rows.length - 1].id } })
          }
          return rows
        },
        updateMany: (args: never) => real.quiz.updateMany(args),
      },
    } as never
    await scan([WORD], 2, db)
    const states = await Promise.all(made.map((m) => real.quiz.findUnique({ where: { id: m.id }, select: { review: true } })))
    expect(states.filter((state) => state && state.review === 'PENDING_REVIEW').length).toBeGreaterThanOrEqual(3)
  })

  it('runs one scan at a time, and checks the words added meanwhile together afterwards', async () => {
    const first = await quiz(`${WORD} night`)
    const second = await quiz(`${OTHER} night`)
    const rechecker = createRechecker(LOG(), 2)
    rechecker.start([WORD])
    rechecker.start([OTHER])
    await rechecker.idle()
    expect((await stateOf(first.id)).review).toBe('PENDING_REVIEW')
    expect((await stateOf(second.id)).review).toBe('PENDING_REVIEW')
  })

  it('can be started again once a scan has ended', async () => {
    const rechecker = createRechecker(LOG(), 2)
    rechecker.start([WORD])
    await rechecker.idle()
    const later = await quiz(`${OTHER} night`)
    rechecker.start([OTHER])
    await rechecker.idle()
    expect((await stateOf(later.id)).review).toBe('PENDING_REVIEW')
  })

  it('returns at once, before the scan has ended', async () => {
    const rechecker = createRechecker(LOG(), 2)
    const made = await quiz(`${WORD} night`)
    expect(rechecker.start([WORD])).toBeUndefined()
    expect((await stateOf(made.id)).review).toBe('APPROVED')
    await rechecker.idle()
  })

  it('logs a failure and goes on with the next words, without crashing', async () => {
    const log = LOG()
    const down = { quiz: { findMany: async () => Promise.reject(new Error('db down')) } } as never
    const rechecker = createRechecker(log, 2, down)
    rechecker.start([WORD])
    await rechecker.idle()
    expect(log.error).toHaveBeenCalledWith({ err: expect.objectContaining({ message: 'db down' }) }, 'Could not check the saved quizzes for a new forbidden word')
  })

  it('has nothing to wait for when no scan runs', async () => {
    await expect(createRechecker(LOG(), 2).idle()).resolves.toBeUndefined()
  })

  describe('from the admin API (C-017)', () => {
    async function admin(app: ReturnType<typeof buildApp>['app']) {
      const user = await getDb().user.create({ data: { name: 'boss', role: 'ADMIN' as Role, email: `boss${DOMAIN}`, passwordHash: 'x', emailVerifiedAt: new Date(), createdAt: new Date('2020-01-01T00:00:00Z') } })
      return app.jwt.sign({ userId: user.id, role: 'ADMIN' })
    }

    it('answers 201 for a new word, and then holds the older quizzes that contain it', async () => {
      const app = buildApp().app
      await app.ready()
      const session = await admin(app)
      const old = await quiz(`Old ${WORD} quiz`)
      const res = await app.inject({ method: 'POST', url: '/api/admin/words', payload: { word: WORD }, cookies: { pp_session: session } })
      expect(res.statusCode).toBe(201)
      await vi.waitFor(async () => expect((await stateOf(old.id)).review).toBe('PENDING_REVIEW'))
      const queue = await app.inject({ method: 'GET', url: '/api/admin/review', cookies: { pp_session: session } })
      expect(queue.json().quizzes.some((q: { id: string }) => q.id === old.id)).toBe(true)
      await app.close()
    })

    it('does not scan when the word was refused as a duplicate', async () => {
      const app = buildApp().app
      await app.ready()
      const session = await admin(app)
      await getDb().forbiddenWord.create({ data: { word: WORD } })
      const old = await quiz(`Old ${WORD} quiz`)
      const res = await app.inject({ method: 'POST', url: '/api/admin/words', payload: { word: WORD }, cookies: { pp_session: session } })
      expect(res.statusCode).toBe(409)
      await app.close()
      expect((await stateOf(old.id)).review).toBe('APPROVED')
    })

    it('waits for a running scan before the server closes', async () => {
      const app = buildApp().app
      await app.ready()
      const session = await admin(app)
      const old = await quiz(`Old ${WORD} quiz`)
      await app.inject({ method: 'POST', url: '/api/admin/words', payload: { word: WORD }, cookies: { pp_session: session } })
      await app.close()
      expect((await stateOf(old.id)).review).toBe('PENDING_REVIEW')
    })
  })
})
