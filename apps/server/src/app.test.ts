import type { AddressInfo } from 'node:net'
import { describe, expect, it } from 'vitest'
import { io as connect } from 'socket.io-client'
import { buildApp } from './app.js'

describe('server', () => {
  it('GET /health returns ok', async () => {
    const { app } = buildApp()
    try {
      const res = await app.inject({ method: 'GET', url: '/health' })
      expect(res.statusCode).toBe(200)
      expect(res.json()).toEqual({ status: 'ok' })
    } finally {
      await app.close()
    }
  })

  it('accepts a Socket.IO connection', async () => {
    const { app } = buildApp()
    await app.listen({ port: 0, host: '127.0.0.1' })
    const { port } = app.server.address() as AddressInfo
    const client = connect(`http://127.0.0.1:${port}`, { transports: ['websocket'] })
    try {
      await new Promise<void>((resolve, reject) => {
        client.on('connect', resolve)
        client.on('connect_error', reject)
      })
      expect(client.connected).toBe(true)
    } finally {
      client.close()
      await app.close()
    }
  })

  it.skipIf(!process.env.DATABASE_URL)('GET /health/db returns ok when the database is reachable', async () => {
    const { app } = buildApp()
    try {
      const res = await app.inject({ method: 'GET', url: '/health/db' })
      expect(res.statusCode).toBe(200)
      expect(res.json()).toEqual({ status: 'ok' })
    } finally {
      await app.close()
    }
  })
})
