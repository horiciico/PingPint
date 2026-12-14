import type { Language, PublicUser } from '@pingpint/shared'
import bcrypt from 'bcryptjs'
import type { FastifyInstance, FastifyReply } from 'fastify'
import type { z } from 'zod'
import { getDb } from '../db.js'
import { fieldProblems, problem, type FixedCode } from './errors.js'
import { passwordStamp, requireAuth, toPublicUser } from './guards.js'
import { bodyEmail, limit, perAddress } from './limits.js'
import { passwordChangedMail, resetMail, verificationMail, type Mail, type Mailer } from './mail.js'
import { loginSchema, registerSchema, resendSchema, resetSchema, verifySchema } from './schemas.js'
import { COOKIE_NAME, cookieOptions, SESSION_SECONDS } from './session.js'
import { findEmailToken, hasUsableToken, newEmailToken, useEmailToken } from './tokens.js'

const ROUNDS = 10
// Compared against when there is no such account, so both cases take about as long.
const NO_ACCOUNT_HASH = bcrypt.hashSync('no such account', ROUNDS)

function parse<T extends z.ZodType>(schema: T, body: unknown, reply: FastifyReply): z.infer<T> | undefined {
  const result = schema.safeParse(body ?? {})
  if (result.success) return result.data
  const fields: Record<string, FixedCode> = {}
  for (const issue of result.error.issues) {
    // Every message on a field in schemas.ts is a code; a body that is not an object has no field.
    const code = issue.path.length ? (issue.message as FixedCode) : 'invalid_fields'
    fields[String(issue.path[0] ?? 'body')] ??= code
  }
  reply.code(400).send(fieldProblems('invalid_fields', fields))
}

export interface AuthOptions {
  mailer: Mailer
  /** The site's own address, for the links in emails. */
  appUrl: string
}

export async function authRoutes(app: FastifyInstance, { mailer, appUrl }: AuthOptions) {
  /** Sends without waiting. A failed send is logged; the user can ask again. */
  function send(mail: Mail) {
    mailer(mail).catch((error: unknown) => {
      app.log.error({ err: error }, `Could not send the email "${mail.subject}"`)
    })
  }

  /** Emails a new confirmation link (D-027). */
  async function sendLink(user: { id: string; email: string; name: string }, language: Language) {
    const link = `${appUrl}/verify?token=${await newEmailToken(user.id, 'VERIFY_EMAIL')}`
    send(verificationMail(user.email, user.name, link, language))
  }

  const linkGone = (reply: FastifyReply) => reply.code(400).send(problem('link_gone'))

  /** Prepares and sends the link without waiting, so the answer time reveals nothing (D-027). */
  function sendLinkLater(user: { id: string; email: string; name: string }, language: Language) {
    sendLink(user, language).catch((error: unknown) => app.log.error({ err: error }, 'Could not prepare the confirmation email'))
  }

  async function signIn(reply: FastifyReply, user: PublicUser & { passwordChangedAt: Date | null }) {
    const token = app.jwt.sign(
      { userId: user.id, role: user.role, pwd: passwordStamp(user) },
      { expiresIn: SESSION_SECONDS },
    )
    reply.setCookie(COOKIE_NAME, token, { ...cookieOptions(), maxAge: SESSION_SECONDS })
    return { user: toPublicUser(user) }
  }

  app.post(
    '/register',
    {
      preHandler: [
        perAddress(app, 'register'),
        limit(app, {
          name: 'register:email',
          code: 'register_wait',
          max: 1,
          timeWindow: '30 seconds',
          key: bodyEmail,
          message: (seconds) => `Please wait ${seconds} seconds before registering this email again.`,
        }),
      ],
    },
    async (request, reply) => {
    const input = parse(registerSchema, request.body, reply)
    if (!input) return reply
    const { password, language, ...data } = input
    const taken = () =>
      reply.code(409).send(fieldProblems('email_taken', { email: 'email_used' }))
    // An account exists only once its email is confirmed. A pending sign-up is left alone while its
    // link works, so nobody can put their password on someone else's address; after that it is replaced (D-027).
    const pending = await getDb().user.findUnique({ where: { email: data.email } })
    if (pending && (pending.emailVerifiedAt || !pending.isActive)) return taken()
    if (pending && (await hasUsableToken(pending.id))) return reply.code(201).send({ email: pending.email })
    const passwordHash = await bcrypt.hash(password, ROUNDS)
    try {
      const user = pending
        ? await getDb().user.update({ where: { id: pending.id }, data: { name: data.name, passwordHash } })
        : await getDb().user.create({ data: { ...data, passwordHash } })
      await sendLink(user, language)
      return reply.code(201).send({ email: user.email })
    } catch (error) {
      if ((error as { code?: string }).code !== 'P2002') throw error
      return taken() // registered twice at the same moment
    }
  },
  )

  app.post(
    '/login',
    {
      config: {
        rateLimit: {
          max: 10,
          timeWindow: '1 minute',
          errorResponseBuilder: (_request, context) => ({
            statusCode: context.statusCode,
            code: 'login_limited',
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
        return reply.code(401).send(problem('wrong_credentials'))
      }
      if (!user.emailVerifiedAt) {
        return reply.code(403).send({ ...problem('unverified'), reason: 'unverified' })
      }
      return signIn(reply, user)
    },
  )

  app.post('/verify', async (request, reply) => {
    const input = parse(verifySchema, request.body, reply)
    if (!input) return reply
    const confirmed = await useEmailToken(input.token, 'VERIFY_EMAIL', (tx, userId, now) =>
      tx.user.update({ where: { id: userId }, data: { emailVerifiedAt: now } }),
    )
    return confirmed ? {} : linkGone(reply)
  })

  app.post(
    '/resend-verification',
    {
      preHandler: [
        perAddress(app, 'resend'),
        limit(app, {
          name: 'resend:email',
          code: 'resend_wait',
          max: 1,
          timeWindow: '30 seconds',
          key: bodyEmail,
          message: (seconds) => `Please wait ${seconds} seconds before sending another email.`,
        }),
      ],
    },
    async (request, reply) => {
      const input = parse(resendSchema, request.body, reply)
      if (!input) return reply
      const user = await getDb().user.findUnique({ where: { email: input.email } })
      // The same answer whether or not there is such an account.
      if (user?.isActive && !user.emailVerifiedAt) sendLinkLater(user, input.language)
      return reply.code(204).send()
    },
  )

  app.post(
    '/forgot-password',
    {
      preHandler: [
        perAddress(app, 'forgot'),
        // One reset email per address each minute (D-028).
        limit(app, {
          name: 'forgot:email',
          code: 'forgot_wait',
          max: 1,
          timeWindow: '1 minute',
          key: bodyEmail,
          message: (seconds) => `Please wait ${seconds} seconds before asking for another link.`,
        }),
      ],
    },
    async (request, reply) => {
      const input = parse(resendSchema, request.body, reply)
      if (!input) return reply
      const user = await getDb().user.findUnique({ where: { email: input.email } })
      // Pending sign-ups are not accounts (D-027); the user chose to say so plainly (D-028).
      if (!user?.isActive || !user.emailVerifiedAt) {
        return reply.code(404).send(fieldProblems('no_account', { email: 'email_no_account' }))
      }
      const link = `${appUrl}/reset-password?token=${await newEmailToken(user.id, 'RESET_PASSWORD')}`
      send(resetMail(user.email, user.name, link, input.language))
      return reply.code(204).send()
    },
  )

  // Opening the link only checks it; it is used up when the new password is saved (D-028).
  app.post('/reset-password/check', async (request, reply) => {
    const input = parse(verifySchema, request.body, reply)
    if (!input) return reply
    return (await findEmailToken(input.token, 'RESET_PASSWORD'))?.isActive ? {} : linkGone(reply)
  })

  app.post('/reset-password', async (request, reply) => {
    const input = parse(resetSchema, request.body, reply)
    if (!input) return reply
    const user = await findEmailToken(input.token, 'RESET_PASSWORD')
    // Only an active account can reset (D-028), even with a link sent before it was disabled.
    if (!user?.isActive) return linkGone(reply)
    if (await bcrypt.compare(input.password, user.passwordHash)) {
      return reply.code(400).send(fieldProblems('invalid_fields', { password: 'password_same' }))
    }
    const passwordHash = await bcrypt.hash(input.password, ROUNDS)
    const changed = await useEmailToken(input.token, 'RESET_PASSWORD', (tx, userId, now) =>
      tx.user.update({ where: { id: userId }, data: { passwordHash, passwordChangedAt: now } }),
    )
    if (!changed) return linkGone(reply) // used by another save at the same moment
    send(passwordChangedMail(user.email, user.name, `${appUrl}/forgot-password`, input.language))
    return {}
  })

  app.post('/logout', async (_request, reply) => {
    reply.clearCookie(COOKIE_NAME, cookieOptions())
    return reply.code(204).send()
  })

  app.get('/me', { preHandler: requireAuth }, async (request) => ({ user: request.user }))
}
