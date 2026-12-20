import { expect, type APIRequestContext, type BrowserContext, type Page } from '@playwright/test'

// Created by apps/server/e2e/seed.ts.
export const PASSWORD = 'E2e-Password-1'
export const HOST = 'host@e2e.invalid'
export const ADMIN = 'admin@e2e.invalid'
export const ADMIN_USERNAME = 'e2e-admin' // from E2E_ENV in scripts/test-runner.mjs, like the admin itself
export const DISABLED = 'disabled@e2e.invalid'
export const UNCONFIRMED = 'unconfirmed@e2e.invalid'
export const FORGETFUL = 'forgetful@e2e.invalid'

// Mailpit catches the server's emails in the test stack (docker-compose.e2e.yml).
const MAILPIT = process.env.MAILPIT_URL ?? 'http://mailpit:8025'

/** Waits for the newest email to `to` and returns its confirmation (or reset) link. */
export async function linkFromEmail(request: APIRequestContext, to: string, page: 'verify' | 'reset-password' = 'verify'): Promise<string> {
  let link = ''
  await expect
    .poll(
      async () => {
        const search = await request.get(`${MAILPIT}/api/v1/search`, { params: { query: `to:"${to}"` } })
        const { messages } = (await search.json()) as { messages: { ID: string }[] }
        if (!messages.length) return ''
        const message = await request.get(`${MAILPIT}/api/v1/message/${messages[0].ID}`)
        const { Text } = (await message.json()) as { Text: string }
        link = new RegExp(`https?://\\S+/${page}\\?token=[\\w-]+`).exec(Text)?.[0] ?? ''
        return link
      },
      { message: `an email with a link to ${to}`, timeout: 10_000 },
    )
    .not.toBe('')
  return link
}

export async function fillLogin(page: Page, email: string, password = PASSWORD) {
  await page.getByLabel('Email or username').fill(email)
  await page.getByLabel('Password').fill(password)
  await page.getByRole('main').getByRole('button', { name: 'Log in' }).click()
}

// Sessions of earlier logins in this worker. The server allows 10 login attempts a minute for the
// whole suite, so a test that only needs a signed-in host takes one over instead of logging in again.
const sessions = new Map<string, Awaited<ReturnType<BrowserContext['storageState']>>>()

export async function logIn(page: Page, email: string) {
  await page.goto('/login')
  await fillLogin(page, email)
  await expect(page.getByRole('heading', { level: 1, name: email === ADMIN ? 'Admin' : 'Host dashboard' })).toBeVisible()
  sessions.set(email, await page.context().storageState())
}

/** Signed in as `email` on the dashboard: with the session of an earlier login if there is one, else by logging in. */
export async function resumeSession(page: Page, email: string) {
  const session = sessions.get(email)
  if (!session) return logIn(page, email)
  await page.context().addCookies(session.cookies)
  await page.goto('/host')
  await expect(page.getByRole('heading', { level: 1, name: 'Host dashboard' })).toBeVisible()
}
