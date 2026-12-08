import type { PublicUser } from '@pingpint/shared'
import { vi } from 'vitest'

export const host: PublicUser = { id: '1', name: 'Ana', email: 'ana@example.com', role: 'HOST' }
export const admin: PublicUser = { id: '2', name: 'Radu', email: 'radu@example.com', role: 'ADMIN' }

type Reply = { status: number; body?: object; headers?: Record<string, string> }

export const reply = (status: number, body?: object, headers?: Record<string, string>): Reply => ({ status, body, headers })

/** Replaces fetch. `me` answers from the given user; other calls are looked up as "METHOD path". */
export function fakeApi(user: PublicUser | null, routes: Record<string, Reply> = {}) {
  const fetch = vi.fn(async (path: string, init?: RequestInit) => {
    const key = `${init?.method ?? 'GET'} ${path}`
    const found =
      routes[key] ??
      (key === 'GET /api/auth/me' ? (user ? reply(200, { user }) : reply(401, { message: 'Please log in.' })) : undefined)
    if (!found) throw new Error(`unexpected request ${key}`)
    return new Response(found.body ? JSON.stringify(found.body) : null, { status: found.status, headers: found.headers })
  })
  vi.stubGlobal('fetch', fetch)
  return fetch
}
