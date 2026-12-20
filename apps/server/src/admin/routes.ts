import { ADMIN_PAGE_SIZE, type AdminUser, type AdminUsersPage } from '@pingpint/shared'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { problem } from '../auth/errors.js'
import { requireAdmin, requireAuth } from '../auth/guards.js'
import { getDb } from '../db.js'
import { parse } from '../parse.js'
import { roleSchema, usersQuerySchema } from './schemas.js'

export interface AdminOptions {
  /** The admin from the environment, lowercase (D-031): its role cannot be changed. */
  adminEmail: string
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
  _count: { select: { quizzes: true } },
} as const

export async function adminRoutes(app: FastifyInstance, { adminEmail }: AdminOptions) {
  app.addHook('onRequest', requireAuth)
  app.addHook('onRequest', requireAdmin)

  const toRow = ({ emailVerifiedAt, createdAt, _count, ...user }: NonNullable<Awaited<ReturnType<typeof readRow>>>): AdminUser => ({
    ...user,
    createdAt: createdAt.toISOString(),
    emailConfirmed: emailVerifiedAt !== null,
    quizCount: _count.quizzes,
    isEnvAdmin: user.email === adminEmail,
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

  app.put('/users/:id/role', async (request, reply) => {
    const id = z.guid().safeParse((request.params as { id: string }).id)
    const target = id.success ? await readRow(id.data) : null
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
}
