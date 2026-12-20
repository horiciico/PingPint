import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { routes } from '../routes'
import { fakeApi, host, reply } from '../test/fakeApi'
import { en } from './en'
import { useI18n } from './context'
import { pickLanguage } from './language'
import { ro } from './ro'

const speaks = (...languages: string[]) => vi.spyOn(navigator, 'languages', 'get').mockReturnValue(languages)

function renderAt(path: string) {
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />)
}
const heading = (name: string) => screen.findByRole('heading', { level: 1, name })

beforeEach(() => localStorage.clear())
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('which language (D-029)', () => {
  it.each([
    [null, ['ro-RO', 'en-US'], 'ro'],
    [null, ['en-GB'], 'en'],
    [null, ['fr-FR', 'EN-us', 'ro'], 'en'],
    [null, ['fr-FR', 'de'], 'ro'],
    [null, [], 'ro'],
    [null, ['rom'], 'ro'],
    ['en', ['ro-RO'], 'en'],
    ['ro', ['en-US'], 'ro'],
    ['fr', ['en-US'], 'en'],
  ])('saved %s with browser languages %j gives %s', (saved, preferred, expected) => {
    expect(pickLanguage(saved, preferred)).toBe(expected)
  })

  it('counts seconds the Romanian way', () => {
    expect(ro.seconds(1)).toBe('1 secundă')
    expect(ro.seconds(2)).toBe('2 secunde')
    expect(ro.seconds(19)).toBe('19 secunde')
    expect(ro.seconds(20)).toBe('20 de secunde')
    expect(ro.seconds(101)).toBe('101 secunde')
  })
})

/** Every text of a language by its path, with functions called so their argument shows. */
function texts(value: unknown, path = ''): [string, string][] {
  if (typeof value === 'string') return [[path, value]]
  if (typeof value === 'function') return [[path, (value as (n: number) => string)(7)]]
  return Object.entries(value as object).flatMap(([key, inner]) => texts(inner, `${path}.${key}`))
}

describe('the two languages', () => {
  it('hold the same texts, none empty, and keep the values put into them', () => {
    const romanian = new Map(texts(ro))
    expect([...romanian.keys()]).toEqual(texts(en).map(([path]) => path))
    for (const [path, english] of texts(en)) {
      expect(romanian.get(path), path).toBeTruthy()
      expect(romanian.get(path)!.includes('7'), path).toBe(english.includes('7'))
    }
  })
})

describe('screens in Romanian', () => {
  beforeEach(() => void speaks('ro-RO'))

  it.each([
    ['/play/ABC123', 'Jocul jucătorului'],
    ['/display/ABC123', 'Ecranul de proiecție'],
    ['/login', 'Intră în cont'],
    ['/register', 'Creează cont'],
    ['/check-email', 'Verifică-ți emailul'],
    ['/verify', 'Acest link nu mai funcționează'],
    ['/forgot-password', 'Resetează parola'],
    ['/reset-password', 'Acest link nu mai funcționează'],
    ['/no/such/page', 'Pagina nu a fost găsită'],
  ])('%s', async (path, title) => {
    fakeApi(null)
    renderAt(path)
    expect(await heading(title)).toBeTruthy()
    expect(document.documentElement.lang).toBe('ro')
  })

  it.each([
    ['/host', 'Panoul gazdei'],
    ['/host/quizzes/1', 'Editor de quiz'],
    ['/host/games/1', 'Controlul jocului'],
    ['/host/events/1', 'Rezultatele evenimentului'],
    ['/admin', 'Nu ai acces'],
  ])('%s, signed in', async (path, title) => {
    fakeApi(host)
    renderAt(path)
    expect(await heading(title)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Deschide meniul' })).toBeTruthy()
  })

  it('translates a server error from its code, not its English message', async () => {
    fakeApi(null, {
      'POST /api/auth/login': reply(401, { code: 'wrong_credentials', message: 'Wrong email or password.' }),
    })
    renderAt('/login')
    await heading('Intră în cont')
    fireEvent.change(screen.getByLabelText('Email sau nume de utilizator'), { target: { value: 'ana@example.com' } })
    fireEvent.change(screen.getByLabelText('Parolă'), { target: { value: 'Abcdefg1' } })
    fireEvent.click(within(screen.getByRole('main')).getByRole('button', { name: 'Intră în cont' }))
    expect(await screen.findByText('Email, nume de utilizator sau parolă greșită.')).toBeTruthy()
    expect(screen.queryByText('Wrong email, username or password.')).toBeNull()
  })

  it('shows a general message for an error code it does not know', async () => {
    fakeApi(null, { 'POST /api/auth/login': reply(400, { code: 'FST_ERR_SOMETHING', message: 'Body is not valid JSON' }) })
    renderAt('/login')
    await heading('Intră în cont')
    fireEvent.change(screen.getByLabelText('Email sau nume de utilizator'), { target: { value: 'ana@example.com' } })
    fireEvent.change(screen.getByLabelText('Parolă'), { target: { value: 'Abcdefg1' } })
    fireEvent.click(within(screen.getByRole('main')).getByRole('button', { name: 'Intră în cont' }))
    expect(await screen.findByText('Ceva nu a mers bine la noi. Încearcă din nou.')).toBeTruthy()
  })
})

it('a screen outside the language provider is a clear error', () => {
  function Lost() {
    useI18n()
    return null
  }
  vi.spyOn(console, 'error').mockImplementation(() => {})
  expect(() => render(<Lost />)).toThrow('useI18n needs a LanguageProvider')
})

describe('the language toggle (DS-010)', () => {
  const option = (name: 'Română' | 'English') => within(screen.getByRole('banner')).getByRole('button', { name })
  const pressed = (name: 'Română' | 'English') => option(name).getAttribute('aria-pressed')

  beforeEach(() => void speaks('en-US'))

  it.each([
    ['a visitor', null],
    ['a signed-in host', host],
  ])('is in the top bar for %s, left of the theme button', async (_who, user) => {
    fakeApi(user)
    renderAt('/')
    await within(screen.getByRole('banner')).findByText(user ? 'Ana' : 'Log in')
    expect([pressed('English'), pressed('Română')]).toEqual(['true', 'false'])
    const theme = screen.getByRole('button', { name: 'Switch light or dark theme' })
    expect(option('English').closest('[role="group"]')!.nextElementSibling).toBe(theme)
  })

  it('switches the whole screen, the errors on it too, and remembers the choice', async () => {
    fakeApi(null, { 'POST /api/auth/login': reply(401, { code: 'wrong_credentials' }) })
    renderAt('/login')
    await heading('Log in')
    fireEvent.change(screen.getByLabelText('Email or username'), { target: { value: 'ana@example.com' } })
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Abcdefg1' } })
    fireEvent.click(within(screen.getByRole('main')).getByRole('button', { name: 'Log in' }))
    await screen.findByText('Wrong email, username or password.')

    fireEvent.click(option('Română'))
    expect(await heading('Intră în cont')).toBeTruthy()
    expect(screen.getByText('Email, nume de utilizator sau parolă greșită.')).toBeTruthy()
    expect((screen.getByLabelText('Email sau nume de utilizator') as HTMLInputElement).value).toBe('ana@example.com')
    expect(document.documentElement.lang).toBe('ro')
    expect(localStorage.getItem('pp-lang')).toBe('ro')

    cleanup()
    renderAt('/login')
    expect(await heading('Intră în cont')).toBeTruthy()
    fireEvent.click(option('English'))
    expect(await heading('Log in')).toBeTruthy()
    expect(localStorage.getItem('pp-lang')).toBe('en')
  })

  it('still switches when the browser blocks storage', async () => {
    fakeApi(null)
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    renderAt('/login')
    await heading('Log in')
    fireEvent.click(option('Română'))
    expect(await heading('Intră în cont')).toBeTruthy()
  })
})

it('asks for emails in the language on screen, also after switching (D-029)', async () => {
  speaks('en-US')
  const fetch = fakeApi(null, { 'POST /api/auth/forgot-password': reply(204) })
  renderAt('/forgot-password')
  await heading('Reset your password')
  fireEvent.click(within(screen.getByRole('banner')).getByRole('button', { name: 'Română' }))
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'ana@example.com' } })
  fireEvent.click(within(screen.getByRole('main')).getByRole('button', { name: 'Trimite linkul' }))
  await heading('Verifică-ți emailul')
  expect(JSON.parse(fetch.mock.calls.at(-1)![1]!.body as string)).toEqual({ email: 'ana@example.com', language: 'ro' })
})

