import type { PublicUser, Role } from '@pingpint/shared'
import type { FastifyReply, FastifyRequest } from 'fastify'
import { getDb } from '../db.js'
import { activeBan, type BanFields } from './ban.js'
import { problem } from './errors.js'

declare module '@fastify/jwt' {
  interface FastifyJWT {
    /** `pwd`: when the password last changed (ms), so a reset ends older sessions (D-028). */
    payload: { userId: string; role: Role; pwd?: number; exp?: number }
    user: PublicUser
  }
}

/** Goes into the session token; a password reset changes it, which ends older sessions. */
export const passwordStamp = (user: { passwordChangedAt: Date | null }) => user.passwordChangedAt?.getTime() ?? 0

export const toPublicUser = ({ id, email, name, role, ...ban }: Omit<PublicUser, 'ban'> & BanFields): PublicUser => {
  const active = activeBan(ban)
  return { id, email, name, role, ...(active && { ban: active }) }
}

/** Accepts a valid session cookie of an active account and sets request.user. */
export async function requireAuth(request: FastifyRequest, reply: FastifyReply) {
  let claims: { userId: string; pwd?: number }
  try {
    claims = await request.jwtVerify<{ userId: string; pwd?: number }>({ onlyCookie: true })
  } catch {
    return reply.code(401).send(problem('not_logged_in'))
  }
  // Read the account on every request: disabling it, changing its role or its password works at once.
  const user = await getDb().user.findUnique({ where: { id: claims.userId } })
  if (!user?.isActive || (claims.pwd ?? 0) !== passwordStamp(user)) {
    return reply.code(401).send(problem('not_logged_in'))
  }
  request.user = toPublicUser(user)
}

/** Use after requireAuth. */
export async function requireAdmin(request: FastifyRequest, reply: FastifyReply) {
  if (request.user.role !== 'ADMIN') return reply.code(403).send(problem('forbidden'))
}

/** Use after requireAuth. A banned user can log in, see why and log out, and nothing else (D-036). */
export async function requireNotBanned(request: FastifyRequest, reply: FastifyReply) {
  if (request.user.ban) return reply.code(403).send(problem('banned'))
}
