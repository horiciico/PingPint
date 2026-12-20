import type { AdminUser, AdminUsersPage } from '@pingpint/shared'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { routes } from '../routes'
import { admin, fakeApi, host, reply } from '../test/fakeApi'

const person = (n: number, extra: Partial<AdminUser> = {}): AdminUser => ({
  id: `u${n}`,
  name: `Person ${n}`,
  email: `person${n}@example.com`,
  role: 'HOST',
  createdAt: '2026-12-14T10:00:00.000Z',
  emailConfirmed: true,
  isActive: true,
  quizCount: n,
  ...extra,
})

const page = (users: AdminUser[], number = 1, pages = 3, total = 24): AdminUsersPage => ({ users, page: number, pages, total })
const first = page([person(1, { role: 'ADMIN', quizCount: 0 }), person(2, { emailConfirmed: false }), person(3, { isActive: false })])
const second = page([person(11)], 2)
const last = page([person(21)], 3)

const route = (n: number) => `GET /api/admin/users?page=${n}`

function renderAdmin() {
  const router = createMemoryRouter(routes, { initialEntries: ['/admin'] })
  render(<RouterProvider router={router} />)
  return router
}
const main = () => within(screen.getByRole('main'))
const button = (name: string) => main().getByRole('button', { name }) as HTMLButtonElement

beforeEach(() => localStorage.clear())
afterEach(cleanup)

describe('admin: users (DS-013)', () => {
  it('shows a status while the users load, under the page title', async () => {
    fakeApi(admin, { [route(1)]: reply(200, first) })
    renderAdmin()
    expect(await screen.findByRole('heading', { level: 1, name: 'Admin' })).toBeTruthy()
    expect((await main().findByRole('status')).textContent).toBe('Loading the users…')
    await main().findByRole('table')
    expect(main().queryByRole('status')).toBeNull()
  })

  it('lists the users with role, email status and quizzes, and says how many there are', async () => {
    fakeApi(admin, { [route(1)]: reply(200, first) })
    renderAdmin()
    const table = await main().findByRole('table')
    expect(within(table).getAllByRole('columnheader').map((c) => c.textContent)).toEqual([
      'Name',
      'Email',
      'Role',
      'Email status',
      'Signed up',
      'Quizzes',
    ])
    const [, ana, unconfirmed, off] = within(table).getAllByRole('row')
    expect(within(ana).getAllByRole('cell').map((c) => c.textContent)).toEqual([
      'Person 1',
      'person1@example.com',
      'Admin',
      'Confirmed',
      '14 Dec 2026',
      '0',
    ])
    expect(within(unconfirmed).getAllByRole('cell')[2].textContent).toBe('Host')
    expect(within(unconfirmed).getAllByRole('cell')[3].textContent).toBe('Not confirmed')
    expect(within(off).getAllByRole('cell')[3].textContent).toBe('Disabled')
    expect(main().getByText('24 users')).toBeTruthy()
    expect(main().getByText('Page 1 of 3')).toBeTruthy()
  })

  it('goes to the next and the previous page, and disables a button at either end', async () => {
    const fetch = fakeApi(admin, { [route(1)]: reply(200, first), [route(2)]: reply(200, second), [route(3)]: reply(200, last) })
    renderAdmin()
    await main().findByRole('table')
    expect(button('Previous').disabled).toBe(true)
    expect(button('Next').disabled).toBe(false)

    fireEvent.click(button('Next'))
    await main().findByText('Person 11')
    expect(main().getByText('Page 2 of 3')).toBeTruthy()
    expect(main().queryByText('Person 1')).toBeNull()

    fireEvent.click(button('Next'))
    await main().findByText('Person 21')
    expect(button('Next').disabled).toBe(true)

    fireEvent.click(button('Previous'))
    await main().findByText('Person 11')
    expect(fetch.mock.calls.map(([url]) => url)).toEqual([
      '/api/auth/me',
      '/api/admin/users?page=1',
      '/api/admin/users?page=2',
      '/api/admin/users?page=3',
      '/api/admin/users?page=2',
    ])
  })

  it('keeps the buttons off while a page loads', async () => {
    fakeApi(admin, { [route(1)]: reply(200, first) })
    renderAdmin()
    await main().findByRole('table')
    fireEvent.click(button('Next')) // the fake has no page 2: it fails, after the buttons were off
    expect(button('Next').disabled).toBe(true)
    expect(button('Previous').disabled).toBe(true)
    await main().findByRole('alert')
    expect(button('Next').disabled).toBe(false)
  })

  it('shows the last page when the server clamps a page that is past the end', async () => {
    fakeApi(admin, { [route(1)]: reply(200, first), [route(2)]: reply(200, last) })
    renderAdmin()
    await main().findByRole('table')
    fireEvent.click(button('Next'))
    await main().findByText('Page 3 of 3')
    expect(button('Next').disabled).toBe(true)
  })

  it('says when the users cannot be loaded, and loads them on Try again', async () => {
    fakeApi(admin)
    renderAdmin()
    expect((await main().findByRole('alert')).textContent).toMatch(/can't reach the server/i)
    expect(main().queryByRole('table')).toBeNull()
    fakeApi(admin, { [route(1)]: reply(200, first) })
    fireEvent.click(main().getByRole('button', { name: 'Try again' }))
    await main().findByRole('table')
    expect(main().queryByRole('alert')).toBeNull()
  })

  it('keeps the list and says so when the next page fails, and retries that page', async () => {
    fakeApi(admin, { [route(1)]: reply(200, first), [route(2)]: reply(500, { code: 'server_error' }) })
    renderAdmin()
    await main().findByRole('table')
    fireEvent.click(button('Next'))
    await main().findByRole('alert')
    expect(main().getByText('Person 1')).toBeTruthy()
    fakeApi(admin, { [route(2)]: reply(200, second) })
    fireEvent.click(main().getByRole('button', { name: 'Try again' }))
    await main().findByText('Person 11')
    expect(main().queryByRole('alert')).toBeNull()
  })

  it('writes the page in Romanian', async () => {
    localStorage.setItem('pp-lang', 'ro')
    fakeApi(admin, { [route(1)]: reply(200, first) })
    renderAdmin()
    const table = await main().findByRole('table')
    expect(within(table).getAllByRole('columnheader').map((c) => c.textContent)).toEqual([
      'Nume',
      'Email',
      'Rol',
      'Stare email',
      'Înscris la',
      'Quiz-uri',
    ])
    expect(main().getByText('24 de utilizatori')).toBeTruthy()
    expect(main().getByText('Pagina 1 din 3')).toBeTruthy()
    expect(button('Înapoi').disabled).toBe(true)
  })

  it.each([
    ['an answer', (settle: (res: Response) => void) => settle(new Response(JSON.stringify(first)))],
    ['an error', (settle: (res: Response) => void) => settle(new Response('{}', { status: 500 }))],
  ])('ignores %s that arrives after the page was left', async (_what, answer) => {
    let settle!: (res: Response) => void
    vi.stubGlobal(
      'fetch',
      vi.fn(async (path: string) => {
        if (path === '/api/auth/me') return new Response(JSON.stringify({ user: admin }))
        if (path.startsWith('/api/admin/')) return new Promise<Response>((resolve) => (settle = resolve))
        return new Response(JSON.stringify({ quizzes: [] })) // the dashboard, once the page is left
      }),
    )
    const router = renderAdmin()
    await main().findByText('Loading the users…')
    await router.navigate('/host')
    await screen.findByRole('heading', { level: 1, name: 'Host dashboard' })
    answer(settle)
    await new Promise((resolve) => setTimeout(resolve, 50)) // the late answer is read and dropped
    expect(screen.queryByRole('table')).toBeNull()
  })

  it('is not for a host', async () => {
    const fetch = fakeApi(host)
    renderAdmin()
    await screen.findByRole('heading', { level: 1, name: 'Not allowed' })
    await waitFor(() => expect(fetch.mock.calls.map(([url]) => url)).toEqual(['/api/auth/me']))
  })
})
