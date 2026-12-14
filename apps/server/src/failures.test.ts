import { afterEach, describe, expect, it, vi } from 'vitest'
import { buildApp } from './app.js'

const db = vi.hoisted(() => ({ queryRaw: vi.fn(), create: vi.fn(), findUnique: vi.fn(), transaction: vi.fn() }))
vi.mock('./db.js', () => ({
  getDb: () => ({
    $queryRaw: db.queryRaw,
    $transaction: db.transaction,
    user: { create: db.create, findUnique: db.findUnique },
    emailToken: { updateMany: vi.fn(), create: vi.fn() },
  }),
}))

const account = { name: 'Ana', email: 'ana@example.com', password: 'Abcdefg1', language: 'en' }

describe('when something is wrong', () => {
  let app: ReturnType<typeof buildApp>['app']
  const start = () => (app = buildApp({ jwtSecret: 'test-secret' }).app)
  afterEach(async () => {
    await app?.close()
    vi.resetAllMocks()
  })

  it('refuses to start without a signing secret', () => {
    expect(() => buildApp({ jwtSecret: '' })).toThrow('JWT_SECRET is not set')
  })

  it('reports the database as unavailable', async () => {
    db.queryRaw.mockRejectedValue(new Error('connection refused'))
    const res = await start().inject({ method: 'GET', url: '/health/db' })
    expect(res.statusCode).toBe(503)
    expect(res.json()).toEqual({ status: 'unavailable' })
  })

  it('answers 500, without a cookie, when the account cannot be saved', async () => {
    db.create.mockRejectedValue(new Error('disk full'))
    const res = await start().inject({ method: 'POST', url: '/api/auth/register', payload: account })
    expect(res.statusCode).toBe(500)
    expect(res.cookies).toEqual([])
  })

  it('still answers 204 to a resend when the link cannot be prepared, and logs it', async () => {
    db.findUnique.mockResolvedValue({ id: '1', email: 'ana@example.com', name: 'Ana', isActive: true, emailVerifiedAt: null })
    db.transaction.mockRejectedValue(new Error('database down'))
    const app2 = start()
    const logged = vi.spyOn(app2.log, 'error')
    const res = await app2.inject({ method: 'POST', url: '/api/auth/resend-verification', payload: { email: 'ana@example.com', language: 'en' } })
    expect(res.statusCode).toBe(204)
    await vi.waitFor(() => expect(logged).toHaveBeenCalledWith(expect.anything(), 'Could not prepare the confirmation email'))
  })

  it('answers 409 when the same email is registered twice at the same moment', async () => {
    db.create.mockRejectedValue(Object.assign(new Error('unique'), { code: 'P2002' }))
    const res = await start().inject({ method: 'POST', url: '/api/auth/register', payload: account })
    expect(res.statusCode).toBe(409)
  })

  it.each(['/api/auth/register', '/api/auth/login'])('%s rejects a body that is not an object', async (url) => {
    const res = await start().inject({
      method: 'POST',
      url,
      headers: { 'content-type': 'text/plain' },
      payload: 'email=ana@example.com',
    })
    expect(res.statusCode).toBe(400)
    expect(res.json().errors.body).toEqual(expect.any(String))
  })
})
