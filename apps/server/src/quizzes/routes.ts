import { randomUUID } from 'node:crypto'
import { findForbidden, quizTexts, type QuizText } from '@pingpint/shared'
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { z } from 'zod'
import { problem } from '../auth/errors.js'
import { requireAuth, requireNotBanned } from '../auth/guards.js'
import { getDb } from '../db.js'
import { parse } from '../parse.js'
import { newQuizSchema, quizSchema } from './schemas.js'
import { FULL, INFO } from './select.js'

/** Someone else's quiz is answered like a missing one, so ids reveal nothing. */
const notFound = (reply: FastifyReply) => reply.code(404).send(problem('quiz_not_found'))

/** Which quiz, and whose: every query is limited to the signed-in user's own. */
function owned(request: FastifyRequest) {
  const id = z.guid().safeParse((request.params as { id: string }).id)
  return id.success ? { id: id.data, ownerId: request.user.id } : undefined
}

/**
 * The review state a quiz gets on save (D-038): the whole quiz is checked against the forbidden words,
 * once, inside the save. Any match holds it for review, also after an earlier approval.
 */
async function reviewOf(quiz: QuizText) {
  const words = new Set((await getDb().forbiddenWord.findMany({ select: { word: true } })).map(({ word }) => word))
  const flaggedWords = findForbidden(quizTexts(quiz), words)
  return { flaggedWords, review: flaggedWords.length ? ('PENDING_REVIEW' as const) : ('APPROVED' as const) }
}

export async function quizRoutes(app: FastifyInstance) {
  app.addHook('onRequest', requireAuth)
  app.addHook('onRequest', requireNotBanned)

  app.get('/', async (request) => ({
    quizzes: await getDb().quiz.findMany({
      where: { ownerId: request.user.id },
      orderBy: { updatedAt: 'desc' },
      select: { ...INFO, _count: { select: { questions: true } } },
    }),
  }))

  app.post('/', async (request, reply) => {
    const input = parse(newQuizSchema, request.body, reply)
    if (!input) return reply
    const { flaggedWords, review } = await reviewOf({ title: input.title, description: input.description, questions: [] })
    const quiz = await getDb().quiz.create({ data: { ...input, review, ownerId: request.user.id }, select: FULL })
    return reply.code(201).send({ quiz, flaggedWords })
  })

  app.get('/:id', async (request, reply) => {
    const where = owned(request)
    const quiz = where && (await getDb().quiz.findFirst({ where, select: FULL }))
    return quiz ? { quiz } : notFound(reply)
  })

  app.put('/:id', async (request, reply) => {
    const where = owned(request)
    if (!where) return notFound(reply)
    const input = parse(quizSchema, request.body, reply)
    if (!input) return reply
    const { questions, ...info } = input
    const { flaggedWords, review } = await reviewOf(input)
    const rows = questions.map(({ options, ...question }, position) => ({
      question: { ...question, id: randomUUID(), quizId: where.id, position },
      options,
    }))
    const quiz = await getDb().$transaction(async (tx) => {
      // First, so two saves of one quiz wait for each other instead of mixing their questions.
      // A quiz an admin rejected stays blocked whatever the text, also after the host asked again (it keeps its reason): only an admin's approval lifts it (D-039).
      const free = { OR: [{ review: 'APPROVED' as const }, { review: 'PENDING_REVIEW' as const, reviewReason: null }] }
      const changed = await tx.quiz.updateMany({ where: { ...where, ...free }, data: { ...info, review } })
      const { count } = changed.count ? changed : await tx.quiz.updateMany({ where, data: info })
      if (!count) return null
      await tx.question.deleteMany({ where: { quizId: where.id } })
      await tx.question.createMany({ data: rows.map((row) => row.question) })
      await tx.answerOption.createMany({
        data: rows.flatMap((row) =>
          row.options.map((option, position) => ({ ...option, questionId: row.question.id, position })),
        ),
      })
      return tx.quiz.findUniqueOrThrow({ where: { id: where.id }, select: FULL })
    })
    return quiz ? { quiz, flaggedWords } : notFound(reply)
  })

  // The host asks again after a rejection, with no change needed (D-039). Only a rejected quiz can ask.
  app.post('/:id/review-request', async (request, reply) => {
    const where = owned(request)
    if (!where) return notFound(reply)
    const db = getDb()
    const { count } = await db.quiz.updateMany({ where: { ...where, review: 'REJECTED' }, data: { review: 'PENDING_REVIEW' } })
    const quiz = await db.quiz.findFirst({ where, select: FULL })
    if (!quiz) return notFound(reply)
    if (!count) return reply.code(409).send(problem('quiz_not_rejected'))
    const { flaggedWords } = await reviewOf(quiz)
    return { quiz, flaggedWords }
  })

  app.delete('/:id', async (request, reply) => {
    const where = owned(request)
    const count = where ? (await getDb().quiz.deleteMany({ where })).count : 0
    return count ? reply.code(204).send() : notFound(reply)
  })
}
