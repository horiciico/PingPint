import type { Role } from '@pingpint/shared'
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest'
import { buildApp } from '../app.js'
import { getDb } from '../db.js'

const DOMAIN = '@adminstats.test.invalid'
const DAY = 24 * 60 * 60 * 1000

describe.skipIf(!process.env.DATABASE_URL)('admin: the dashboard numbers (C-019, D-041)', () => {
  let app: ReturnType<typeof buildApp>['app']
  let admin: string
  let host: string
  let ana: string

  const clean = () => getDb().user.deleteMany({ where: { email: { endsWith: DOMAIN } } })
  async function account(name: string, role: Role = 'HOST', createdAt = new Date('2020-01-01T00:00:00Z'), extra: object = {}) {
    return getDb().user.create({ data: { name, role, email: `${name}${DOMAIN}`, passwordHash: 'x', emailVerifiedAt: new Date(), createdAt, ...extra } })
  }
  const token = (user: { id: string }, role: Role) => app.jwt.sign({ userId: user.id, role })
  const stats = async (session: string | undefined = admin) =>
    app.inject({ method: 'GET', url: '/api/admin/stats', cookies: session ? { pp_session: session } : {} })
  const numbers = async () => (await stats()).json() as { pendingReviews: number; newUsers: { total: number; perDay: number[]; until: string } }

  beforeEach(async () => {
    await clean()
    app = buildApp().app
    await app.ready()
    admin = token(await account('boss', 'ADMIN'), 'ADMIN')
    host = token(await account('host'), 'HOST')
    ana = (await account('ana')).id
  })
  afterEach(() => app.close())
  afterAll(clean)

  it('needs a session, an admin and no ban', async () => {
    const visitor = await stats('')
    expect([visitor.statusCode, visitor.json().code]).toEqual([401, 'not_logged_in'])
    const notAdmin = await stats(host)
    expect([notAdmin.statusCode, notAdmin.json().code]).toEqual([403, 'forbidden'])
    const banned = await account('banned', 'ADMIN', undefined, { bannedAt: new Date(), banReason: 'x' })
    const refused = await stats(token(banned, 'ADMIN'))
    expect([refused.statusCode, refused.json().code]).toEqual([403, 'banned'])
  })

  it('counts the quizzes that wait for a review, and only those', async () => {
    const before = (await numbers()).pendingReviews
    await getDb().quiz.createMany({
      data: [
        { title: 'a', ownerId: ana, review: 'PENDING_REVIEW' },
        { title: 'b', ownerId: ana, review: 'PENDING_REVIEW' },
        { title: 'c', ownerId: ana, review: 'APPROVED' },
        { title: 'd', ownerId: ana, review: 'REJECTED', reviewReason: 'no' },
      ],
    })
    // Other test files add and remove their own meanwhile, so: at least these two.
    expect((await numbers()).pendingReviews).toBeGreaterThanOrEqual(2)
    expect(before).toBeGreaterThanOrEqual(0)
  })

  it('gives seven numbers, oldest first, ending at the time of the request', async () => {
    const { newUsers } = await numbers()
    expect(newUsers.perDay).toHaveLength(7)
    expect(newUsers.perDay.reduce((sum, n) => sum + n, 0)).toBe(newUsers.total)
    expect(Math.abs(Date.now() - Date.parse(newUsers.until))).toBeLessThan(10_000)
  })

  it('counts each account in the 24-hour period it was created in, whatever its role or confirmation', async () => {
    const before = await numbers()
    const until = Date.parse(before.newUsers.until)
    // Periods 1 to 4 (the oldest is 0), away from the edges; other test files only create accounts from now.
    await account('p1', 'HOST', new Date(until - 5.5 * DAY))
    await account('p2a', 'ADMIN', new Date(until - 4.5 * DAY))
    await account('p2b', 'HOST', new Date(until - 4.5 * DAY), { emailVerifiedAt: null })
    await account('p4', 'HOST', new Date(until - 2.5 * DAY))
    const after = (await numbers()).newUsers
    expect(after.perDay.map((n, i) => n - before.newUsers.perDay[i]).slice(0, 5)).toEqual([0, 1, 2, 0, 1])
    expect(after.total - before.newUsers.total).toBeGreaterThanOrEqual(4)
  })

  it('does not count an account older than 7 periods', async () => {
    const before = (await numbers()).newUsers
    await account('old', 'HOST', new Date(Date.parse(before.until) - 7.5 * DAY))
    const after = (await numbers()).newUsers
    expect(after.perDay[0] - before.perDay[0]).toBe(0)
  })
})
