import { expect, test } from '@playwright/test'
import { ADMIN, DISABLED, fillLogin, HOST, logIn, PASSWORD } from './accounts'

test('a new host registers, stays signed in after a reload and logs out', async ({ page, context }) => {
  await page.goto('/register')
  await page.getByLabel('Name').fill('New Host')
  await page.getByLabel('Email').fill(`  New-${Date.now()}@E2E.invalid `)
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD)
  await page.getByLabel('Confirm password').fill(PASSWORD)
  await page.getByRole('main').getByRole('button', { name: 'Create account' }).click()
  await expect(page).toHaveURL('/host')

  const [cookie] = await context.cookies()
  expect(cookie).toMatchObject({ name: 'pp_session', httpOnly: true, secure: true, sameSite: 'Lax' })

  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: 'Host dashboard' })).toBeVisible()
  await expect(page.getByRole('banner').getByText('New Host')).toBeVisible()

  await page.getByRole('banner').getByRole('button', { name: 'Log out' }).click()
  await expect(page).toHaveURL('/')
  await page.goto('/host')
  await expect(page).toHaveURL('/login')
})

test('registration explains mismatched, weak and already used details', async ({ page }) => {
  await page.goto('/register')
  const button = page.getByRole('main').getByRole('button', { name: 'Create account' })
  await page.getByLabel('Name').fill('Copy')
  await page.getByLabel('Email').fill(HOST)
  await page.getByLabel('Password', { exact: true }).fill('weakpassword')
  await page.getByLabel('Confirm password').fill('weakpasswor')
  await expect(page.getByText("The passwords don't match.")).toBeVisible()
  await expect(button).toBeDisabled()

  await page.getByLabel('Confirm password').fill('weakpassword')
  await button.click()
  await expect(page.getByText('Add at least one capital letter.')).toBeVisible()

  await page.getByLabel('Password', { exact: true }).fill(PASSWORD)
  await page.getByLabel('Confirm password').fill(PASSWORD)
  await button.click()
  await expect(page.getByRole('alert')).toContainText('already exists')
  await expect(page).toHaveURL('/register')
})

test('logging in returns to the page that was asked for', async ({ page }) => {
  await page.goto('/host/quizzes/7')
  await fillLogin(page, HOST)
  await expect(page).toHaveURL('/host/quizzes/7')
})

for (const [why, email, password] of [
  ['a wrong password', HOST, 'Wrong-Password-1'],
  ['a disabled account', DISABLED, PASSWORD],
]) {
  test(`${why} is refused`, async ({ page }) => {
    await page.goto('/login')
    await fillLogin(page, email, password)
    await expect(page.getByRole('alert')).toContainText('Wrong email or password.')
    await expect(page).toHaveURL('/login')
  })
}

test('a host is not allowed on the admin page', async ({ page }) => {
  await logIn(page, HOST)
  await page.goto('/admin')
  await expect(page.getByRole('heading', { level: 1, name: 'Not allowed' })).toBeVisible()
})

test('an admin can open the admin page', async ({ page }) => {
  await logIn(page, ADMIN)
  await page.goto('/admin')
  await expect(page.getByRole('heading', { level: 1, name: 'Admin' })).toBeVisible()
})
