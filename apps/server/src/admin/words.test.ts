import { WORD_MAX, type Role } from '@pingpint/shared'
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest'
import { buildApp } from '../app.js'
import { getDb } from '../db.js'

const DOMAIN = '@adminwords.test.invalid'
const UNKNOWN_ID = '00000000-0000-4000-8000-000000000000'
/** Every word of these tests starts so, so they can be told from any other and removed. */
const P = 'qzx'

describe.skipIf(!process.env.DATABASE_URL)('admin: the forbidden-word list (C-015)', () => {
  let app: ReturnType<typeof buildApp>['app']
  let admin: string

  const clean = async () => {
    await getDb().forbiddenWord.deleteMany({ where: { word: { startsWith: P } } })
    await getDb().user.deleteMany({ where: { email: { endsWith: DOMAIN } } })
  }
  async function account(name: string, role: Role = 'ADMIN', extra: object = {}) {
    return getDb().user.create({ data: { name, role, email: `${name}${DOMAIN}`, passwordHash: 'x', emailVerifiedAt: new Date(), ...extra } })
  }
  const token = (user: { id: string }, role: Role) => app.jwt.sign({ userId: user.id, role })
  const call = (method: 'GET' | 'POST' | 'DELETE', url: string, session: string | undefined = admin, payload?: object) =>
    app.inject({ method, url, payload, cookies: session ? { pp_session: session } : {} })
  const add = (word: unknown, session: string | undefined = admin) => call('POST', '/api/admin/words', session, { word })
  const mine = async () =>
    (await call('GET', '/api/admin/words')).json().words.filter((w: { word: string }) => w.word.startsWith(P)) as { id: string; word: string }[]

  beforeEach(async () => {
    await clean()
    app = buildApp({ adminEmail: `server${DOMAIN}` }).app
    await app.ready()
    admin = token(await account('boss'), 'ADMIN')
  })
  afterEach(() => app.close())
  afterAll(clean)

  it('needs a session, and an admin, on every route; nothing changes', async () => {
    const host = token(await account('ana', 'HOST'), 'HOST')
    const made = (await add(`${P}one`)).json().word
    for (const session of ['', host]) {
      const expected = session ? [403, 'forbidden'] : [401, 'not_logged_in']
      for (const res of [await call('GET', '/api/admin/words', session), await add(`${P}two`, session), await call('DELETE', `/api/admin/words/${made.id}`, session)]) {
        expect([res.statusCode, res.json().code]).toEqual(expected)
      }
    }
    expect((await mine()).map((w) => w.word)).toEqual([`${P}one`])
  })

  it('refuses a banned admin', async () => {
    const banned = await account('banned', 'ADMIN', { bannedAt: new Date(), bannedUntil: null, banReason: 'Spam' })
    const res = await call('GET', '/api/admin/words', token(banned, 'ADMIN'))
    expect([res.statusCode, res.json().code]).toEqual([403, 'banned'])
  })

  describe('adding', () => {
    it('stores the word lowercased and without diacritics, and answers with it', async () => {
      const res = await add(`  ${P}Țigară `)
      expect(res.statusCode).toBe(201)
      expect(res.json().word).toEqual({ id: expect.any(String), word: `${P}tigara` })
      expect((await mine()).map((w) => w.word)).toEqual([`${P}tigara`])
    })

    it('counts a word once, whatever the spelling', async () => {
      await add(`${P}scoală`)
      for (const again of [`${P}scoala`, `${P.toUpperCase()}SCOALĂ`, ` ${P}Școală `]) {
        const res = await add(again)
        expect([res.statusCode, res.json().code]).toEqual([409, 'word_exists'])
      }
      expect(await mine()).toHaveLength(1)
    })

    it.each([
      ['nothing', undefined],
      ['a number', 5],
      ['an empty word', ''],
      ['spaces only', '   '],
      ['one letter', 'a'],
      ['two words', `${P} two`],
      ['a hyphen', `${P}-two`],
      ['punctuation', `${P}!`],
      ['a word that is too long', 'a'.repeat(WORD_MAX + 1)],
    ])('refuses %s with word_invalid, and stores nothing', async (_name, word) => {
      const res = await add(word)
      expect(res.statusCode).toBe(400)
      expect(res.json().errorCodes).toEqual({ word: 'word_invalid' })
      expect(await mine()).toEqual([])
    })

    it('refuses a body that is not there', async () => {
      const res = await call('POST', '/api/admin/words', admin)
      expect(res.statusCode).toBe(400)
    })

    it('takes the longest word, and a word with digits', async () => {
      expect((await add(`${P}${'a'.repeat(WORD_MAX - P.length)}`)).statusCode).toBe(201)
      expect((await add(`${P}365`)).statusCode).toBe(201)
    })
  })

  describe('the list', () => {
    it('is sorted A to Z, with ids', async () => {
      for (const word of [`${P}mere`, `${P}ardei`, `${P}pere`]) await add(word)
      const words = await mine()
      expect(words.map((w) => w.word)).toEqual([`${P}ardei`, `${P}mere`, `${P}pere`])
      expect(words.every((w) => typeof w.id === 'string')).toBe(true)
    })
  })

  describe('removing', () => {
    it('removes the word, and only that one, and it can be added again', async () => {
      const a = (await add(`${P}a1`)).json().word
      await add(`${P}b1`)
      const res = await call('DELETE', `/api/admin/words/${a.id}`)
      expect(res.statusCode).toBe(204)
      expect((await mine()).map((w) => w.word)).toEqual([`${P}b1`])
      expect((await add(`${P}a1`)).statusCode).toBe(201)
    })

    it.each([[UNKNOWN_ID], ['not-an-id']])('answers 404 word_not_found for %s', async (id) => {
      const res = await call('DELETE', `/api/admin/words/${id}`)
      expect([res.statusCode, res.json().code]).toEqual([404, 'word_not_found'])
    })

    it('answers 404 when someone else removed it a moment earlier', async () => {
      const made = (await add(`${P}gone`)).json().word
      await getDb().forbiddenWord.delete({ where: { id: made.id } })
      expect((await call('DELETE', `/api/admin/words/${made.id}`)).statusCode).toBe(404)
    })
  })
})
