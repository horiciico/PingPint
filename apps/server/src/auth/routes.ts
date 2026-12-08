import type { PublicUser } from '@pingpint/shared'
import bcrypt from 'bcryptjs'
import type { FastifyInstance, FastifyReply } from 'fastify'
import type { z } from 'zod'
import { getDb } from '../db.js'
import { requireAuth, toPublicUser } from './guards.js'
import { loginSchema, registerSchema } from './schemas.js'
import { COOKIE_NAME, cookieOptions, SESSION_SECONDS } from './session.js'

const ROUNDS = 10
// Compared against when there is no such account, so both cases take about as long.
const NO_ACCOUNT_HASH = bcrypt.hashSync('no such account', ROUNDS)

function parse<T extends z.ZodType>(schema: T, body: unknown, reply: FastifyReply): z.infer<T> | undefined {
  const result = schema.safeParse(body ?? {})
  if (result.success) return result.data
  const errors: Record<string, string> = {}
  for (const issue of result.error.issues) errors[String(issue.path[0] ?? 'body')] ??= issue.message
  reply.code(400).send({ message: 'Please check the highlighted fields.', errors })
}

export async function authRoutes(app: FastifyInstance) {
  async function signIn(reply: FastifyReply, user: PublicUser) {
    const token = app.jwt.sign({ userId: user.id, role: user.role }, { expiresIn: SESSION_SECONDS })
    reply.setCookie(COOKIE_NAME, token, { ...cookieOptions(), maxAge: SESSION_SECONDS })
    return { user: toPublicUser(user) }
  }

  app.post('/register', async (request, reply) => {
    const input = parse(registerSchema, request.body, reply)
    if (!input) return reply
    const { password, ...data } = input
    try {
      const user = await getDb().user.create({
        data: { ...data, passwordHash: await bcrypt.hash(password, ROUNDS) },
      })
      reply.code(201)
      return signIn(reply, user)
    } catch (error) {
      if ((error as { code?: string }).code !== 'P2002') throw error
      return reply.code(409).send({
        message: 'An account with this email already exists. Try logging in.',
        errors: { email: 'This email is already used.' },
      })
    }
  })

  app.post(
    '/login',
    {
      config: {
        rateLimit: {
          max: 10,
          timeWindow: '1 minute',
          errorResponseBuilder: (_request, context) => ({
            statusCode: context.statusCode,
            message: `Too many login attempts. For your account's security, logging in is paused. Try again in ${Math.ceil(context.ttl / 1000)} seconds.`,
          }),
        },
      },
    },
    async (request, reply) => {
      const input = parse(loginSchema, request.body, reply)
      if (!input) return reply
      const user = await getDb().user.findUnique({ where: { email: input.email } })
      const matches = await bcrypt.compare(input.password, user?.passwordHash ?? NO_ACCOUNT_HASH)
      if (!user?.isActive || !matches) {
        return reply.code(401).send({ message: 'Wrong email or password.' })
      }
      return signIn(reply, user)
    },
  )

  app.post('/logout', async (_request, reply) => {
    reply.clearCookie(COOKIE_NAME, cookieOptions())
    return reply.code(204).send()
  })

  app.get('/me', { preHandler: requireAuth }, async (request) => ({ user: request.user }))
}
