import type { PublicUser, Role } from '@pingpint/shared'
import type { FastifyReply, FastifyRequest } from 'fastify'
import { getDb } from '../db.js'

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: { userId: string; role: Role; exp?: number }
    user: PublicUser
  }
}

export const toPublicUser = ({ id, email, name, role }: PublicUser): PublicUser => ({ id, email, name, role })

/** Accepts a valid session cookie of an active account and sets request.user. */
export async function requireAuth(request: FastifyRequest, reply: FastifyReply) {
  let userId: string
  try {
    ;({ userId } = await request.jwtVerify<{ userId: string }>({ onlyCookie: true }))
  } catch {
    return reply.code(401).send({ message: 'Please log in.' })
  }
  // Read the account on every request: disabling it or changing its role works at once.
  const user = await getDb().user.findUnique({ where: { id: userId } })
  if (!user?.isActive) return reply.code(401).send({ message: 'Please log in.' })
  request.user = toPublicUser(user)
}

/** Use after requireAuth. */
export async function requireAdmin(request: FastifyRequest, reply: FastifyReply) {
  if (request.user.role !== 'ADMIN') return reply.code(403).send({ message: 'You are not allowed to do this.' })
}
