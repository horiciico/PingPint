import type { Role } from '@pingpint/shared'
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest'
import { buildApp } from '../app.js'
import { getDb } from '../db.js'

const DOMAIN = '@adminroles.test.invalid'
const UNKNOWN_ID = '00000000-0000-4000-8000-000000000000'

describe.skipIf(!process.env.DATABASE_URL)('admin: change a role (C-009)', () => {
  let app: ReturnType<typeof buildApp>['app']
  let admin: { id: string; token: string }
  let ana: { id: string; token: string }

  const clean = () => getDb().user.deleteMany({ where: { email: { endsWith: DOMAIN } } })

  /** A confirmed account and the session cookie that signs it in, with the role it has now. */
  async function account(name: string, role: Role = 'HOST', extra: object = {}) {
    const user = await getDb().user.create({
      data: { name, role, email: `${name}${DOMAIN}`, passwordHash: 'unused', emailVerifiedAt: new Date(), ...extra },
    })
    return { id: user.id, token: app.jwt.sign({ userId: user.id, role }) }
  }
  const setRole = (id: string, payload: object | undefined, token = admin.token) =>
    app.inject({ method: 'PUT', url: `/api/admin/users/${id}/role`, payload, cookies: token ? { pp_session: token } : {} })
  const roleOf = async (id: string) => (await getDb().user.findUniqueOrThrow({ where: { id } })).role
  const adminPage = (token: string) =>
    app.inject({ method: 'GET', url: '/api/admin/users', cookies: { pp_session: token } })

  beforeEach(async () => {
    await clean()
    app = buildApp({ adminEmail: ` Boss${DOMAIN} ` }).app
    await app.ready()
    admin = await account('admin', 'ADMIN')
    ana = await account('ana')
  })
  afterEach(() => app.close())
  afterAll(clean)

  it('needs a session, and an admin', async () => {
    const visitor = await setRole(ana.id, { role: 'ADMIN' }, '')
    expect([visitor.statusCode, visitor.json().code]).toEqual([401, 'not_logged_in'])
    const host = await setRole(ana.id, { role: 'ADMIN' }, ana.token)
    expect([host.statusCode, host.json().code]).toEqual([403, 'forbidden'])
    expect(await roleOf(ana.id)).toBe('HOST')
  })

  it('makes a host an admin, who can use the admin routes at once, with the session from before', async () => {
    expect((await adminPage(ana.token)).statusCode).toBe(403)
    const res = await setRole(ana.id, { role: 'ADMIN' })
    expect(res.statusCode).toBe(200)
    expect(res.json().user).toMatchObject({ id: ana.id, name: 'ana', role: 'ADMIN', emailConfirmed: true, isEnvAdmin: false })
    expect(JSON.stringify(res.json())).not.toContain('unused')
    expect(await roleOf(ana.id)).toBe('ADMIN')
    expect((await adminPage(ana.token)).statusCode).toBe(200)
  })

  it('makes an admin a host, who is refused the admin routes at once, with the session from before', async () => {
    const mihai = await account('mihai', 'ADMIN')
    expect((await adminPage(mihai.token)).statusCode).toBe(200)
    const res = await setRole(mihai.id, { role: 'HOST' })
    expect(res.json().user.role).toBe('HOST')
    expect(await roleOf(mihai.id)).toBe('HOST')
    expect((await adminPage(mihai.token)).statusCode).toBe(403)
  })

  it('also promotes a confirmed account that is switched off', async () => {
    const off = await account('off', 'HOST', { isActive: false })
    const res = await setRole(off.id, { role: 'ADMIN' })
    expect(res.json().user).toMatchObject({ role: 'ADMIN', isActive: false })
  })

  it('answers the same for the role the user already has', async () => {
    const res = await setRole(ana.id, { role: 'HOST' })
    expect([res.statusCode, res.json().user.role]).toEqual([200, 'HOST'])
  })

  it('refuses to promote an unconfirmed account', async () => {
    const radu = await account('radu', 'HOST', { emailVerifiedAt: null })
    const res = await setRole(radu.id, { role: 'ADMIN' })
    expect([res.statusCode, res.json().code]).toEqual([409, 'user_not_confirmed'])
    expect(await roleOf(radu.id)).toBe('HOST')
  })

  it.each(['ADMIN', 'HOST'] as const)('refuses to set your own role to %s', async (role) => {
    const res = await setRole(admin.id, { role })
    expect([res.statusCode, res.json().code]).toEqual([409, 'cannot_change_own_role'])
    expect(await roleOf(admin.id)).toBe('ADMIN')
  })

  it('refuses to demote the admin from the environment', async () => {
    const boss = await account('boss', 'ADMIN')
    const res = await setRole(boss.id, { role: 'HOST' })
    expect([res.statusCode, res.json().code]).toEqual([409, 'cannot_change_env_admin'])
    expect(await roleOf(boss.id)).toBe('ADMIN')
  })

  it.each([UNKNOWN_ID, 'not-an-id'])('answers 404 for the user %s', async (id) => {
    const res = await setRole(id, { role: 'ADMIN' })
    expect([res.statusCode, res.json().code]).toEqual([404, 'user_not_found'])
  })

  it.each([[{ role: 'OWNER' }], [{ role: 'admin' }], [{}], [undefined]])('refuses the body %j', async (body) => {
    const res = await setRole(ana.id, body)
    expect(res.statusCode).toBe(400)
    expect(res.json().errorCodes.role).toBe('role_invalid')
    expect(await roleOf(ana.id)).toBe('HOST')
  })
})
