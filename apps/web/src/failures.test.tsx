import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { useAuth } from './auth/context'
import { routes } from './routes'
import { fakeApi, host, reply } from './test/fakeApi'

beforeEach(() => {
  localStorage.clear()
  delete document.documentElement.dataset.theme
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function renderAt(path: string) {
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />)
}
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })
const heading = (name: string) => screen.findByRole('heading', { level: 1, name })
const submit = () => within(screen.getByRole('main')).getByRole('button')

describe('the app', () => {
  it('starts on the page in the address bar', async () => {
    fakeApi(null)
    window.history.pushState({}, '', '/login')
    const { App } = await import('./App') // it reads the address when loaded
    render(<App />)
    expect(await heading('Log in')).toBeTruthy()
  })

  it('refuses to read the login state outside its provider', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const Orphan = () => <>{useAuth().user?.name}</>
    expect(() => render(<Orphan />)).toThrow('useAuth needs an AuthProvider')
  })
})

describe('theme', () => {
  it('follows a system that prefers light', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    fakeApi(null)
    renderAt('/')
    expect(document.documentElement.dataset.theme).toBe('light')
  })

  it('still switches when the browser blocks storage', () => {
    const blocked = () => {
      throw new Error('blocked')
    }
    vi.stubGlobal('localStorage', { getItem: blocked, setItem: blocked, clear: () => {} })
    fakeApi(null)
    renderAt('/')
    expect(document.documentElement.dataset.theme).toBe('dark')
    fireEvent.click(screen.getByRole('button', { name: 'Switch light or dark theme' }))
    expect(document.documentElement.dataset.theme).toBe('light')
  })
})

describe('server trouble', () => {
  const logIn = async () => {
    renderAt('/login')
    await heading('Log in')
    type('Email or username', 'ana@example.com')
    type('Password', 'Abcdefg1')
    fireEvent.click(submit())
    return screen.findByRole('alert')
  }

  it('keeps you signed in and says so when logging out fails', async () => {
    fakeApi(host, { 'POST /api/auth/logout': reply(500) })
    renderAt('/')
    fireEvent.click(await within(screen.getByRole('banner')).findByRole('button', { name: 'Log out' }))
    expect((await screen.findByRole('alert')).textContent).toContain("Couldn't log out")
    expect(within(screen.getByRole('banner')).getByText('Ana')).toBeTruthy()
  })

  it('shows a general message for an error without details', async () => {
    fakeApi(null, { 'POST /api/auth/login': reply(500) })
    expect((await logIn()).textContent).toContain('Something went wrong')
  })

  it('shows a general message for a success that is not the expected answer', async () => {
    // For example a proxy that answers with a web page.
    fakeApi(null, { 'POST /api/auth/login': reply(200) })
    expect((await logIn()).textContent).toContain('Something went wrong')
    expect((submit() as HTMLButtonElement).disabled).toBe(false)
  })

  it('waits a minute when a 429 does not say how long', async () => {
    fakeApi(null, { 'POST /api/auth/login': reply(429) })
    expect((await logIn()).textContent).toContain('60 seconds')
  })
})

describe('create account', () => {
  it('does not send when Enter is pressed while the passwords differ', async () => {
    const fetch = fakeApi(null)
    renderAt('/register')
    await heading('Create account')
    type('Password', 'Abcdefg1')
    type('Confirm password', 'Abcdefg2')
    fireEvent.submit(screen.getByLabelText('Password').closest('form')!)
    expect(fetch).toHaveBeenCalledTimes(1) // only "who am I?"
  })

  it('asks for a name and a valid email', async () => {
    const fetch = fakeApi(null)
    renderAt('/register')
    await heading('Create account')
    type('Name', '   ')
    type('Email', 'ana')
    type('Password', 'Abcdefg1')
    type('Confirm password', 'Abcdefg1')
    fireEvent.click(submit())
    expect(await screen.findByText('Enter your name.')).toBeTruthy()
    expect(screen.getByText('Enter a valid email address.')).toBeTruthy()
    expect(fetch).toHaveBeenCalledTimes(1)
  })
})
