import { expect, test } from '@playwright/test'

test('the landing page offers joining and hosting', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Quiz night')
  await expect(page.getByRole('button', { name: 'Join game' })).toBeVisible()
  await expect(page.getByRole('main').getByRole('link', { name: 'Create account' })).toBeVisible()
})

test('a player reaches the game page without an account', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('Game code').fill('abc123')
  await page.getByLabel('Your name').fill('Ana')
  await page.getByRole('button', { name: 'Join game' }).click()
  await expect(page).toHaveURL('/play/ABC123')
  await expect(page.getByText('Game code: ABC123')).toBeVisible()
})

test('joining needs both a code and a name', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('Game code').fill('abc123')
  await page.getByRole('button', { name: 'Join game' }).click()
  await expect(page).toHaveURL('/')
})

for (const path of ['/host', '/host/quizzes/1', '/admin']) {
  test(`${path} asks a visitor to log in`, async ({ page }) => {
    await page.goto(path)
    await expect(page).toHaveURL('/login')
  })
}

test('the drawer shows a visitor no host or admin pages', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Open menu' }).click()
  const nav = page.getByRole('navigation')
  await expect(nav.getByRole('link', { name: 'Log in' })).toBeVisible()
  await expect(nav.getByRole('link', { name: 'Host dashboard' })).toHaveCount(0)
  await expect(nav.getByRole('link', { name: 'Admin' })).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(nav).toBeHidden()
})

test('the API refuses missing sessions and malformed input', async ({ request }) => {
  expect((await request.get('/api/auth/me')).status()).toBe(401)
  const garbage = await request.post('/api/auth/register', {
    headers: { 'content-type': 'application/json' },
    data: Buffer.from('{not json'),
  })
  expect(garbage.status()).toBe(400)
  const wrongTypes = await request.post('/api/auth/register', { data: { name: 1, email: [], password: null } })
  expect(wrongTypes.status()).toBe(400)
  const forged = await request.get('/api/auth/me', { headers: { cookie: 'pp_session=forged' } })
  expect(forged.status()).toBe(401)
})

test('pages with a one-time token stay out of search engines and send no referrer', async ({ request }) => {
  for (const path of ['/verify?token=x', '/check-email', '/forgot-password', '/reset-password?token=x']) {
    const res = await request.get(path)
    expect(res.status()).toBe(200)
    expect(res.headers()['x-robots-tag']).toBe('noindex, nofollow')
    expect(res.headers()['referrer-policy']).toBe('no-referrer')
  }
  expect((await request.get('/')).headers()['x-robots-tag']).toBeUndefined()
})
