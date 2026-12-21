import type { PublicUser } from '@pingpint/shared'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { routes } from '../routes'
import { fakeApi, host, reply } from '../test/fakeApi'

const until = (ban: PublicUser['ban']): PublicUser => ({ ...host, ban })
const dated = until({ reason: 'Insults other players in the quiz titles.', until: '2026-12-28T10:00:00.000Z' })
const forever = until({ reason: 'Spam', until: null })

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(<RouterProvider router={router} />)
  return router
}
const heading = () => screen.findByRole('heading', { level: 1, name: 'Your account is banned' })

beforeEach(() => localStorage.clear())
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('a banned user (DS-019)', () => {
  it('sees why and until when, and nothing else of the app', async () => {
    fakeApi(dated)
    renderAt('/host')
    await heading()
    const main = within(screen.getByRole('main'))
    expect(main.getByText('You cannot use PingPint while the ban lasts. Your quizzes are kept.')).toBeTruthy()
    expect(main.getByText('28 Dec 2026')).toBeTruthy()
    expect(main.getByText('Insults other players in the quiz titles.')).toBeTruthy()
    expect(screen.queryByRole('heading', { name: 'Host dashboard' })).toBeNull()
  })

  it('says it lasts until an admin lifts the ban, when there is no end', async () => {
    fakeApi(forever)
    renderAt('/host')
    await heading()
    expect(screen.getByText('An administrator lifts the ban')).toBeTruthy()
    expect(screen.queryByText('28 Dec 2026')).toBeNull()
  })

  it('has no menu, no navigation and no way to another page: the top bar has the language and theme only', async () => {
    fakeApi(dated)
    renderAt('/host')
    await heading()
    expect(screen.queryByRole('navigation')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Open menu' })).toBeNull()
    expect(screen.queryByRole('link')).toBeNull()
    const bar = within(screen.getByRole('banner'))
    expect(bar.getAllByRole('button').map((b) => b.getAttribute('aria-label'))).toEqual(['Română', 'English', 'Switch light or dark theme'])
    // Log out is the one action, in the card.
    expect(screen.getAllByRole('button', { name: 'Log out' })).toHaveLength(1)
    expect(within(screen.getByRole('main')).getByRole('button', { name: 'Log out' })).toBeTruthy()
  })

  it.each(['/host', '/host/quizzes/q1', '/admin', '/admin/users/u1', '/admin/quizzes/q1', '/login', '/register', '/play/ABC123', '/display/ABC123', '/somewhere/else'])(
    'is shown at %s, and nothing else is asked from the server',
    async (path) => {
      const fetch = fakeApi(dated)
      const router = renderAt(path)
      await heading()
      expect(router.state.location.pathname).toBe(path)
      expect(fetch.mock.calls.map(([url]) => url)).toEqual(['/api/auth/me'])
    },
  )

  it('logs out, and is a visitor on the home page', async () => {
    const fetch = fakeApi(dated, { 'POST /api/auth/logout': reply(204) })
    const router = renderAt('/host')
    await heading()
    fireEvent.click(within(screen.getByRole('main')).getByRole('button', { name: 'Log out' }))
    expect(await within(screen.getByRole('banner')).findByRole('link', { name: 'Log in' })).toBeTruthy()
    expect(router.state.location.pathname).toBe('/')
    expect(fetch).toHaveBeenCalledWith('/api/auth/logout', expect.objectContaining({ method: 'POST' }))
  })

  it('says so when it could not log out, and stays on the screen', async () => {
    fakeApi(dated, { 'POST /api/auth/logout': reply(500, {}) })
    renderAt('/host')
    await heading()
    fireEvent.click(within(screen.getByRole('main')).getByRole('button', { name: 'Log out' }))
    expect((await screen.findByRole('alert')).textContent).toBeTruthy()
    expect(screen.getByRole('heading', { level: 1, name: 'Your account is banned' })).toBeTruthy()
  })

  it('is written in Romanian, with the language toggle still working', async () => {
    localStorage.setItem('pp-lang', 'ro')
    fakeApi(dated)
    renderAt('/host')
    expect(await screen.findByRole('heading', { level: 1, name: 'Contul tău este suspendat' })).toBeTruthy()
    expect(screen.getByText('Nu poți folosi PingPint cât timp durează suspendarea. Quiz-urile tale rămân.')).toBeTruthy()
    expect(screen.getByText('28 dec. 2026')).toBeTruthy()
    expect(within(screen.getByRole('main')).getByRole('button', { name: 'Ieși din cont' })).toBeTruthy()
    fireEvent.click(within(screen.getByRole('banner')).getByRole('button', { name: 'English' }))
    expect(await heading()).toBeTruthy()
  })

  it('wraps a long reason in the card', async () => {
    const long = `${'x'.repeat(200)} ${'a long reason '.repeat(10)}`
    fakeApi(until({ reason: long, until: null }))
    renderAt('/host')
    await heading()
    expect(screen.getByText(long.trim(), { exact: false })).toBeTruthy()
  })

  it('also applies to a banned admin', async () => {
    fakeApi({ ...dated, role: 'ADMIN' })
    renderAt('/admin')
    await heading()
    expect(screen.queryByRole('heading', { name: 'Admin' })).toBeNull()
  })
})

describe('a user who is banned while the page is open', () => {
  it('is shown the screen when the server answers banned, after asking who they are again', async () => {
    const fetch = fakeApi(host, { 'GET /api/quizzes': reply(403, { code: 'banned' }) })
    const real = fetch.getMockImplementation()!
    let asked = 0
    fetch.mockImplementation(async (path: string, init?: RequestInit) => {
      if (path === '/api/auth/me' && ++asked > 1) return new Response(JSON.stringify({ user: dated }), { status: 200 })
      return real(path, init)
    })
    renderAt('/host')
    await heading()
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Host dashboard' })).toBeNull())
    expect(asked).toBe(2)
  })

  it('stays as it was when the server answers something else', async () => {
    fakeApi(host, { 'GET /api/quizzes': reply(500, {}) })
    renderAt('/host')
    expect(await screen.findByRole('alert')).toBeTruthy()
    expect(screen.queryByRole('heading', { name: 'Your account is banned' })).toBeNull()
  })

  it('does not break when the second look at who they are fails', async () => {
    const fetch = fakeApi(host, { 'GET /api/quizzes': reply(403, { code: 'banned' }) })
    const real = fetch.getMockImplementation()!
    let asked = 0
    fetch.mockImplementation(async (path: string, init?: RequestInit) => {
      if (path === '/api/auth/me' && ++asked > 1) throw new Error('offline')
      return real(path, init)
    })
    renderAt('/host')
    await waitFor(() => expect(asked).toBe(2))
    expect(screen.queryByRole('heading', { name: 'Your account is banned' })).toBeNull()
  })
})
