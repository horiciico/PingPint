import type { ErrorCode } from '@pingpint/shared'
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { z } from 'zod'

interface Limit {
  /** Keeps the counters of different limits apart. */
  name: string
  code: ErrorCode
  max: number
  timeWindow: string
  key: (request: FastifyRequest) => string
  message: (seconds: number) => string
}

/**
 * A rate limit as a preHandler hook. Several can run on one route (per address and per email),
 * which the plugin's route option cannot do: it runs only the first limit of a request.
 */
export function limit(app: FastifyInstance, { name, code, max, timeWindow, key, message }: Limit) {
  const check = app.createRateLimit({ max, timeWindow, keyGenerator: (request) => `${name}:${key(request)}` })
  return async (request: FastifyRequest, reply: FastifyReply) => {
    // Without an allow list, every request is counted, so the answer always has these fields.
    const { isExceeded, ttlInSeconds } = (await check(request)) as { isExceeded: boolean; ttlInSeconds: number }
    if (isExceeded) {
      return reply.code(429).header('retry-after', ttlInSeconds).send({ code, message: message(ttlInSeconds) })
    }
  }
}

const emailOf = z.object({ email: z.string().trim().toLowerCase() })

/** The email in the body, as the schemas normalise it, for per-email limits. */
export const bodyEmail = (request: FastifyRequest) => emailOf.safeParse(request.body).data?.email ?? ''

/** 5 requests a minute from one client address, on each route that sends email (D-027). */
export const perAddress = (app: FastifyInstance, name: string) =>
  limit(app, {
    name: `${name}:ip`,
    code: 'network_wait',
    max: 5,
    timeWindow: '1 minute',
    key: (request) => request.ip,
    message: (seconds) => `Too many requests from your network. Please wait ${seconds} seconds.`,
  })
