import cookie from '@fastify/cookie'
import jwt from '@fastify/jwt'
import rateLimit from '@fastify/rate-limit'
import Fastify from 'fastify'
import { Server } from 'socket.io'
import { adminRoutes } from './admin/routes.js'
import { authRoutes } from './auth/routes.js'
import { noMailer, type Mailer } from './auth/mail.js'
import { COOKIE_NAME } from './auth/session.js'
import { quizRoutes } from './quizzes/routes.js'

export function buildApp({
  logger = false,
  jwtSecret = process.env.JWT_SECRET,
  mailer = noMailer,
  appUrl = process.env.APP_URL ?? 'http://localhost:5173',
  adminEmail = process.env.ADMIN_EMAIL ?? '',
}: { logger?: boolean; jwtSecret?: string; mailer?: Mailer; appUrl?: string; adminEmail?: string } = {}) {
  if (!jwtSecret) throw new Error('JWT_SECRET is not set')
  // One proxy (Vite or nginx) sits in front: take the client address from it.
  const app = Fastify({ logger, trustProxy: (_address, hop) => hop === 0 })
  const io = new Server(app.server)

  // Closing Socket.IO also closes the HTTP server it is attached to.
  app.addHook('preClose', async () => {
    await io.close()
  })

  app.register(cookie)
  app.register(jwt, { secret: jwtSecret, cookie: { cookieName: COOKIE_NAME, signed: false } })
  app.register(rateLimit, { global: false })
  const envAdmin = adminEmail.trim().toLowerCase()
  app.register(authRoutes, { prefix: '/api/auth', mailer, appUrl, adminEmail: envAdmin })
  app.register(quizRoutes, { prefix: '/api/quizzes' })
  app.register(adminRoutes, { prefix: '/api/admin', adminEmail: envAdmin, mailer, appUrl })

  app.get('/health', async () => ({ status: 'ok' }))

  app.get('/health/db', async (_request, reply) => {
    try {
      // Loaded on demand so the other routes work without a generated Prisma client.
      const { getDb } = await import('./db.js')
      await getDb().$queryRaw`SELECT 1`
      return { status: 'ok' }
    } catch {
      return reply.code(503).send({ status: 'unavailable' })
    }
  })

  return { app, io }
}
