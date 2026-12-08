import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { navLinks, routes } from './routes'

afterEach(cleanup)

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(<RouterProvider router={router} />)
  return router
}

describe('pages', () => {
  // The home page has its own heading; see pages/Home.test.tsx.
  it.each(navLinks.filter(({ to }) => to !== '/'))('$to shows the "$title" page', ({ to, title }) => {
    renderAt(to)
    expect(screen.getByRole('heading', { level: 1, name: title })).toBeTruthy()
  })

  it('the navigation links to every page', () => {
    renderAt('/')
    const nav = screen.getByRole('navigation')
    for (const { to, title } of navLinks) {
      expect(within(nav).getByRole('link', { name: title }).getAttribute('href')).toBe(to)
    }
  })

  it('clicking a navigation link opens that page', () => {
    const router = renderAt('/')
    fireEvent.click(within(screen.getByRole('navigation')).getByRole('link', { name: 'Host dashboard' }))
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
