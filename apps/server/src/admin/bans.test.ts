import { BAN_DAYS, REASON_MAX, type Role } from '@pingpint/shared'
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest'
import { buildApp } from '../app.js'
import { getDb } from '../db.js'

const DOMAIN = '@adminbans.test.invalid'
const UNKNOWN_ID = '00000000-0000-4000-8000-000000000000'
const DAY = 24 * 60 * 60 * 1000

describe.skipIf(!process.env.DATABASE_URL)('admin: ban and unban a user (C-013, C-014)', () => {
  let app: ReturnType<typeof buildApp>['app']
  let boss: { id: string }
  let admin: string
  let ana: { id: string }

  const clean = () => getDb().user.deleteMany({ where: { email: { endsWith: DOMAIN } } })

  async function account(name: string, role: Role = 'HOST', extra: object = {}) {
    return getDb().user.create({
      data: { name, role, email: `${name}${DOMAIN}`, passwordHash: 'secret-hash', emailVerifiedAt: new Date(), createdAt: new Date('1990-01-01'), ...extra },
    })
  }
  const token = (user: { id: string }, role: Role) => app.jwt.sign({ userId: user.id, role })
  const call = (method: 'PUT' | 'DELETE' | 'GET' | 'POST', url: string, session?: string, payload?: object) =>
    app.inject({ method, url, payload, cookies: session ? { pp_session: session } : {} })
  const ban = (id: string, payload: object | undefined, session: string | undefined = admin) => call('PUT', `/api/admin/users/${id}/ban`, session, payload)
  const lift = (id: string, session: string | undefined = admin) => call('DELETE', `/api/admin/users/${id}/ban`, session)
  const row = async (id: string) => getDb().user.findUniqueOrThrow({ where: { id } })
  const banned = (offset: number | null, reason = 'Spam') => ({ bannedAt: new Date(), bannedUntil: offset === null ? null : new Date(Date.now() + offset), banReason: reason })

  beforeEach(async () => {
    await clean()
    app = buildApp({ adminEmail: ` Server${DOMAIN} ` }).app
    await app.ready()
    boss = await account('boss', 'ADMIN')
    admin = token(boss, 'ADMIN')
    ana = await account('ana')
  })
  afterEach(() => app.close())
  afterAll(clean)

  describe('banning', () => {
    it('needs a session, and an admin; nothing changes', async () => {
      const visitor = await ban(ana.id, { reason: 'Spam', days: 7 }, '')
      expect([visitor.statusCode, visitor.json().code]).toEqual([401, 'not_logged_in'])
      const notAdmin = await ban(ana.id, { reason: 'Spam', days: 7 }, token(ana, 'HOST'))
      expect([notAdmin.statusCode, notAdmin.json().code]).toEqual([403, 'forbidden'])
      const unlift = await lift(ana.id, token(ana, 'HOST'))
      expect(unlift.statusCode).toBe(403)
      expect((await row(ana.id)).bannedAt).toBeNull()
    })

    it.each([[UNKNOWN_ID], ['not-an-id']])('answers 404 user_not_found for %s, on both routes', async (id) => {
      for (const res of [await ban(id, { reason: 'Spam', days: 7 }), await lift(id)]) {
        expect([res.statusCode, res.json().code]).toEqual([404, 'user_not_found'])
      }
    })

    it.each([
      ['nothing', undefined],
      ['an empty body', {}],
      ['an empty reason', { reason: '', days: 7 }],
      ['spaces only', { reason: '   ', days: 7 }],
      ['a reason that is too long', { reason: 'x'.repeat(REASON_MAX + 1), days: 7 }],
    ])('refuses %s with reason_invalid, and nobody is banned', async (_name, body) => {
      const res = await ban(ana.id, body)
      expect(res.statusCode).toBe(400)
      expect(res.json().errorCodes).toMatchObject({ reason: 'reason_invalid' })
      expect((await row(ana.id)).bannedAt).toBeNull()
    })

    it.each([[0], [2], [366], [1.5], ['7'], [-1], [true]])('refuses %j days with days_invalid', async (days) => {
      const res = await ban(ana.id, { reason: 'Spam', days })
      expect(res.statusCode).toBe(400)
      expect(res.json().errorCodes).toEqual({ days: 'days_invalid' })
      expect((await row(ana.id)).bannedAt).toBeNull()
    })

    it.each(BAN_DAYS)('bans for %i days, from now, with the trimmed reason', async (days) => {
      const before = Date.now()
      const res = await ban(ana.id, { reason: '  Insults  ', days })
      expect(res.statusCode).toBe(200)
      const saved = await row(ana.id)
      expect(saved.banReason).toBe('Insults')
      expect(saved.bannedAt!.getTime()).toBeGreaterThanOrEqual(before)
      expect(saved.bannedUntil!.getTime() - saved.bannedAt!.getTime()).toBe(days * DAY)
      expect(res.json().user).toMatchObject({ id: ana.id, ban: { reason: 'Insults', until: saved.bannedUntil!.toISOString() } })
    })

    it.each([[undefined], [null]])('bans until lifted when days is %j', async (days) => {
      const res = await ban(ana.id, { reason: 'Spam', days })
      expect(res.statusCode).toBe(200)
      expect((await row(ana.id)).bannedUntil).toBeNull()
      expect(res.json().user.ban).toEqual({ reason: 'Spam', until: null })
    })

    it('cannot ban yourself, and cannot ban the admin from the environment; another admin can be banned', async () => {
      const own = await ban(boss.id, { reason: 'Spam', days: 7 })
      expect([own.statusCode, own.json().code]).toEqual([409, 'cannot_ban_self'])
      const env = await account('server', 'ADMIN') // its email is ADMIN_EMAIL, written differently
      const server = await ban(env.id, { reason: 'Spam', days: 7 })
      expect([server.statusCode, server.json().code]).toEqual([409, 'cannot_ban_env_admin'])
      const mihai = await account('mihai', 'ADMIN')
      expect((await ban(mihai.id, { reason: 'Spam', days: 7 })).statusCode).toBe(200)
      expect((await row(boss.id)).bannedAt).toBeNull()
      expect((await row(env.id)).bannedAt).toBeNull()
    })

    it('banning again replaces the period and the reason', async () => {
      await ban(ana.id, { reason: 'First', days: 1 })
      await ban(ana.id, { reason: 'Second' })
      const saved = await row(ana.id)
      expect([saved.banReason, saved.bannedUntil]).toEqual(['Second', null])
    })

    it('keeps the quizzes and the account', async () => {
      const quiz = await getDb().quiz.create({ data: { title: 'Pub night', ownerId: ana.id } })
      await ban(ana.id, { reason: 'Spam', days: 30 })
      expect(await getDb().quiz.count({ where: { id: quiz.id } })).toBe(1)
      expect((await row(ana.id)).isActive).toBe(true)
    })
  })

  describe('what a banned user can do', () => {
    const quizRoutes = (id: string) => [
      ['GET', '/api/quizzes'],
      ['POST', '/api/quizzes'],
      ['GET', `/api/quizzes/${id}`],
      ['PUT', `/api/quizzes/${id}`],
      ['DELETE', `/api/quizzes/${id}`],
    ] as const

    it('is refused on every quiz route, also with a session from before the ban', async () => {
      const quiz = await getDb().quiz.create({ data: { title: 'Pub night', ownerId: ana.id } })
      const session = token(ana, 'HOST') // issued before the ban
      expect((await call('GET', '/api/quizzes', session)).statusCode).toBe(200)
      await ban(ana.id, { reason: 'Spam', days: 7 })
      for (const [method, url] of quizRoutes(quiz.id)) {
        const res = await call(method, url, session, method === 'GET' || method === 'DELETE' ? undefined : { title: 'x', questions: [] })
        expect([method, url, res.statusCode, res.json().code]).toEqual([method, url, 403, 'banned'])
      }
      expect(await getDb().quiz.count({ where: { id: quiz.id } })).toBe(1)
    })

    it('is refused on every admin route, also a banned admin', async () => {
      const mihai = await account('mihai', 'ADMIN')
      const session = token(mihai, 'ADMIN')
      expect((await call('GET', '/api/admin/users', session)).statusCode).toBe(200)
      await ban(mihai.id, { reason: 'Spam', days: 7 })
      for (const [method, url] of [
        ['GET', '/api/admin/users'],
        ['GET', `/api/admin/users/${ana.id}/quizzes`],
        ['GET', `/api/admin/quizzes/${UNKNOWN_ID}`],
        ['PUT', `/api/admin/users/${ana.id}/ban`],
        ['DELETE', `/api/admin/users/${ana.id}/ban`],
        ['DELETE', `/api/admin/users/${ana.id}`],
      ] as const) {
        const res = await call(method, url, session, method === 'PUT' ? { reason: 'Spam' } : undefined)
        expect([method, url, res.statusCode, res.json().code]).toEqual([method, url, 403, 'banned'])
      }
      expect((await row(ana.id)).bannedAt).toBeNull()
    })

    it('can still ask who they are, with the ban, and log out', async () => {
      await ban(ana.id, { reason: 'Insults', days: 7 })
      const session = token(ana, 'HOST')
      const me = await call('GET', '/api/auth/me', session)
      expect(me.statusCode).toBe(200)
      expect(me.json().user).toMatchObject({ id: ana.id, role: 'HOST', ban: { reason: 'Insults' } })
      expect(typeof me.json().user.ban.until).toBe('string')
      expect((await call('POST', '/api/auth/logout', session)).statusCode).toBe(204)
    })

    it('has no ban in the user while there is none', async () => {
      const me = await call('GET', '/api/auth/me', token(ana, 'HOST'))
      expect(me.json().user).toEqual({ id: ana.id, email: `ana${DOMAIN}`, name: 'ana', role: 'HOST' })
    })

    it('is let back in when the period ends, with the session from before', async () => {
      const gone = await account('gone', 'HOST', banned(-1000))
      const session = token(gone, 'HOST')
      expect((await call('GET', '/api/quizzes', session)).statusCode).toBe(200)
      expect((await call('GET', '/api/auth/me', session)).json().user.ban).toBeUndefined()
    })

    it('shows an empty reason when a ban row has none, rather than failing', async () => {
      const odd = await account('odd', 'HOST', { bannedAt: new Date(), bannedUntil: null })
      const me = await call('GET', '/api/auth/me', token(odd, 'HOST'))
      expect(me.json().user.ban).toEqual({ reason: '', until: null })
    })

    it('stays out until the ban is lifted when it has no end', async () => {
      const forever = await account('forever', 'HOST', banned(null))
      expect((await call('GET', '/api/quizzes', token(forever, 'HOST'))).statusCode).toBe(403)
    })

    it('is let back in at once when an admin lifts the ban, and nothing of it stays', async () => {
      await ban(ana.id, { reason: 'Spam', days: 30 })
      const session = token(ana, 'HOST')
      expect((await call('GET', '/api/quizzes', session)).statusCode).toBe(403)
      const res = await lift(ana.id)
      expect(res.statusCode).toBe(200)
      expect(res.json().user.ban).toBeNull()
      expect((await call('GET', '/api/quizzes', session)).statusCode).toBe(200)
      expect(await row(ana.id)).toMatchObject({ bannedAt: null, bannedUntil: null, banReason: null })
    })

    it('lifting a ban that is not there changes nothing', async () => {
      const res = await lift(ana.id)
      expect(res.statusCode).toBe(200)
      expect(res.json().user.ban).toBeNull()
    })
  })

  describe('the user list', () => {
    // Our accounts are dated long ago, so other test files' accounts never push them off page 1 and back.
    const listed = async (id: string) => {
      for (let page = 1; ; page++) {
        const res = (await call('GET', `/api/admin/users?page=${page}`, admin)).json()
        const found = res.users.find((u: { id: string }) => u.id === id)
        if (found || page >= res.pages) return found
      }
    }

    it('shows the ban while it lasts, and none for a user that is not banned', async () => {
      expect((await listed(ana.id)).ban).toBeNull()
      await ban(ana.id, { reason: 'Spam', days: 7 })
      expect((await listed(ana.id)).ban).toEqual({ reason: 'Spam', until: (await row(ana.id)).bannedUntil!.toISOString() })
    })

    it('shows a ban without an end, and none for a ban that has ended', async () => {
      const forever = await account('forever', 'HOST', banned(null))
      const ended = await account('ended', 'HOST', banned(-1000))
      expect((await listed(forever.id)).ban).toEqual({ reason: 'Spam', until: null })
      expect((await listed(ended.id)).ban).toBeNull()
    })
  })
})
