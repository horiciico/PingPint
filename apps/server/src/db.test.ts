import { afterEach, describe, expect, it, vi } from 'vitest'
import { getDb } from './db.js'

describe('getDb', () => {
  afterEach(() => vi.unstubAllEnvs())

  it('says what is missing when there is no database address', () => {
    vi.stubEnv('DATABASE_URL', '')
    expect(() => getDb()).toThrow('DATABASE_URL is not set')
  })

  it('creates one client and keeps it', () => {
    vi.stubEnv('DATABASE_URL', 'postgresql://user:pass@localhost:5432/none')
    expect(getDb()).toBe(getDb())
  })
})
