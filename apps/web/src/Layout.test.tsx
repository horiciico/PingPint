import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { routes } from './routes'
import { admin, fakeApi } from './test/fakeApi'

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(<RouterProvider router={router} />)
  return router
}

beforeEach(() => {
  fakeApi(admin)
  localStorage.clear()
  delete document.documentElement.dataset.theme
})
afterEach(cleanup)

const menuButton = () => screen.getByRole('button', { name: 'Open menu' })

/** The drawer appears once the server has said who is signed in. */
async function renderSignedIn(path: string) {
  const router = renderAt(path)
  await screen.findByRole('button', { name: 'Open menu' })
  return router
}

describe('left navigation drawer', () => {
  it('is closed at first', async () => {
    await renderSignedIn('/host')
    expect(menuButton().getAttribute('aria-expanded')).toBe('false')
  })

  it('the menu button opens it', async () => {
    await renderSignedIn('/host')
    fireEvent.click(menuButton())
    expect(menuButton().getAttribute('aria-expanded')).toBe('true')
  })

  it('the close button closes it', async () => {
    await renderSignedIn('/host')
    fireEvent.click(menuButton())
    fireEvent.click(within(screen.getByRole('navigation')).getByRole('button', { name: 'Close menu' }))
    expect(menuButton().getAttribute('aria-expanded')).toBe('false')
  })

  it('Escape closes it', async () => {
    await renderSignedIn('/host')
    fireEvent.click(menuButton())
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(menuButton().getAttribute('aria-expanded')).toBe('false')
  })

  it('a click outside it closes it', async () => {
    await renderSignedIn('/host')
    fireEvent.click(menuButton())
    fireEvent.click(document.querySelector('.nav-scrim')!)
    expect(menuButton().getAttribute('aria-expanded')).toBe('false')
  })

  it('choosing a page closes it', async () => {
    const router = await renderSignedIn('/')
    fireEvent.click(menuButton())
    fireEvent.click(await within(screen.getByRole('navigation')).findByRole('link', { name: 'Dashboard' }))
    expect(router.state.location.pathname).toBe('/admin')
    expect(menuButton().getAttribute('aria-expanded')).toBe('false')
  })
})

describe('theme', () => {
  const toggle = () => screen.getAllByRole('button', { name: 'Switch light or dark theme' })[0]

  it('is dark by default', () => {
    renderAt('/')
    expect(document.documentElement.dataset.theme).toBe('dark')
  })

  it('switches between dark and light and remembers the choice', () => {
    renderAt('/')
    fireEvent.click(toggle())
    expect(document.documentElement.dataset.theme).toBe('light')
    expect(localStorage.getItem('pp-theme')).toBe('light')
    fireEvent.click(toggle())
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(localStorage.getItem('pp-theme')).toBe('dark')
  })

  it('uses the remembered theme', () => {
    localStorage.setItem('pp-theme', 'light')
    renderAt('/')
    expect(document.documentElement.dataset.theme).toBe('light')
  })
})
