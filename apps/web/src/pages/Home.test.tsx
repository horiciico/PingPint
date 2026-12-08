import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { routes } from '../routes'

afterEach(cleanup)

function renderHome() {
  const router = createMemoryRouter(routes, { initialEntries: ['/'] })
  render(<RouterProvider router={router} />)
  return router
}

describe('landing page', () => {
  it('has one main heading', () => {
    renderHome()
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(/quiz night/i)
  })

  it('joining a game opens the player page for that code, in capitals', () => {
    const router = renderHome()
    fireEvent.change(screen.getByLabelText('Game code'), { target: { value: 'abc123' } })
    fireEvent.change(screen.getByLabelText('Your name'), { target: { value: 'Ana' } })
    fireEvent.click(screen.getByRole('button', { name: /join game/i }))
    expect(router.state.location.pathname).toBe('/play/ABC123')
  })

  it('does not join without a code and a name', () => {
    const router = renderHome()
    fireEvent.click(screen.getByRole('button', { name: /join game/i }))
    expect(router.state.location.pathname).toBe('/')
    fireEvent.change(screen.getByLabelText('Game code'), { target: { value: 'abc123' } })
    fireEvent.click(screen.getByRole('button', { name: /join game/i }))
    expect(router.state.location.pathname).toBe('/')
  })

  it('offers hosts an account and a login', () => {
    renderHome()
    const main = within(screen.getByRole('main'))
    expect(main.getByRole('link', { name: 'Create account' }).getAttribute('href')).toBe('/register')
    expect(main.getByRole('link', { name: 'Log in' }).getAttribute('href')).toBe('/login')
  })
})
