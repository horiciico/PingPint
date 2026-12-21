import { ADMIN_PAGE_SIZE, type AdminUser, type Role } from '@pingpint/shared'
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest'
import { buildApp } from '../app.js'
import { getDb } from '../db.js'

const DOMAIN = '@adminusers.test.invalid'
// Far in the future, so these accounts come first in the list (newest first) whatever else the database holds.
const FUTURE = Date.UTC(2999, 0, 1)
// The signed-in admin and host sit just after the accounts the tests add, but before the rest of the database,
// so other test files adding accounts at the same moment cannot push them off the first page.
const SIGNED_IN_AT = new Date(FUTURE - 3_600_000)

describe.skipIf(!process.env.DATABASE_URL)('admin user list (C-010)', () => {
  let app: ReturnType<typeof buildApp>['app']
  let admin: string
  let host: string

  const clean = () => getDb().user.deleteMany({ where: { email: { endsWith: DOMAIN } } })

  async function account(name: string, role: Role = 'HOST', extra: object = {}) {
    return getDb().user.create({
      data: { name, role, email: `${name}${DOMAIN}`, passwordHash: 'secret-hash', emailVerifiedAt: new Date(), ...extra },
    })
  }
  const signedIn = async (name: string, role: Role = 'HOST') => {
    const user = await account(name, role, { createdAt: SIGNED_IN_AT })
    return app.jwt.sign({ userId: user.id, role })
  }
  const users = (url: string, token?: string) =>
    app.inject({ method: 'GET', url, cookies: token ? { pp_session: token } : {} })
  const mine = <T extends { email: string }>(list: T[]) => list.filter(({ email }) => email.endsWith(DOMAIN))

  beforeEach(async () => {
    await clean()
    app = buildApp().app
    await app.ready()
    admin = await signedIn('admin', 'ADMIN')
    host = await signedIn('host')
  })
  afterEach(() => app.close())
  afterAll(clean)

  it('needs a session, and an admin', async () => {
    const visitor = await users('/api/admin/users')
    expect([visitor.statusCode, visitor.json().code]).toEqual([401, 'not_logged_in'])
    const notAdmin = await users('/api/admin/users', host)
    expect([notAdmin.statusCode, notAdmin.json().code]).toEqual([403, 'forbidden'])
  })

  it('lists users newest first, ten to a page, with what the admin needs and no password data', async () => {
    const stamp = (n: number) => new Date(FUTURE - n * 1000)
    for (let n = 1; n <= 12; n++) await account(`user${String(n).padStart(2, '0')}`, 'HOST', { createdAt: stamp(n) })
    const owner = await getDb().user.findFirstOrThrow({ where: { email: `user01${DOMAIN}` } })
    await getDb().quiz.createMany({ data: [{ title: 'A', ownerId: owner.id }, { title: 'B', ownerId: owner.id }] })

    const first = (await users('/api/admin/users', admin)).json()
    expect(first.users).toHaveLength(ADMIN_PAGE_SIZE)
    expect(first.users.map((u: { name: string }) => u.name)).toEqual(
      Array.from({ length: 10 }, (_, i) => `user${String(i + 1).padStart(2, '0')}`),
    )
    expect(first.users[0]).toEqual({
      id: owner.id,
      name: 'user01',
      email: `user01${DOMAIN}`,
      role: 'HOST',
      createdAt: stamp(1).toISOString(),
      emailConfirmed: true,
      isActive: true,
      quizCount: 2,
      isEnvAdmin: false,
      ban: null,
    })
    expect(JSON.stringify(first)).not.toContain('secret-hash')
    expect(first.total).toBeGreaterThanOrEqual(14)
    expect(first.pages).toBe(Math.ceil(first.total / ADMIN_PAGE_SIZE))
    expect(first.page).toBe(1)

    const second = (await users('/api/admin/users?page=2', admin)).json()
    expect(second.page).toBe(2)
    expect(second.users.slice(0, 2).map((u: { name: string }) => u.name)).toEqual(['user11', 'user12'])
  })

  it('shows the role, whether the email is confirmed and whether the account is switched off', async () => {
    await account('unconfirmed', 'HOST', { emailVerifiedAt: null, createdAt: new Date(FUTURE) })
    await account('off', 'ADMIN', { isActive: false, createdAt: new Date(FUTURE - 1000) })
    const [unconfirmed, off] = mine((await users('/api/admin/users', admin)).json().users)
    expect(unconfirmed).toMatchObject({ role: 'HOST', emailConfirmed: false, isActive: true, quizCount: 0 })
    expect(off).toMatchObject({ role: 'ADMIN', emailConfirmed: true, isActive: false })
  })

  it('marks the admin from the environment', async () => {
    const env = buildApp({ adminEmail: `admin${DOMAIN}` }).app
    await env.ready()
    const res = await env.inject({ method: 'GET', url: '/api/admin/users', cookies: { pp_session: admin } })
    await env.close()
    const rows = mine<AdminUser>(res.json().users)
    expect(rows.find((u) => u.name === 'admin')!.isEnvAdmin).toBe(true)
    expect(rows.find((u) => u.name === 'host')!.isEnvAdmin).toBe(false)
  })

  it('answers the last page for a page past the end', async () => {
    const res = (await users('/api/admin/users?page=999999', admin)).json()
    // One answer says both, so users added by other tests meanwhile cannot make it fail.
    expect(res.page).toBe(res.pages)
    expect(res.users.length).toBeGreaterThan(0)
  })

  it.each(['0', '-1', '1.5', 'abc', '', '99999999999'])('refuses page=%s', async (page) => {
    const res = await users(`/api/admin/users?page=${page}`, admin)
    expect(res.statusCode).toBe(400)
    expect(res.json().errorCodes.page).toBe('invalid_fields')
  })
})
