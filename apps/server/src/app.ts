import Fastify from 'fastify'
import { Server } from 'socket.io'

export function buildApp({ logger = false }: { logger?: boolean } = {}) {
  const app = Fastify({ logger })
  const io = new Server(app.server)

  // Closing Socket.IO also closes the HTTP server it is attached to.
  app.addHook('preClose', async () => {
    await io.close()
  })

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
