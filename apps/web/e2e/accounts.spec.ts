import { expect, test } from '@playwright/test'
import { ADMIN_USERNAME, DISABLED, FORGETFUL, fillLogin, HOST, linkFromEmail, logIn, PASSWORD, resumeSession, UNCONFIRMED } from './accounts'

test('a new host registers, confirms the email, logs in, stays signed in after a reload and logs out', async ({
  page,
  context,
  request,
}) => {
  const email = `new-${Date.now()}@e2e.invalid`
  await page.goto('/register')
  await page.getByLabel('Name').fill('New Host')
  await page.getByLabel('Email').fill(`  ${email.toUpperCase()} `)
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD)
  await page.getByLabel('Confirm password').fill(PASSWORD)
  await page.getByRole('main').getByRole('button', { name: 'Create account' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Check your email' })).toBeVisible()
  await expect(page.getByRole('main')).toContainText(email)
  expect(await context.cookies()).toEqual([])

  // Not confirmed yet: logging in is refused.
  await page.goto('/login')
  await fillLogin(page, email)
  await expect(page.getByRole('alert')).toContainText('Confirm your email first')

  const link = await linkFromEmail(request, email)
  await page.goto(link)
  await expect(page.getByRole('heading', { level: 1, name: 'Email confirmed' })).toBeVisible()
  // The token is taken out of the address bar, and the link works only once.
  expect(new URL(page.url()).search).toBe('')
  await page.goto(link)
  await expect(page.getByRole('heading', { level: 1, name: 'This link no longer works' })).toBeVisible()

  await page.getByRole('main').getByRole('link', { name: 'Log in' }).click()
  await fillLogin(page, email)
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
    await expect(page.getByRole('alert')).toContainText('Wrong email, username or password.')
    await expect(page).toHaveURL('/login')
  })
}

test('an unconfirmed host gets a new link from the login page and confirms with it', async ({ page, request }) => {
  await page.goto('/login')
  await fillLogin(page, UNCONFIRMED)
  const alert = page.getByRole('alert')
  await expect(alert).toContainText('Confirm your email first')
  await alert.getByRole('button', { name: 'Resend email' }).click()
  await expect(alert.getByRole('button', { name: /Sent · resend in \d+ s/ })).toBeDisabled()

  await page.goto(await linkFromEmail(request, UNCONFIRMED))
  await expect(page.getByRole('heading', { level: 1, name: 'Email confirmed' })).toBeVisible()
})

test('a host who forgot the password resets it by email and logs in with the new one', async ({ page, request }) => {
  await page.goto('/login')
  await page.getByLabel('Email').fill(FORGETFUL)
  await page.getByRole('link', { name: 'Forgot your password?' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Reset your password' })).toBeVisible()
  await expect(page.getByLabel('Email')).toHaveValue(FORGETFUL)
  await page.getByRole('main').getByRole('button', { name: 'Send reset link' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Check your email' })).toBeVisible()

  await page.goto(await linkFromEmail(request, FORGETFUL, 'reset-password'))
  await page.getByLabel('New password', { exact: true }).fill('E2e-Newpass-2')
  await page.getByLabel('Confirm new password').fill('E2e-Newpass-2')
  await page.getByRole('main').getByRole('button', { name: 'Save new password' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Password changed' })).toBeVisible()

  await page.getByRole('main').getByRole('link', { name: 'Log in' }).click()
  await fillLogin(page, FORGETFUL, 'E2e-Newpass-2')
  await expect(page).toHaveURL('/host')
})

test('asking to reset the password of an unknown email says there is no account', async ({ page }) => {
  await page.goto('/forgot-password')
  await page.getByLabel('Email').fill('nobody@e2e.invalid')
  await page.getByRole('main').getByRole('button', { name: 'Send reset link' }).click()
  await expect(page.getByRole('alert')).toContainText('There is no account with this email')
})

test('a host is not allowed on the admin page', async ({ page }) => {
  await logIn(page, HOST)
  await page.goto('/admin')
  await expect(page.getByRole('heading', { level: 1, name: 'Not allowed' })).toBeVisible()
})

// With the username: the suite has no login to spare for a second admin login (10 a minute).
// Logging in with the admin's email is covered by the server tests.
test('an admin can log in with the username and open the admin page', async ({ page, request, browser }) => {
  await page.goto('/login')
  await fillLogin(page, ADMIN_USERNAME)
  await expect(page).toHaveURL('/admin')
  // The dashboard (D-041): the quizzes that wait, the live sessions placeholder, and the new users of the week.
  await expect(page.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Pending reviews' })).toBeVisible()
  await expect(page.getByRole('region', { name: /^Live sessions/ })).toContainText('Coming soon')
  await expect(page.getByRole('region', { name: 'New users' }).getByRole('listitem')).toHaveCount(7)
  // The user list is in the Admin section of the menu.
  await page.getByRole('button', { name: 'Open menu' }).click()
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Users' }).click()
  await expect(page).toHaveURL('/admin/users')
  await expect(page.getByRole('heading', { level: 1, name: 'Users' })).toBeVisible()

  // The user list shows ten to a page; the seed holds more than ten accounts.
  const rows = page.getByRole('table').getByRole('row')
  await expect(rows).toHaveCount(11) // the header and ten users
  await expect(page.getByText(/^Page 1 of \d+$/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Previous' })).toBeDisabled()
  await page.getByRole('button', { name: 'Next' }).click()
  await expect(page.getByText(/^Page 2 of \d+$/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Previous' })).toBeEnabled()
  await page.getByRole('button', { name: 'Previous' }).click()
  await expect(page.getByText(/^Page 1 of \d+$/)).toBeVisible()

  // Roles: nothing to click on your own row; a host is made an admin and then a host again (D-031).
  await expect(page.getByRole('row').filter({ hasText: 'admin@e2e.invalid' })).toContainText("That's you")
  const extra = page.getByRole('row').filter({ hasText: 'extra1@e2e.invalid' })
  await extra.getByRole('button', { name: 'Make admin' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Make admin' }).click()
  await expect(extra.getByRole('button', { name: 'Make host' })).toBeVisible()
  await extra.getByRole('button', { name: 'Make host' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Make host' }).click()
  await expect(extra.getByRole('button', { name: 'Make admin' })).toBeVisible()

  // Reading a user's quiz: the count links to the user's quizzes, a title opens the quiz, nothing can be changed (D-034).
  await page.getByRole('row').filter({ hasText: 'extra3@e2e.invalid' }).getByRole('link', { name: '1' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Extra Host 3' })).toBeVisible()
  await page.getByRole('link', { name: 'Seeded pub quiz' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Seeded pub quiz' })).toBeVisible()
  await expect(page.getByText('Which river flows through Cluj-Napoca?')).toBeVisible()
  await expect(page.locator('.answer-list li.correct')).toHaveText(/Someș\s*Correct/)
  // The only button is the one that deletes it, with a reason (D-034, DS-016).
  await expect(page.getByRole('main').getByRole('button')).toHaveText(['Delete quiz'])
  await page.getByRole('link', { name: 'Extra Host 3' }).click()
  await expect(page.getByRole('link', { name: 'Seeded pub quiz' })).toBeVisible()

  // Deleting: the reason is required, then the quiz is gone and the host gets one email, in both languages.
  await page.getByRole('link', { name: 'Seeded pub quiz' }).click()
  await page.getByRole('button', { name: 'Delete quiz' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('button', { name: 'Delete quiz' })).toBeDisabled()
  await dialog.getByLabel('Reason').fill('Insults other players.')
  await dialog.getByRole('button', { name: 'Delete quiz' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Extra Host 3' })).toBeVisible()
  await expect(page.getByRole('status')).toContainText('Quiz deleted.')
  await expect(page.getByText('This user has no quizzes yet.')).toBeVisible()
  await expect
    .poll(async () => {
      const search = await request.get('http://mailpit:8025/api/v1/search', { params: { query: 'to:"extra3@e2e.invalid"' } })
      const { messages } = (await search.json()) as { messages: { ID: string; Subject: string }[] }
      if (!messages.length) return ''
      const message = await request.get(`http://mailpit:8025/api/v1/message/${messages[0].ID}`)
      const { Text } = (await message.json()) as { Text: string }
      return `${messages[0].Subject} | ${/Salut[\s\S]*Seeded pub quiz[\s\S]*Insults other players\.[\s\S]*Hi Extra[\s\S]*Insults other players\./.test(Text)}`
    })
    .toBe('Quiz-ul tău a fost șters · Your quiz was deleted | true')

  // Deleting an account: a reason is required, the account and its quiz are gone, and the user gets one email.
  await page.getByRole('main').getByRole('link', { name: 'Users' }).click()
  const doomed = page.getByRole('row').filter({ hasText: 'deleteme@e2e.invalid' })
  await expect(doomed.getByRole('link', { name: '1' })).toBeVisible()
  await doomed.getByRole('button', { name: 'Delete account' }).click()
  const confirm = page.getByRole('dialog')
  await expect(confirm.getByRole('button', { name: 'Delete account' })).toBeDisabled()
  await confirm.getByLabel('Reason').fill('Posted only advertising.')
  await confirm.getByRole('button', { name: 'Delete account' }).click()
  await expect(page.getByRole('status')).toContainText('Account deleted.')
  await expect(page.getByRole('row').filter({ hasText: 'deleteme@e2e.invalid' })).toHaveCount(0)
  // Your own row and the server admin have no delete button.
  await expect(page.getByRole('row').filter({ hasText: 'admin@e2e.invalid' }).getByRole('button')).toHaveCount(0)
  await expect
    .poll(async () => {
      const search = await request.get('http://mailpit:8025/api/v1/search', { params: { query: 'to:"deleteme@e2e.invalid"' } })
      const { messages } = (await search.json()) as { messages: { ID: string; Subject: string }[] }
      if (!messages.length) return ''
      const message = await request.get(`http://mailpit:8025/api/v1/message/${messages[0].ID}`)
      const { Text } = (await message.json()) as { Text: string }
      return `${messages[0].Subject} | ${/Salut[\s\S]*Posted only advertising\.[\s\S]*Hi Delete Me[\s\S]*Posted only advertising\./.test(Text)}`
    })
    .toBe('Contul tău PingPint a fost șters · Your PingPint account was deleted | true')

  // Banning: the user, who is already signed in, sees only the banned screen, and is let back in when the ban is lifted.
  // The seed host is already signed in from an earlier test (the suite has no login to spare), and is further down the list.
  const other = await browser.newContext()
  const banned = await other.newPage()
  await resumeSession(banned, HOST)
  const target = page.getByRole('row').filter({ has: page.getByRole('cell', { name: HOST, exact: true }) })
  while ((await target.count()) === 0) {
    await page.getByRole('button', { name: 'Next' }).click()
    await expect(page.getByRole('table')).toHaveAttribute('aria-busy', 'false')
  }
  await target.getByRole('button', { name: 'Ban' }).click()
  const ask = page.getByRole('dialog')
  await expect(ask.getByRole('button', { name: 'Ban', exact: true })).toBeDisabled()
  await ask.getByRole('radio', { name: '30 days' }).check()
  await ask.getByLabel('Reason').fill('Insults other players.')
  await ask.getByRole('button', { name: 'Ban', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('User banned.')
  await expect(target.getByText(/^Banned until /)).toBeVisible()
  await banned.reload()
  await expect(banned.getByRole('heading', { level: 1, name: 'Your account is banned' })).toBeVisible()
  await expect(banned.getByText('Insults other players.')).toBeVisible()
  await expect(banned.getByRole('navigation')).toHaveCount(0)
  await banned.goto('/host/quizzes/anything')
  await expect(banned.getByRole('heading', { level: 1, name: 'Your account is banned' })).toBeVisible()
  await target.getByRole('button', { name: 'Lift ban' }).click()
  await expect(page.getByRole('status')).toContainText('Ban lifted.')
  await banned.goto('/host')
  await expect(banned.getByRole('heading', { level: 1, name: 'Host dashboard' })).toBeVisible()
  await other.close()

  // The forbidden words: add one in capitals and with diacritics, find it, see it refused twice, remove it.
  await page.getByRole('main').getByRole('link', { name: 'Forbidden words' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Forbidden words' })).toBeVisible()
  await page.getByLabel('New word').fill('Țigară')
  await page.getByRole('button', { name: 'Add' }).click()
  await expect(page.getByRole('status')).toContainText('Word added.')
  await expect(page.getByRole('listitem').filter({ hasText: /^tigara/ })).toHaveCount(1)

  // A host saves a quiz with that word: it is saved, the words are named, and the card says it waits for review (D-038).
  const writer = await browser.newContext()
  const hostPage = await writer.newPage()
  await resumeSession(hostPage, HOST)
  await hostPage.getByRole('main').getByRole('button', { name: 'New quiz' }).first().click()
  await hostPage.getByLabel('Quiz title').fill('Tigara night')
  await hostPage.getByRole('button', { name: 'Save', exact: true }).click()
  const notice = hostPage.getByRole('status').filter({ hasText: 'needs an admin’s review' })
  await expect(notice).toBeVisible()
  await expect(notice.getByRole('listitem')).toHaveText(['tigara'])
  await hostPage.getByLabel('Quiz title').fill('Quiz night')
  await hostPage.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(hostPage.getByText('Saved', { exact: true })).toBeVisible()
  await expect(notice).toHaveCount(0)
  await hostPage.getByLabel('Quiz title').fill('Tigara night')
  await hostPage.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(notice).toBeVisible()
  await hostPage.getByRole('link', { name: 'Dashboard' }).click()
  const held = hostPage.getByRole('listitem').filter({ has: hostPage.getByRole('heading', { name: 'Tigara night' }) })
  await expect(held.getByText('Under review')).toBeVisible()

  // The admin finds it under Pending reviews (D-039), reads it and rejects it with a reason.
  await page.getByRole('button', { name: 'Open menu' }).click()
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Pending reviews' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Pending reviews' })).toBeVisible()
  const waiting = () => page.getByRole('listitem').filter({ has: page.getByRole('link', { name: 'Tigara night' }) })
  await expect(waiting().getByRole('listitem')).toHaveText(['tigara'])
  await page.getByRole('link', { name: 'Tigara night' }).click()
  await expect(page.getByRole('region', { name: 'This quiz waits for your decision' })).toBeVisible()
  await page.getByRole('button', { name: 'Reject', exact: true }).click()
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Reject quiz' })).toBeDisabled()
  await page.getByRole('dialog').getByLabel('Reason').fill('Not for a pub')
  await page.getByRole('dialog').getByRole('button', { name: 'Reject quiz' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Quiz rejected.' })).toBeVisible()
  await expect(page.getByText('Rejected: Not for a pub')).toBeVisible()

  // The host sees it rejected, and a clean save does not lift it.
  await hostPage.reload()
  await expect(held.getByText('Rejected')).toBeVisible()
  await held.getByRole('link', { name: 'Edit' }).click()
  const rejected = hostPage.getByRole('status').filter({ hasText: 'An admin rejected this quiz.' })
  await expect(rejected).toContainText('Not for a pub')
  await hostPage.getByLabel('Quiz title').fill('Quiz night')
  await hostPage.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(hostPage.getByText('Saved', { exact: true })).toBeVisible()
  await expect(rejected).toBeVisible()

  // The host asks again with no change; the quiz is back in the queue, and an approval ends it.
  await rejected.getByRole('button', { name: 'Request another review' }).click()
  await expect(hostPage.getByText('Review requested.')).toBeVisible()
  await page.goto('/admin/review')
  // The menu marks the entry with the number of quizzes that wait (D-042).
  await page.getByRole('button', { name: 'Open menu' }).click()
  await expect(page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: /^Pending reviews/ }).locator('.nav-mark')).toBeVisible()
  await page.keyboard.press('Escape')
  await page.getByRole('link', { name: 'Quiz night' }).click()
  await page.getByRole('button', { name: 'Approve' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Quiz approved.' })).toBeVisible()
  await hostPage.getByRole('link', { name: 'Dashboard' }).click()
  const renamed = hostPage.getByRole('listitem').filter({ has: hostPage.getByRole('heading', { name: 'Quiz night' }) })
  await expect(renamed).toBeVisible()
  await expect(renamed.getByText('Under review')).toHaveCount(0)
  await expect(renamed.getByText('Rejected')).toHaveCount(0)
  await page.goto('/admin/words')
  await renamed.getByRole('button', { name: 'Delete' }).click()
  await hostPage.getByRole('dialog').getByRole('button', { name: 'Delete quiz' }).click()
  await expect(hostPage.getByRole('heading', { name: 'Quiz night' })).toHaveCount(0)
  await writer.close()
  await page.getByLabel('New word').fill('TIGARA')
  await page.getByRole('button', { name: 'Add' }).click()
  await expect(page.getByRole('alert')).toContainText('This word is already in the list.')
  await page.getByLabel('New word').fill('two words')
  await page.getByRole('button', { name: 'Add' }).click()
  await expect(page.getByRole('alert')).toContainText('Use one word of 2 to 40 letters or digits.')
  await page.getByLabel('Search words').fill('ţig')
  await expect(page.getByText('1 of 1 word')).toBeVisible()
  await page.getByRole('button', { name: 'Remove tigara' }).click()
  await expect(page.getByRole('status')).toContainText('Word removed.')
  await expect(page.getByText('The list is empty.')).toBeVisible()
})

test('the email is in the language chosen with the toggle', async ({ page, request }) => {
  const email = `ro-${Date.now()}@e2e.invalid`
  await page.goto('/register')
  await page.getByRole('banner').getByRole('button', { name: 'Română' }).click()
  await page.getByLabel('Nume').fill('Gazdă Nouă')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Parolă', { exact: true }).fill(PASSWORD)
  await page.getByLabel('Confirmă parola').fill(PASSWORD)
  await page.getByRole('main').getByRole('button', { name: 'Creează cont' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Verifică-ți emailul' })).toBeVisible()
  await linkFromEmail(request, email)
  const search = await request.get('http://mailpit:8025/api/v1/search', { params: { query: `to:"${email}"` } })
  expect((await search.json()).messages[0].Subject).toBe('Confirmă emailul PingPint')
})

