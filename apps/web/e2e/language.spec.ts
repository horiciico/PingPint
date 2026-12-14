import { expect, test, type Page } from '@playwright/test'
import { HOST, logIn } from './accounts'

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
      await logIn(page, HOST)
      const banner = page.getByRole('banner')
      await banner.getByRole('button', { name: language }).click()
      await expect(banner.getByRole('button', { name: language })).toHaveAttribute('aria-pressed', 'true')
      await expect(banner.getByRole('link', { name: 'PingPint' })).toBeVisible()
      await fits(page)
      await page.context().clearCookies()
      await page.goto('/')
      const signUp = banner.getByRole('link', { name: language === 'Română' ? 'Creează cont' : 'Create account' })
      expect((await signUp.boundingBox())!.height).toBeLessThanOrEqual(40) // on one line
      await fits(page)
    })
  }
})
