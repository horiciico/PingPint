import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { routes } from '../routes'
import { admin, fakeApi, host, reply } from '../test/fakeApi'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(<RouterProvider router={router} />)
  return router
}

const heading = (name: string) => screen.findByRole('heading', { level: 1, name })
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })
const submit = (name: string) => within(screen.getByRole('main')).getByRole('button', { name })
const nav = () => within(screen.getByRole('navigation'))

describe('protected routes', () => {
  it.each(['/host', '/host/quizzes/1', '/host/games/1', '/host/events/1', '/host/other', '/admin', '/admin/other'])(
    '%s sends a visitor to the login page',
    async (path) => {
      fakeApi(null)
      const router = renderAt(path)
      await heading('Log in')
      expect(router.state.location.pathname).toBe('/login')
    },
  )

  it.each(['/', '/play/ABC123', '/display/ABC123'])('%s needs no login', async (path) => {
    fakeApi(null)
    const router = renderAt(path)
    await screen.findAllByRole('link', { name: 'Log in' })
    expect(router.state.location.pathname).toBe(path)
  })

  it('keeps a logged-in host on the page after a reload', async () => {
    fakeApi(host)
    const router = renderAt('/host')
    await heading('Host dashboard')
    expect(router.state.location.pathname).toBe('/host')
  })

  it('does not let a host into the admin page', async () => {
    fakeApi(host)
    renderAt('/admin')
    await heading('Not allowed')
  })

  it('lets an admin into the admin page', async () => {
    fakeApi(admin)
    renderAt('/admin')
    await heading('Admin')
  })
})

describe('navigation', () => {
  it('hides the host and admin sections and offers login to a visitor', async () => {
    fakeApi(null)
    renderAt('/')
    expect(await nav().findByRole('link', { name: 'Log in' })).toBeTruthy()
    expect(nav().queryByRole('link', { name: 'Host dashboard' })).toBeNull()
    expect(nav().queryByRole('link', { name: 'Admin' })).toBeNull()
  })

  it('shows a host their section, name and log out, but no admin page', async () => {
    fakeApi(host)
    renderAt('/')
    expect(await nav().findByRole('link', { name: 'Host dashboard' })).toBeTruthy()
    expect(nav().queryByRole('link', { name: 'Admin' })).toBeNull()
    expect(screen.queryByRole('link', { name: 'Log in' })?.closest('header')).toBeFalsy()
    expect(within(screen.getByRole('banner')).getByText('Ana')).toBeTruthy()
    expect(nav().getByRole('button', { name: 'Log out' })).toBeTruthy()
  })

  it('logging out returns to the home page as a visitor', async () => {
    const fetch = fakeApi(host, { 'POST /api/auth/logout': reply(204) })
    const router = renderAt('/host')
    await heading('Host dashboard')
    fireEvent.click(within(screen.getByRole('banner')).getByRole('button', { name: 'Log out' }))
    expect(await nav().findByRole('link', { name: 'Log in' })).toBeTruthy()
    expect(router.state.location.pathname).toBe('/')
    expect(fetch).toHaveBeenCalledWith('/api/auth/logout', expect.objectContaining({ method: 'POST' }))
  })
})

describe('log in', () => {
  const fill = () => {
    type('Email', 'ana@example.com')
    type('Password', 'Abcdefg1')
    fireEvent.click(submit('Log in'))
  }

  it('returns to the page that was asked for', async () => {
    fakeApi(null, { 'POST /api/auth/login': reply(200, { user: host }) })
    const router = renderAt('/host/quizzes/7')
    await heading('Log in')
    fill()
    await heading('Quiz editor')
    expect(router.state.location.pathname).toBe('/host/quizzes/7')
  })

  it('checks the fields before sending', async () => {
    const fetch = fakeApi(null)
    renderAt('/login')
    await heading('Log in')
    fireEvent.click(submit('Log in'))
    expect(await screen.findByText('Enter a valid email address.')).toBeTruthy()
    expect(screen.getByText('Enter your password.')).toBeTruthy()
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('shows the server message for wrong credentials', async () => {
    fakeApi(null, { 'POST /api/auth/login': reply(401, { message: 'Wrong email or password.' }) })
    renderAt('/login')
    await heading('Log in')
    fill()
    expect((await screen.findByRole('alert')).textContent).toContain('Wrong email or password.')
  })

  it('explains a 429, counts down and blocks the button until then', async () => {
    fakeApi(null, { 'POST /api/auth/login': reply(429, { message: 'x' }, { 'retry-after': '1' }) })
    renderAt('/login')
    await heading('Log in')
    fill()
    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toContain('Too many login attempts')
    expect(alert.textContent).toContain('security')
    expect(alert.textContent).toContain('1 second.')
    expect((submit('Log in') as HTMLButtonElement).disabled).toBe(true)
    await waitFor(() => expect((submit('Log in') as HTMLButtonElement).disabled).toBe(false), { timeout: 2500 })
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('says so when the server cannot be reached', async () => {
    fakeApi(null)
    renderAt('/login')
    await heading('Log in')
    fill()
    expect((await screen.findByRole('alert')).textContent).toMatch(/can't reach the server/i)
  })
})

describe('create account', () => {
  const fill = (password: string, confirm: string) => {
    type('Name', 'Ana')
    type('Email', 'ana@example.com')
    type('Password', password)
    type('Confirm password', confirm)
  }
  const button = () => submit('Create account') as HTMLButtonElement

  it('only lets you continue when both passwords match exactly', async () => {
    fakeApi(null)
    renderAt('/register')
    await heading('Create account')
    fill('Abcdefg1', 'Abcdefg')
    expect(button().disabled).toBe(true)
    expect(screen.getByText("The passwords don't match.")).toBeTruthy()
    type('Confirm password', 'abcdefg1')
    expect(button().disabled).toBe(true)
    type('Confirm password', 'Abcdefg1 ')
    expect(button().disabled).toBe(true)
    type('Confirm password', 'Abcdefg1')
    expect(button().disabled).toBe(false)
    expect(screen.queryByText("The passwords don't match.")).toBeNull()
  })

  it('applies the password rule', async () => {
    const fetch = fakeApi(null)
    renderAt('/register')
    await heading('Create account')
    fill('abcdefg1', 'abcdefg1')
    fireEvent.click(button())
    expect(await screen.findByText('Add at least one capital letter.')).toBeTruthy()
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('creates the account without sending the confirmation, then opens the dashboard', async () => {
    const fetch = fakeApi(null, { 'POST /api/auth/register': reply(201, { user: host }) })
    const router = renderAt('/register')
    await heading('Create account')
    fill('Abcdefg1', 'Abcdefg1')
    fireEvent.click(button())
    await heading('Host dashboard')
    expect(router.state.location.pathname).toBe('/host')
    const sent = JSON.parse(fetch.mock.calls.at(-1)![1]!.body as string)
    expect(sent).toEqual({ name: 'Ana', email: 'ana@example.com', password: 'Abcdefg1' })
  })

  it('shows that the email is already used', async () => {
    fakeApi(null, {
      'POST /api/auth/register': reply(409, {
        message: 'An account with this email already exists. Try logging in.',
        errors: { email: 'This email is already used.' },
      }),
    })
    renderAt('/register')
    await heading('Create account')
    fill('Abcdefg1', 'Abcdefg1')
    fireEvent.click(button())
    expect(await screen.findByText('This email is already used.')).toBeTruthy()
    expect(screen.getByRole('alert').textContent).toContain('already exists')
  })
})
