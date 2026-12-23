import { ADMIN_PAGE_SIZE, findForbidden, quizTexts, type AdminQuizView, type AdminQuizzesPage, type AdminStats, type AdminUser, type AdminUsersPage, type ReviewQueuePage } from '@pingpint/shared'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { problem } from '../auth/errors.js'
import { activeBan } from '../auth/ban.js'
import { requireAdmin, requireAuth, requireNotBanned } from '../auth/guards.js'
import { accountDeletedMail, quizDeletedMail, type Mailer } from '../auth/mail.js'
import { getDb } from '../db.js'
import { parse } from '../parse.js'
import { createRechecker } from '../quizzes/recheck.js'
import { FULL, INFO } from '../quizzes/select.js'
import { banSchema, decisionSchema, reasonSchema, roleSchema, usersQuerySchema, wordSchema } from './schemas.js'

export interface AdminOptions {
  /** The admin from the environment, lowercase (D-031): its role cannot be changed. */
  adminEmail: string
  /** Tells an owner that a quiz of theirs was deleted. */
  mailer: Mailer
  /** The site's own address, for the logo in emails. */
  appUrl: string
}

// Named one by one, so the password hash can never be sent.
const ROW = {
  id: true,
  name: true,
  email: true,
  role: true,
  createdAt: true,
  emailVerifiedAt: true,
  isActive: true,
  bannedAt: true,
  bannedUntil: true,
  banReason: true,
  _count: { select: { quizzes: true } },
} as const

export async function adminRoutes(app: FastifyInstance, { adminEmail, mailer, appUrl }: AdminOptions) {
  app.addHook('onRequest', requireAuth)
  app.addHook('onRequest', requireNotBanned)
  app.addHook('onRequest', requireAdmin)

  // A word that is added is looked for in the quizzes already saved, after the answer (D-040).
  const recheck = createRechecker(app.log)
  app.addHook('onClose', () => recheck.idle())

  const toRow = ({ emailVerifiedAt, createdAt, _count, bannedAt, bannedUntil, banReason, ...user }: NonNullable<Awaited<ReturnType<typeof readRow>>>): AdminUser => ({
    ...user,
    createdAt: createdAt.toISOString(),
    emailConfirmed: emailVerifiedAt !== null,
    quizCount: _count.quizzes,
    isEnvAdmin: user.email === adminEmail,
    ban: activeBan({ bannedAt, bannedUntil, banReason }) ?? null,
  })
  const readRow = (id: string) => getDb().user.findUnique({ where: { id }, select: ROW })

  app.get('/users', async (request, reply): Promise<AdminUsersPage | typeof reply> => {
    const input = parse(usersQuerySchema, request.query, reply)
    if (!input) return reply
    const db = getDb()
    const total = await db.user.count() // never 0: the asking admin is one
    const pages = Math.ceil(total / ADMIN_PAGE_SIZE)
    // A page past the end (users were deleted meanwhile) gives the last one.
    const page = Math.min(input.page ?? 1, pages)
    const rows = await db.user.findMany({
      // The id keeps the order the same when two accounts share a second.
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      skip: (page - 1) * ADMIN_PAGE_SIZE,
      take: ADMIN_PAGE_SIZE,
      select: ROW,
    })
    return { users: rows.map(toRow), page, pages, total }
  })

  // The dashboard (D-041): quizzes waiting, and the accounts created in each of the last 7 periods of 24 hours.
  app.get('/stats', async (): Promise<AdminStats> => {
    const db = getDb()
    const until = Date.now()
    const day = 24 * 60 * 60 * 1000
    const [pendingReviews, created] = await Promise.all([
      db.quiz.count({ where: { review: 'PENDING_REVIEW' } }),
      db.user.findMany({ where: { createdAt: { gt: new Date(until - 7 * day), lte: new Date(until) } }, select: { createdAt: true } }),
    ])
    const perDay = Array.from({ length: 7 }, () => 0)
    // Period 6 is the last 24 hours, period 0 the oldest.
    for (const { createdAt } of created) perDay[6 - Math.floor((until - createdAt.getTime()) / day)]++
    return { pendingReviews, newUsers: { total: created.length, perDay, until: new Date(until).toISOString() } }
  })

  /** The forbidden words, for finding them in a quiz (D-037). */
  const listedWords = async () => new Set((await getDb().forbiddenWord.findMany({ select: { word: true } })).map(({ word }) => word))

  /** An id from the address, or nothing when it is not one: unknown and malformed are answered alike. */
  const idOf = (request: { params: unknown }) => {
    const id = z.guid().safeParse((request.params as { id: string }).id)
    return id.success ? id.data : undefined
  }

  // Read-only, by design (D-034): an admin reads any quiz, and only the creator changes it.
  app.get('/users/:id/quizzes', async (request, reply): Promise<AdminQuizzesPage | typeof reply> => {
    const id = idOf(request)
    const user = id ? await getDb().user.findUnique({ where: { id }, select: { id: true, name: true, email: true } }) : null
    if (!user) return reply.code(404).send(problem('user_not_found'))
    const input = parse(usersQuerySchema, request.query, reply)
    if (!input) return reply
    const db = getDb()
    const total = await db.quiz.count({ where: { ownerId: user.id } })
    const pages = Math.max(1, Math.ceil(total / ADMIN_PAGE_SIZE))
    const page = Math.min(input.page ?? 1, pages)
    const quizzes = await db.quiz.findMany({
      where: { ownerId: user.id },
      orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }],
      skip: (page - 1) * ADMIN_PAGE_SIZE,
      take: ADMIN_PAGE_SIZE,
      select: { ...INFO, _count: { select: { questions: true } } },
    })
    return { user, quizzes: quizzes.map(({ createdAt, updatedAt, ...quiz }) => ({ ...quiz, createdAt: createdAt.toISOString(), updatedAt: updatedAt.toISOString() })), page, pages, total }
  })

  app.get('/quizzes/:id', async (request, reply): Promise<AdminQuizView | typeof reply> => {
    const id = idOf(request)
    const found = id ? await getDb().quiz.findUnique({ where: { id }, select: { ...FULL, owner: { select: { id: true, name: true } } } }) : null
    if (!found) return reply.code(404).send(problem('quiz_not_found'))
    const { owner, createdAt, updatedAt, ...quiz } = found
    const words = findForbidden(quizTexts(quiz), await listedWords())
    return { quiz: { ...quiz, createdAt: createdAt.toISOString(), updatedAt: updatedAt.toISOString() }, owner, words }
  })

  // The quizzes that wait for a decision (D-039), the oldest first. The words are found now, not stored.
  app.get('/review', async (request, reply): Promise<ReviewQueuePage | typeof reply> => {
    const input = parse(usersQuerySchema, request.query, reply)
    if (!input) return reply
    const db = getDb()
    const where = { review: 'PENDING_REVIEW' } as const
    const total = await db.quiz.count({ where })
    const pages = Math.max(1, Math.ceil(total / ADMIN_PAGE_SIZE))
    const page = Math.min(input.page ?? 1, pages)
    const [rows, words] = await Promise.all([
      db.quiz.findMany({
        where,
        orderBy: [{ updatedAt: 'asc' }, { id: 'asc' }],
        skip: (page - 1) * ADMIN_PAGE_SIZE,
        take: ADMIN_PAGE_SIZE,
        select: {
          id: true,
          title: true,
          description: true,
          updatedAt: true,
          owner: { select: { id: true, name: true } },
          questions: { select: { text: true, options: { select: { text: true } } } },
        },
      }),
      listedWords(),
    ])
    const quizzes = rows.map(({ questions, updatedAt, ...quiz }) => ({
      ...quiz,
      updatedAt: updatedAt.toISOString(),
      questionCount: questions.length,
      words: findForbidden(quizTexts({ ...quiz, questions }), words),
    }))
    return { quizzes, page, pages, total }
  })

  // Approve or reject a flagged quiz (D-039). Only one that waits: two admins at once cannot both decide.
  app.put('/quizzes/:id/review', async (request, reply) => {
    const id = idOf(request)
    const db = getDb()
    if (!id || !(await db.quiz.findUnique({ where: { id }, select: { id: true } }))) return reply.code(404).send(problem('quiz_not_found'))
    const input = parse(decisionSchema, request.body, reply)
    if (!input) return reply
    const { count } = await db.quiz.updateMany({
      where: { id, review: 'PENDING_REVIEW' },
      data: input.decision === 'APPROVED' ? { review: 'APPROVED', reviewReason: null } : { review: 'REJECTED', reviewReason: input.reason },
    })
    if (count === 0) return reply.code(409).send(problem('quiz_not_pending'))
    const { createdAt, updatedAt, ...quiz } = await db.quiz.findUniqueOrThrow({ where: { id }, select: FULL })
    return { quiz: { ...quiz, createdAt: createdAt.toISOString(), updatedAt: updatedAt.toISOString() } }
  })

  // The only change an admin makes to a quiz besides deciding on it: deleting it for good, with a reason (D-034).
  app.delete('/quizzes/:id', async (request, reply) => {
    const id = idOf(request)
    const db = getDb()
    const found = id ? await db.quiz.findUnique({ where: { id }, select: { title: true, owner: { select: { name: true, email: true } } } }) : null
    if (!found) return reply.code(404).send(problem('quiz_not_found'))
    const input = parse(reasonSchema, request.body, reply)
    if (!input) return reply
    // Questions and answers go with it. Two admins at once: the second one finds nothing.
    const { count } = await db.quiz.deleteMany({ where: { id } })
    if (count === 0) return reply.code(404).send(problem('quiz_not_found'))
    // Not waited for: a failed send is logged, and the quiz stays deleted.
    mailer(quizDeletedMail(found.owner.email, found.owner.name, found.title, input.reason, appUrl)).catch((error: unknown) => {
      app.log.error({ err: error }, 'Could not send the email about a deleted quiz')
    })
    return reply.code(204).send()
  })

  // One action that erases an account and all it holds: its quizzes and email tokens go with it (D-034).
  app.delete('/users/:id', async (request, reply) => {
    const id = idOf(request)
    const db = getDb()
    const target = id ? await db.user.findUnique({ where: { id }, select: { id: true, name: true, email: true } }) : null
    if (!target) return reply.code(404).send(problem('user_not_found'))
    const input = parse(reasonSchema, request.body, reply)
    if (!input) return reply
    // The server decides; the page only hides what is not allowed (D-031).
    if (target.id === request.user.id) return reply.code(409).send(problem('cannot_delete_self'))
    if (target.email === adminEmail) return reply.code(409).send(problem('cannot_delete_env_admin'))
    // Everything of the account goes with the row. Two admins at once: the second one finds nothing.
    const { count } = await db.user.deleteMany({ where: { id: target.id } })
    if (count === 0) return reply.code(404).send(problem('user_not_found'))
    // The address is only held here, to send this one email; not waited for, and a failed send is logged.
    mailer(accountDeletedMail(target.email, target.name, input.reason, appUrl)).catch((error: unknown) => {
      app.log.error({ err: error }, 'Could not send the email about a deleted account')
    })
    return reply.code(204).send()
  })

  // A ban: the user can log in and see why, and nothing else (D-036). Banning again replaces it.
  app.put('/users/:id/ban', async (request, reply) => {
    const id = idOf(request)
    const target = id ? await readRow(id) : null
    if (!target) return reply.code(404).send(problem('user_not_found'))
    const input = parse(banSchema, request.body, reply)
    if (!input) return reply
    if (target.id === request.user.id) return reply.code(409).send(problem('cannot_ban_self'))
    if (target.email === adminEmail) return reply.code(409).send(problem('cannot_ban_env_admin'))
    const now = new Date()
    const bannedUntil = input.days ? new Date(now.getTime() + input.days * 24 * 60 * 60 * 1000) : null
    const user = await getDb().user.update({
      where: { id: target.id },
      data: { bannedAt: now, bannedUntil, banReason: input.reason },
      select: ROW,
    })
    return { user: toRow(user) }
  })

  // Lifting a ban that is not there changes nothing.
  app.delete('/users/:id/ban', async (request, reply) => {
    const id = idOf(request)
    const target = id ? await readRow(id) : null
    if (!target) return reply.code(404).send(problem('user_not_found'))
    const user = await getDb().user.update({
      where: { id: target.id },
      data: { bannedAt: null, bannedUntil: null, banReason: null },
      select: ROW,
    })
    return { user: toRow(user) }
  })

  app.put('/users/:id/role', async (request, reply) => {
    const id = idOf(request)
    const target = id ? await readRow(id) : null
    if (!target) return reply.code(404).send(problem('user_not_found'))
    const input = parse(roleSchema, request.body, reply)
    if (!input) return reply
    // The server decides; the page only hides what is not allowed (D-031).
    if (target.id === request.user.id) return reply.code(409).send(problem('cannot_change_own_role'))
    if (target.email === adminEmail) return reply.code(409).send(problem('cannot_change_env_admin'))
    if (input.role === 'ADMIN' && !target.emailVerifiedAt) return reply.code(409).send(problem('user_not_confirmed'))
    const user = await getDb().user.update({ where: { id: target.id }, data: { role: input.role }, select: ROW })
    return { user: toRow(user) }
  })

  // The forbidden words (D-037), one list for Romanian and English.
  app.get('/words', async () => ({
    words: await getDb().forbiddenWord.findMany({ select: { id: true, word: true }, orderBy: { word: 'asc' } }),
  }))

  app.post('/words', async (request, reply) => {
    const input = parse(wordSchema, request.body, reply)
    if (!input) return reply
    const db = getDb()
    // One statement that skips a word that is there, so two admins adding it together cannot both succeed.
    const { count } = await db.forbiddenWord.createMany({ data: { word: input.word }, skipDuplicates: true })
    if (count === 0) return reply.code(409).send(problem('word_exists'))
    const word = await db.forbiddenWord.findUniqueOrThrow({ where: { word: input.word }, select: { id: true, word: true } })
    recheck.start([input.word])
    return reply.code(201).send({ word })
  })

  app.delete('/words/:id', async (request, reply) => {
    const id = idOf(request)
    const { count } = id ? await getDb().forbiddenWord.deleteMany({ where: { id } }) : { count: 0 }
    if (count === 0) return reply.code(404).send(problem('word_not_found'))
    return reply.code(204).send()
  })
}
