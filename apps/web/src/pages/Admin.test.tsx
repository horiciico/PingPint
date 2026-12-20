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
  isEnvAdmin: false,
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
      'Action',
    ])
    const [, ana, unconfirmed, off] = within(table).getAllByRole('row')
    expect(within(ana).getAllByRole('cell').map((c) => c.textContent)).toEqual([
      'Person 1',
      'person1@example.com',
      'Admin',
      'Confirmed',
      '14 Dec 2026',
      '0',
      'Make host',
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
      'Acțiune',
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

  it("links the number of quizzes to the user's quizzes, and leaves a zero as text", async () => {
    fakeApi(admin, { [route(1)]: reply(200, first) })
    renderAdmin()
    const table = await main().findByRole('table')
    const [, none, two] = within(table).getAllByRole('row')
    expect(within(none).queryByRole('link')).toBeNull()
    expect(within(two).getByRole('link', { name: '2' }).getAttribute('href')).toBe('/admin/users/u2')
  })

  describe('roles', () => {
    const ME = admin.id // the signed-in admin of the fake API
    const ROLE = (id: string) => `PUT /api/admin/users/${id}/role`
    const everyone = page([
      person(1, { id: ME, role: 'ADMIN', name: 'Radu' }),
      person(2, { role: 'ADMIN', isEnvAdmin: true }),
      person(3, { role: 'ADMIN' }),
      person(4),
      person(5, { emailConfirmed: false }),
      person(6, { isActive: false }),
    ])
    const row = (name: string) => within(main().getByText(name).closest('tr') as HTMLElement)
    const dialog = () => within(screen.getByRole('dialog'))

    async function open(routes: Parameters<typeof fakeApi>[1] = {}) {
      const fetch = fakeApi(admin, { [route(1)]: reply(200, everyone), ...routes })
      renderAdmin()
      await main().findByRole('table')
      return fetch
    }

    it('shows why a row has no button, and a button on the others', async () => {
      await open()
      expect(row('Radu').getByText("That's you")).toBeTruthy()
      expect(row('Person 2').getByText('Set in the server settings')).toBeTruthy()
      expect(row('Person 5').getByText('Email not confirmed')).toBeTruthy()
      for (const locked of ['Radu', 'Person 2', 'Person 5']) expect(row(locked).queryByRole('button')).toBeNull()
      expect(row('Person 3').getByRole('button', { name: 'Make host' })).toBeTruthy()
      expect(row('Person 4').getByRole('button', { name: 'Make admin' })).toBeTruthy()
      expect(row('Person 6').getByRole('button', { name: 'Make admin' })).toBeTruthy() // switched off, but confirmed
    })

    it('asks first, and Cancel changes nothing', async () => {
      const fetch = await open()
      fireEvent.click(row('Person 4').getByRole('button', { name: 'Make admin' }))
      expect(screen.getByRole('heading', { name: 'Make Person 4 an admin?' })).toBeTruthy()
      expect(screen.getByRole('dialog').textContent).toContain('Only do this for someone you trust.')
      fireEvent.click(dialog().getByRole('button', { name: 'Cancel' }))
      expect(screen.queryByRole('dialog')).toBeNull()
      expect(fetch.mock.calls.some(([, init]) => init?.method === 'PUT')).toBe(false)
    })

    it('makes a host an admin, and shows the row as it now is', async () => {
      const done = person(4, { role: 'ADMIN' })
      const fetch = await open({ [ROLE('u4')]: reply(200, { user: done }) })
      fireEvent.click(row('Person 4').getByRole('button', { name: 'Make admin' }))
      fireEvent.click(dialog().getByRole('button', { name: 'Make admin' }))
      await row('Person 4').findByRole('button', { name: 'Make host' })
      expect(screen.queryByRole('dialog')).toBeNull()
      expect(row('Person 4').getByText('Admin')).toBeTruthy()
      const [url, init] = fetch.mock.calls.at(-1)!
      expect([url, init!.method, JSON.parse(init!.body as string)]).toEqual(['/api/admin/users/u4/role', 'PUT', { role: 'ADMIN' }])
    })

    it('makes an admin a host', async () => {
      const fetch = await open({ [ROLE('u3')]: reply(200, { user: person(3) }) })
      fireEvent.click(row('Person 3').getByRole('button', { name: 'Make host' }))
      expect(screen.getByRole('heading', { name: 'Make Person 3 a host?' })).toBeTruthy()
      expect(screen.getByRole('dialog').textContent).toContain('They lose access to the admin page.')
      fireEvent.click(dialog().getByRole('button', { name: 'Make host' }))
      await row('Person 3').findByRole('button', { name: 'Make admin' })
      expect(JSON.parse(fetch.mock.calls.at(-1)![1]!.body as string)).toEqual({ role: 'HOST' })
    })

    it('keeps the button off while the change is saved', async () => {
      let settle!: (res: Response) => void
      const fetch = await open()
      const real = fetch.getMockImplementation()!
      fetch.mockImplementation(async (path: string, init?: RequestInit) =>
        init?.method === 'PUT' ? new Promise<Response>((resolve) => (settle = resolve)) : real(path, init),
      )
      fireEvent.click(row('Person 4').getByRole('button', { name: 'Make admin' }))
      fireEvent.click(dialog().getByRole('button', { name: 'Make admin' }))
      await waitFor(() => expect((row('Person 4').getByRole('button', { name: 'Make admin' }) as HTMLButtonElement).disabled).toBe(true))
      settle(new Response(JSON.stringify({ user: person(4, { role: 'ADMIN' }) })))
      await row('Person 4').findByRole('button', { name: 'Make host' })
    })

    it('says what the server refused, leaves the row as it was, and forgets the message on the next try', async () => {
      await open({ [ROLE('u4')]: reply(409, { code: 'user_not_confirmed' }) })
      fireEvent.click(row('Person 4').getByRole('button', { name: 'Make admin' }))
      fireEvent.click(dialog().getByRole('button', { name: 'Make admin' }))
      expect((await main().findByRole('alert')).textContent).toContain('has not confirmed their email')
      expect(main().queryByRole('button', { name: 'Try again' })).toBeNull()
      expect(row('Person 4').getByRole('button', { name: 'Make admin' })).toBeTruthy()
      fakeApi(admin, { [route(1)]: reply(200, everyone), [ROLE('u4')]: reply(200, { user: person(4, { role: 'ADMIN' }) }) })
      fireEvent.click(row('Person 4').getByRole('button', { name: 'Make admin' }))
      expect(main().queryByRole('alert')).toBeNull()
    })

    it('asks and answers in Romanian', async () => {
      localStorage.setItem('pp-lang', 'ro')
      await open({ [ROLE('u4')]: reply(200, { user: person(4, { role: 'ADMIN' }) }) })
      expect(row('Radu').getByText('Tu ești')).toBeTruthy()
      expect(row('Person 2').getByText('Setat în setările serverului')).toBeTruthy()
      expect(row('Person 5').getByText('Email neconfirmat')).toBeTruthy()
      fireEvent.click(row('Person 4').getByRole('button', { name: 'Fă admin' }))
      expect(screen.getByRole('heading', { name: 'Faci din Person 4 un admin?' })).toBeTruthy()
      fireEvent.click(dialog().getByRole('button', { name: 'Anulează' }))
      fireEvent.click(row('Person 3').getByRole('button', { name: 'Fă gazdă' }))
      expect(screen.getByRole('heading', { name: 'Faci din Person 3 o gazdă?' })).toBeTruthy()
    })
  })

  it('is not for a host', async () => {
    const fetch = fakeApi(host)
    renderAdmin()
    await screen.findByRole('heading', { level: 1, name: 'Not allowed' })
    await waitFor(() => expect(fetch.mock.calls.map(([url]) => url)).toEqual(['/api/auth/me']))
  })
})
