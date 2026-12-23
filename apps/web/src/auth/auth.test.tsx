import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { StrictMode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createMemoryRouter, type InitialEntry } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { routes } from '../routes'
import { admin, fakeApi, host, reply } from '../test/fakeApi'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

function renderAt(path: InitialEntry, { strict = false } = {}) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  const app = <RouterProvider router={router} />
  render(strict ? <StrictMode>{app}</StrictMode> : app)
  return router
}

/** Lets the given number of seconds pass on a fake clock. */
async function wait(seconds: number) {
  for (let i = 0; i < seconds; i++) await act(() => vi.advanceTimersByTimeAsync(1000))
}

const sentBody = (fetch: ReturnType<typeof fakeApi>) => JSON.parse(fetch.mock.calls.at(-1)![1]!.body as string)

const heading = (name: string) => screen.findByRole('heading', { level: 1, name })
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })
const submit = (name: string) => within(screen.getByRole('main')).getByRole('button', { name })
const nav = () => within(screen.getByRole('navigation'))

describe('protected routes', () => {
  it.each(['/host', '/host/quizzes/1', '/host/games/1', '/host/events/1', '/host/other', '/admin', '/admin/words', '/admin/other'])(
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
    await heading('Dashboard')
  })
})

describe('navigation', () => {
  it('gives a visitor no drawer, only login and sign-up in the top bar', async () => {
    fakeApi(null)
    renderAt('/')
    const banner = within(screen.getByRole('banner'))
    expect(await banner.findByRole('link', { name: 'Log in' })).toBeTruthy()
    expect(banner.getByRole('link', { name: 'Create account' })).toBeTruthy()
    expect(screen.queryByRole('navigation')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Open menu' })).toBeNull()
  })

  it('shows a host their section, name and log out, but no admin page', async () => {
    fakeApi(host)
    renderAt('/')
    await screen.findByRole('navigation')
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
    expect(await within(screen.getByRole('banner')).findByRole('link', { name: 'Log in' })).toBeTruthy()
    expect(screen.queryByRole('navigation')).toBeNull()
    expect(router.state.location.pathname).toBe('/')
    expect(fetch).toHaveBeenCalledWith('/api/auth/logout', expect.objectContaining({ method: 'POST' }))
  })
})

describe('log in', () => {
  const fill = () => {
    type('Email or username', 'ana@example.com')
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

  it('logs in with a username, and does not offer it as the email to reset', async () => {
    const fetch = fakeApi(null, { 'POST /api/auth/login': reply(401, { code: 'wrong_credentials' }) })
    renderAt('/login')
    await heading('Log in')
    type('Email or username', 'boss')
    type('Password', 'Abcdefg1')
    fireEvent.click(submit('Log in'))
    await screen.findByRole('alert')
    expect(sentBody(fetch)).toEqual({ email: 'boss', password: 'Abcdefg1' })
    fireEvent.click(screen.getByRole('link', { name: 'Forgot your password?' }))
    await heading('Reset your password')
    expect((screen.getByLabelText('Email') as HTMLInputElement).value).toBe('')
  })

  it.each([
    ['an admin', admin, '/admin', 'Dashboard'],
    ['a host', host, '/host', 'Host dashboard'],
  ])('takes %s to their own page', async (_who, user, path, title) => {
    fakeApi(null, { 'POST /api/auth/login': reply(200, { user }) })
    const router = renderAt('/login')
    await heading('Log in')
    type('Email or username', user.email)
    type('Password', 'Abcdefg1')
    fireEvent.click(submit('Log in'))
    await heading(title)
    expect(router.state.location.pathname).toBe(path)
  })

  it('returns an admin to the page that was asked for', async () => {
    fakeApi(null, { 'POST /api/auth/login': reply(200, { user: admin }) })
    const router = renderAt('/host')
    await heading('Log in')
    type('Email or username', admin.email)
    type('Password', 'Abcdefg1')
    fireEvent.click(submit('Log in'))
    await heading('Host dashboard')
    expect(router.state.location.pathname).toBe('/host')
  })

  it('checks the fields before sending', async () => {
    const fetch = fakeApi(null)
    renderAt('/login')
    await heading('Log in')
    fireEvent.click(submit('Log in'))
    expect(await screen.findByText('Enter your email or username.')).toBeTruthy()
    expect(screen.getByText('Enter your password.')).toBeTruthy()
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('shows the server message for wrong credentials', async () => {
    fakeApi(null, { 'POST /api/auth/login': reply(401, { code: 'wrong_credentials', message: 'Wrong email or password.' }) })
    renderAt('/login')
    await heading('Log in')
    fill()
    expect((await screen.findByRole('alert')).textContent).toContain('Wrong email, username or password.')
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

  it('creates the account without sending the confirmation, then asks to check the email', async () => {
    const fetch = fakeApi(null, { 'POST /api/auth/register': reply(201, { email: 'ana@example.com' }) })
    const router = renderAt('/register')
    await heading('Create account')
    fill('Abcdefg1', 'Abcdefg1')
    fireEvent.click(button())
    expect(sentBody(fetch)).toEqual({ name: 'Ana', email: 'ana@example.com', password: 'Abcdefg1', language: 'en' })
    await heading('Check your email')
    expect(router.state.location.pathname).toBe('/check-email')
    expect(screen.getByText('ana@example.com')).toBeTruthy()
    expect(resendButton().disabled).toBe(true)
    expect(resendButton().textContent).toBe('Resend email in 30 s')
  })

  it('reports a server answer it cannot read', async () => {
    fakeApi(null, { 'POST /api/auth/register': reply(201) })
    renderAt('/register')
    await heading('Create account')
    fill('Abcdefg1', 'Abcdefg1')
    fireEvent.click(button())
    expect((await screen.findByRole('alert')).textContent).toMatch(/went wrong on our side/i)
  })

  it('explains a 429 in words about creating accounts, not logging in', async () => {
    fakeApi(null, { 'POST /api/auth/register': reply(429, { message: 'x' }, { 'retry-after': '20' }) })
    renderAt('/register')
    await heading('Create account')
    fill('Abcdefg1', 'Abcdefg1')
    fireEvent.click(button())
    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toContain('Too many attempts')
    expect(alert.textContent).toContain('Creating accounts is paused for a moment. Try again in 20 seconds.')
  })

  it('shows that the email is already used', async () => {
    fakeApi(null, {
      'POST /api/auth/register': reply(409, {
        code: 'email_taken',
        message: 'An account with this email already exists. Try logging in.',
        errorCodes: { email: 'email_used' },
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

const resendButton = () => within(screen.getByRole('main')).getByRole('button', { name: /resend|sent/i }) as HTMLButtonElement
const RESEND = 'POST /api/auth/resend-verification'

describe('check your email (DS-006)', () => {
  const justRegistered = { pathname: '/check-email', state: { email: 'ana@example.com' } }

  it('lets you resend after 30 seconds, then says older links stop working', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const fetch = fakeApi(null, { [RESEND]: reply(204) })
    renderAt(justRegistered)
    await heading('Check your email')
    await wait(29)
    expect(resendButton().textContent).toBe('Resend email in 1 s')
    await wait(1)
    expect(resendButton().disabled).toBe(false)
    fireEvent.click(resendButton())
    expect((await screen.findByRole('status')).textContent).toContain('Older links no longer work.')
    expect(sentBody(fetch)).toEqual({ email: 'ana@example.com', language: 'en' })
    expect(resendButton().textContent).toBe('Resend email in 30 s')
  })

  it('says when the email could not be sent', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    fakeApi(null, { [RESEND]: reply(500) })
    renderAt(justRegistered)
    await heading('Check your email')
    await wait(30)
    fireEvent.click(resendButton())
    expect((await screen.findByRole('alert')).textContent).toContain("We couldn't send the email.")
    expect(resendButton().disabled).toBe(false)
  })

  it('waits as long as the server says after a 429', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    fakeApi(null, { [RESEND]: reply(429, { message: 'x' }, { 'retry-after': '12' }) })
    renderAt(justRegistered)
    await heading('Check your email')
    await wait(30)
    fireEvent.click(resendButton())
    await waitFor(() => expect(resendButton().textContent).toBe('Resend email in 12 s'))
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('without a known email, explains how to get a new link', async () => {
    fakeApi(null)
    renderAt('/check-email')
    await heading('Check your email')
    expect(screen.getByText(/log in and we'll offer to send a new link/i)).toBeTruthy()
    expect(within(screen.getByRole('main')).queryByRole('button')).toBeNull()
  })
})

describe('confirm email (DS-007)', () => {
  const VERIFY = 'POST /api/auth/verify'

  it('confirms the email once, even in strict mode, takes the token out of the address bar and offers to log in', async () => {
    const fetch = fakeApi(null, { [VERIFY]: reply(200, {}) })
    const router = renderAt('/verify?token=abc', { strict: true })
    await heading('Email confirmed')
    expect(router.state.location.search).toBe('')
    const calls = fetch.mock.calls.filter(([path]) => path === '/api/auth/verify')
    expect(calls).toHaveLength(1)
    expect(JSON.parse(calls[0][1]!.body as string)).toEqual({ token: 'abc' })
    expect(within(screen.getByRole('main')).getByRole('link', { name: 'Log in' }).getAttribute('href')).toBe('/login')
  })

  it('says when the link has expired or was already used', async () => {
    fakeApi(null, { [VERIFY]: reply(400, { code: 'link_gone', message: 'This link no longer works.' }) })
    renderAt('/verify?token=abc')
    await heading('This link no longer works')
    expect(screen.getByRole('alert').textContent).toContain('It has expired or was already used.')
    expect(within(screen.getByRole('main')).getByRole('link', { name: 'Log in' })).toBeTruthy()
  })

  it('treats a link without a token as not working, without asking the server', async () => {
    const fetch = fakeApi(null)
    renderAt('/verify')
    await heading('This link no longer works')
    expect(fetch.mock.calls.filter(([path]) => path === '/api/auth/verify')).toHaveLength(0)
  })

  it('says when the server cannot be reached', async () => {
    fakeApi(null)
    renderAt('/verify?token=abc')
    await heading("We couldn't confirm your email")
    expect(screen.getByRole('alert').textContent).toMatch(/can't reach the server/i)
  })

  it('shows that it is checking', async () => {
    fakeApi(null, { [VERIFY]: reply(200, {}) })
    renderAt('/verify?token=abc')
    expect(screen.getByRole('status').textContent).toBe('Confirming your email…')
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Confirming your email…')
    await heading('Email confirmed')
  })
})

describe('log in before confirming the email', () => {
  it('explains it and resends the link to the typed email', async () => {
    const fetch = fakeApi(null, {
      'POST /api/auth/login': reply(403, { message: 'Confirm your email first.', reason: 'unverified' }),
      [RESEND]: reply(204),
    })
    renderAt('/login')
    await heading('Log in')
    type('Email or username', ' ana@example.com ')
    type('Password', 'Abcdefg1')
    fireEvent.click(submit('Log in'))
    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toContain('Confirm your email first')
    expect(alert.textContent).toContain('ana@example.com')
    fireEvent.click(within(alert).getByRole('button', { name: 'Resend email' }))
    await waitFor(() => expect(resendButton().textContent).toBe('Sent · resend in 30 s'))
    expect(sentBody(fetch)).toEqual({ email: 'ana@example.com', language: 'en' })
  })

  it('says when the new email could not be sent', async () => {
    fakeApi(null, {
      'POST /api/auth/login': reply(403, { message: 'Confirm your email first.', reason: 'unverified' }),
      [RESEND]: reply(500),
    })
    renderAt('/login')
    await heading('Log in')
    type('Email or username', 'ana@example.com')
    type('Password', 'Abcdefg1')
    fireEvent.click(submit('Log in'))
    fireEvent.click(within(await screen.findByRole('alert')).getByRole('button', { name: 'Resend email' }))
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain("We couldn't send a new email."))
  })
})

describe('reset your password (DS-008)', () => {
  const FORGOT = 'POST /api/auth/forgot-password'
  const send = () => fireEvent.click(submit('Send reset link'))

  it('opens from the login page with the typed email', async () => {
    fakeApi(null)
    const router = renderAt('/login')
    await heading('Log in')
    type('Email or username', 'ana@example.com')
    fireEvent.click(screen.getByRole('link', { name: 'Forgot your password?' }))
    await heading('Reset your password')
    expect(router.state.location.pathname).toBe('/forgot-password')
    expect((screen.getByLabelText('Email') as HTMLInputElement).value).toBe('ana@example.com')
  })

  it('sends the link, then lets you resend after a minute', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const fetch = fakeApi(null, { [FORGOT]: reply(204) })
    renderAt('/forgot-password')
    await heading('Reset your password')
    type('Email', ' ana@example.com ')
    send()
    await heading('Check your email')
    expect(sentBody(fetch)).toEqual({ email: 'ana@example.com', language: 'en' })
    expect(screen.getByText('ana@example.com')).toBeTruthy()
    expect(resendButton().textContent).toBe('Resend email in 60 s')
    await wait(60)
    fireEvent.click(resendButton())
    expect((await screen.findByRole('status')).textContent).toContain('Older links no longer work.')
  })

  it('says when the new email could not be sent', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const fetch = fakeApi(null, { [FORGOT]: reply(204) })
    renderAt({ pathname: '/forgot-password', state: { email: 'ana@example.com' } })
    await heading('Reset your password')
    send()
    await heading('Check your email')
    fetch.mockResolvedValueOnce(new Response(null, { status: 500 }))
    await wait(60)
    fireEvent.click(resendButton())
    expect((await screen.findByRole('alert')).textContent).toContain("We couldn't send the email.")
  })

  it('says when there is no account with this email', async () => {
    fakeApi(null, {
      [FORGOT]: reply(404, {
        code: 'no_account',
        message: 'There is no account with this email. Check it, or create an account.',
        errorCodes: { email: 'email_no_account' },
      }),
    })
    renderAt('/forgot-password')
    await heading('Reset your password')
    type('Email', 'nobody@example.com')
    send()
    expect((await screen.findByRole('alert')).textContent).toContain('There is no account with this email.')
    expect(screen.getByText('This email has no account.')).toBeTruthy()
  })

  it('asks you to wait after too many requests', async () => {
    fakeApi(null, { [FORGOT]: reply(429, { message: 'x' }, { 'retry-after': '42' }) })
    renderAt('/forgot-password')
    await heading('Reset your password')
    type('Email', 'ana@example.com')
    send()
    expect((await screen.findByRole('alert')).textContent).toContain('You can ask for another link in 42 seconds.')
    expect((submit('Send reset link') as HTMLButtonElement).disabled).toBe(true)
  })

  it('says "1 second" in the last second of the wait', async () => {
    fakeApi(null, { [FORGOT]: reply(429, { message: 'x' }, { 'retry-after': '1' }) })
    renderAt('/forgot-password')
    await heading('Reset your password')
    type('Email', 'ana@example.com')
    send()
    expect((await screen.findByRole('alert')).textContent).toContain('another link in 1 second.')
  })

  it('checks the email before sending', async () => {
    const fetch = fakeApi(null)
    renderAt('/forgot-password')
    await heading('Reset your password')
    send()
    expect(await screen.findByText('Enter a valid email address.')).toBeTruthy()
    expect(fetch).toHaveBeenCalledTimes(1)
  })
})

describe('choose a new password (DS-009)', () => {
  const CHECK = 'POST /api/auth/reset-password/check'
  const RESET = 'POST /api/auth/reset-password'
  const fill = (password: string, confirm = password) => {
    type('New password', password)
    type('Confirm new password', confirm)
  }
  const save = () => submit('Save new password') as HTMLButtonElement

  it('checks the link, saves the new password and offers to log in', async () => {
    const fetch = fakeApi(null, { [CHECK]: reply(200, {}), [RESET]: reply(200, {}) })
    const router = renderAt('/reset-password?token=abc')
    expect(screen.getByRole('status').textContent).toBe('Checking your link…')
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Checking your link…')
    await heading('Choose a new password')
    expect(router.state.location.search).toBe('')
    fill('Newpass12', 'Newpass1')
    expect(save().disabled).toBe(true)
    fill('Newpass12')
    fireEvent.click(save())
    await heading('Password changed')
    expect(sentBody(fetch)).toEqual({ token: 'abc', password: 'Newpass12', language: 'en' })
    expect(within(screen.getByRole('main')).getByRole('link', { name: 'Log in' }).getAttribute('href')).toBe('/login')
  })

  it('shows why the server refused the password', async () => {
    fakeApi(null, {
      [CHECK]: reply(200, {}),
      [RESET]: reply(400, {
        code: 'invalid_fields',
        message: 'Please check the highlighted fields.',
        errorCodes: { password: 'password_same' },
      }),
    })
    renderAt('/reset-password?token=abc')
    await heading('Choose a new password')
    fill('Abcdefg1')
    fireEvent.click(save())
    expect(await screen.findByText('Choose a password different from your current one.')).toBeTruthy()
  })

  it('applies the password rule before sending', async () => {
    const fetch = fakeApi(null, { [CHECK]: reply(200, {}) })
    renderAt('/reset-password?token=abc')
    await heading('Choose a new password')
    fill('weakpass1')
    fireEvent.click(save())
    expect(await screen.findByText('Add at least one capital letter.')).toBeTruthy()
    expect(fetch.mock.calls.filter(([path]) => path === '/api/auth/reset-password')).toHaveLength(0)
  })

  it.each([
    ['when it is opened', false, { [CHECK]: reply(400, { message: 'gone' }) }],
    ['when the password is saved', true, { [CHECK]: reply(200, {}), [RESET]: reply(400, { message: 'gone' }) }],
  ])('says the link no longer works %s', async (_when, saving, routes) => {
    fakeApi(null, routes)
    renderAt('/reset-password?token=abc')
    if (saving) {
      await heading('Choose a new password')
      fill('Newpass12')
      fireEvent.click(save())
    }
    await heading('This link no longer works')
    expect(screen.getByRole('alert').textContent).toContain('It has expired or was already used.')
    expect(screen.getByRole('link', { name: 'Ask for a new link' }).getAttribute('href')).toBe('/forgot-password')
  })

  it('treats a link without a token as not working, without asking the server', async () => {
    const fetch = fakeApi(null)
    renderAt('/reset-password')
    await heading('This link no longer works')
    expect(fetch.mock.calls.filter(([path]) => String(path).includes('reset-password'))).toHaveLength(0)
  })

  it('says when the server cannot be reached', async () => {
    fakeApi(null)
    renderAt('/reset-password?token=abc')
    await heading("We couldn't check your link")
    expect(screen.getByRole('alert').textContent).toMatch(/can't reach the server/i)
  })
})
