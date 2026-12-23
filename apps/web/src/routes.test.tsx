import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { en } from './i18n/en'
import { navLinks, routes } from './routes'
import { admin, fakeApi, host, reply } from './test/fakeApi'

const forVisitors = ['/login', '/register']
beforeEach(() => {
  fakeApi(admin)
})

afterEach(cleanup)

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(<RouterProvider router={router} />)
  return router
}

describe('pages', () => {
  // The home page has its own heading; see pages/Home.test.tsx.
  it.each(navLinks.filter(({ to }) => to !== '/'))('$to shows the "$key" page', async ({ to, key }) => {
    const title = en.pages[key]
    if (forVisitors.includes(to)) fakeApi(null)
    renderAt(to)
    expect(await screen.findByRole('heading', { level: 1, name: title })).toBeTruthy()
  })

  it('the navigation links to every page an admin can use', async () => {
    renderAt('/')
    const nav = await screen.findByRole('navigation')
    await within(nav).findByRole('link', { name: 'Dashboard' })
    for (const { to, key } of navLinks.filter((l) => !forVisitors.includes(l.to))) {
      const title = en.pages[key]
      expect(within(nav).getByRole('link', { name: title }).getAttribute('href')).toBe(to)
    }
  })

  it('clicking a navigation link opens that page', async () => {
    const router = renderAt('/')
    fireEvent.click(await within(await screen.findByRole('navigation')).findByRole('link', { name: 'Host dashboard' }))
    expect(router.state.location.pathname).toBe('/host')
    expect(screen.getByRole('heading', { level: 1, name: 'Host dashboard' })).toBeTruthy()
  })

  it('shows the game code from the URL on the player and projection pages', () => {
    renderAt('/play/XYZ789')
    expect(screen.getByText('Game code: XYZ789')).toBeTruthy()
    cleanup()
    renderAt('/display/XYZ789')
    expect(screen.getByText('Game code: XYZ789')).toBeTruthy()
  })

  it('shows a not-found page for an unknown address', () => {
    renderAt('/no/such/page')
    expect(screen.getByRole('heading', { level: 1, name: 'Page not found' })).toBeTruthy()
  })
})

describe('landing page', () => {
  it('is for visitors: an admin is sent to the admin page', async () => {
    const router = renderAt('/')
    await screen.findByRole('heading', { level: 1, name: 'Dashboard' })
    expect(router.state.location.pathname).toBe('/admin')
  })

  it('is for visitors: a signed-in person is sent to the dashboard', async () => {
    fakeApi(host)
    const router = renderAt('/')
    await screen.findByRole('heading', { level: 1, name: 'Host dashboard' })
    expect(router.state.location.pathname).toBe('/host')
  })

  it('is not reachable by the logo either', async () => {
    fakeApi(host)
    const router = renderAt('/host')
    await screen.findByRole('heading', { level: 1, name: 'Host dashboard' })
    fireEvent.click(within(screen.getByRole('banner')).getByRole('link', { name: /PingPint/ }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/host'))
  })

  it('stays open for visitors', async () => {
    fakeApi(null)
    const router = renderAt('/')
    expect(await screen.findByRole('button', { name: /join game/i })).toBeTruthy()
    expect(router.state.location.pathname).toBe('/')
  })

  it('is shown again after logging out', async () => {
    fakeApi(admin, { 'POST /api/auth/logout': reply(204) })
    const router = renderAt('/host')
    await screen.findByRole('heading', { level: 1, name: 'Host dashboard' })
    fireEvent.click(within(screen.getByRole('banner')).getByRole('button', { name: 'Log out' }))
    expect(await screen.findByRole('button', { name: /join game/i })).toBeTruthy()
    expect(router.state.location.pathname).toBe('/')
  })

  it('stays on the page when logging out fails', async () => {
    fakeApi(admin, { 'POST /api/auth/logout': reply(500, { message: 'x' }) })
    const router = renderAt('/host')
    await screen.findByRole('heading', { level: 1, name: 'Host dashboard' })
    fireEvent.click(within(screen.getByRole('banner')).getByRole('button', { name: 'Log out' }))
    await screen.findByText(en.nav.logOutFailed)
    expect(router.state.location.pathname).toBe('/host')
  })
})
