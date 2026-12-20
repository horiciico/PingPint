import { ADMIN_PAGE_SIZE, type AdminUsersPage } from '@pingpint/shared'
import type { FastifyInstance } from 'fastify'
import { requireAdmin, requireAuth } from '../auth/guards.js'
import { getDb } from '../db.js'
import { parse } from '../parse.js'
import { usersQuerySchema } from './schemas.js'

export async function adminRoutes(app: FastifyInstance) {
  app.addHook('onRequest', requireAuth)
  app.addHook('onRequest', requireAdmin)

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
      // Named one by one, so the password hash can never be sent.
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
        emailVerifiedAt: true,
        isActive: true,
        _count: { select: { quizzes: true } },
      },
    })
    const users = rows.map(({ emailVerifiedAt, createdAt, _count, ...user }) => ({
      ...user,
      createdAt: createdAt.toISOString(),
      emailConfirmed: emailVerifiedAt !== null,
      quizCount: _count.quizzes,
    }))
    return { users, page, pages, total }
  })
}
