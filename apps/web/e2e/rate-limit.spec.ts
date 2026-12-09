import { expect, test } from '@playwright/test'
import { fillLogin, HOST } from './accounts'

// Runs last (playwright.config.ts): afterwards, logging in is blocked for a minute.
test('too many login attempts are explained and blocked', async ({ page, request }) => {
  for (let i = 0; i < 10; i++) {
    await request.post('/api/auth/login', {
      data: { email: HOST, password: 'Wrong-Password-1' },
      // The proxy overwrites this, so it cannot be used to dodge the limit.
      headers: { 'x-forwarded-for': `203.0.113.${i}` },
    })
  }
  await page.goto('/login')
  await fillLogin(page, HOST)
  await expect(page.getByRole('alert')).toContainText('Too many login attempts')
  await expect(page.getByRole('main').getByRole('button', { name: 'Log in' })).toBeDisabled()
})
