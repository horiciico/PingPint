import { expect, test, type Page } from '@playwright/test'

const fits = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)

test('the toggle changes the language and the choice survives a reload', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('banner').getByRole('button', { name: 'Română' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Seară de quiz')
  await page.reload()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Seară de quiz')
})

test.describe('on a phone', () => {
  test.use({ viewport: { width: 360, height: 740 } })

  for (const language of ['Română', 'English']) {
    test(`the top bar fits in ${language}, signed out and signed in`, async ({ page }) => {
      const banner = page.getByRole('banner')
      // Only the layout is checked, so the session is faked: real logins count against the login limit.
      const user = { id: '1', name: 'Alexandra-Maria Constantinescu', email: 'a@e2e.invalid', role: 'HOST' }
      await page.route('**/api/auth/me', (route) => route.fulfill({ json: { user } }))
      await page.goto('/')
      await banner.getByRole('button', { name: language }).click()
      await expect(banner.getByRole('button', { name: language })).toHaveAttribute('aria-pressed', 'true')
      await expect(banner.getByRole('link', { name: 'PingPint' })).toBeVisible()
      await fits(page)

      await page.unroute('**/api/auth/me')
      await page.reload()
      const signUp = banner.getByRole('link', { name: language === 'Română' ? 'Creează cont' : 'Create account' })
      expect((await signUp.boundingBox())!.height).toBeLessThanOrEqual(40) // on one line
      await fits(page)
    })
  }
})
