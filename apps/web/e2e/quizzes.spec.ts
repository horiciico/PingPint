import { expect, test, type Page } from '@playwright/test'
import { HOST, logIn } from './accounts'

const list = (page: Page) => page.getByRole('complementary', { name: 'Questions' })
const panel = (page: Page) => page.getByRole('region', { name: /^Question \d/ })
const previews = (page: Page) => list(page).locator('.preview')

/** Types a question into the panel that is open, with its answers; the nth answer is the correct one. */
async function fill(page: Page, text: string, answers: string[], correct: number) {
  await panel(page).getByLabel('Question', { exact: true }).fill(text)
  for (const [i, answer] of answers.entries()) await panel(page).getByLabel(`Answer ${i + 1}`, { exact: true }).fill(answer)
  await panel(page).getByLabel(`Answer ${correct} is correct`).check()
}

/** Opens question n and checks everything about it. */
async function expectQuestion(page: Page, n: number, q: { text: string; time: string; points: string; answers: string[]; correct: number }) {
  await list(page).getByRole('button', { name: new RegExp(`^${n}`) }).click()
  await expect(panel(page).getByLabel('Question', { exact: true })).toHaveValue(q.text)
  await expect(panel(page).getByRole('group', { name: 'Time limit' }).getByRole('button', { pressed: true })).toHaveText(q.time)
  await expect(panel(page).getByRole('group', { name: 'Points' }).getByRole('button', { pressed: true })).toHaveText(q.points)
  await expect(panel(page).getByRole('textbox', { name: /^Answer \d$/ })).toHaveCount(q.answers.length)
  for (const [i, answer] of q.answers.entries()) {
    await expect(panel(page).getByLabel(`Answer ${i + 1}`, { exact: true })).toHaveValue(answer)
    const radio = panel(page).getByLabel(`Answer ${i + 1} is correct`)
    if (i + 1 === q.correct) await expect(radio).toBeChecked()
    else await expect(radio).not.toBeChecked()
  }
}

const first = { text: 'Which river flows through Cluj-Napoca?', time: '30s', points: '2000', answers: ['Somes', 'Mures', 'Olt', 'Arges'], correct: 1 }
const second = { text: 'Is the Earth round?', time: '10s', points: '1000', answers: ['Yes', 'No'], correct: 1 }

test('a host builds a quiz, reorders it, saves it, finds it again after a reload, and deletes it', async ({ page }) => {
  const title = `E2E quiz ${Date.now()}`
  await logIn(page, HOST)

  // Create: an empty quiz opens in the editor.
  await page.getByRole('main').getByRole('button', { name: 'New quiz' }).first().click()
  await expect(page).toHaveURL(/\/host\/quizzes\/[\w-]+$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Quiz editor' })).toBeVisible()
  await page.getByLabel('Quiz title').fill(title)
  await page.getByLabel('Description (optional)').fill('Made by the browser test')

  // Question 1: 4 answers, 30 seconds, 2000 points, the first answer is correct.
  await list(page).getByRole('button', { name: 'Add question' }).click()
  await fill(page, first.text, first.answers, 1)
  await panel(page).getByRole('button', { name: '30s' }).click()
  await panel(page).getByRole('button', { name: '2000' }).click()

  // Question 2: 2 answers, 10 seconds, the first answer is correct.
  await list(page).getByRole('button', { name: 'Add question' }).click()
  await panel(page).getByRole('button', { name: 'Remove answer 4' }).click()
  await panel(page).getByRole('button', { name: 'Remove answer 3' }).click()
  await expect(panel(page).getByRole('button', { name: 'Remove answer 1' })).toBeDisabled()
  await fill(page, second.text, second.answers, 1)
  await panel(page).getByRole('button', { name: '10s' }).click()
  await expect(previews(page)).toHaveText([first.text, second.text])

  // Reorder: the second question goes up, then down, then up again.
  await list(page).getByRole('button', { name: 'Move question 2 up' }).click()
  await expect(previews(page)).toHaveText([second.text, first.text])
  await list(page).getByRole('button', { name: 'Move question 1 down' }).click()
  await expect(previews(page)).toHaveText([first.text, second.text])
  await list(page).getByRole('button', { name: 'Move question 2 up' }).click()
  await expect(previews(page)).toHaveText([second.text, first.text])
  await expect(page.getByText('● Unsaved changes')).toBeVisible()

  // Save, reload, and read it all back from the database.
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByLabel('Quiz title')).toHaveValue(title)
  await expect(page.getByLabel('Description (optional)')).toHaveValue('Made by the browser test')
  await expect(previews(page)).toHaveText([second.text, first.text])
  await expectQuestion(page, 1, second)
  await expectQuestion(page, 2, first)
  await expect(page.getByText('● Unsaved changes')).toBeHidden()

  // The dashboard shows it with its question count; deleting removes it.
  await page.getByRole('main').getByRole('link', { name: /Dashboard/ }).click()
  await expect(page).toHaveURL('/host')
  const card = page.getByRole('listitem').filter({ has: page.getByRole('heading', { name: title }) })
  await expect(card).toContainText('2 questions')
  await expect(card.getByRole('button', { name: /Start live/ })).toHaveAttribute('aria-disabled', 'true')
  await card.getByRole('button', { name: 'Delete' }).click()
  await page.getByRole('dialog', { name: 'Delete this quiz?' }).getByRole('button', { name: 'Delete quiz' }).click()
  await expect(page.getByRole('heading', { name: title })).toBeHidden()
  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: 'Host dashboard' })).toBeVisible()
  await expect(page.getByRole('heading', { name: title })).toBeHidden()
})

test('leaving the editor with unsaved changes asks first', async ({ page }) => {
  await logIn(page, HOST)
  await page.getByRole('main').getByRole('button', { name: 'New quiz' }).first().click()
  await page.getByLabel('Quiz title').fill('Never saved')
  await page.getByRole('main').getByRole('link', { name: /Dashboard/ }).click()
  await expect(page.getByRole('dialog', { name: 'Leave without saving?' })).toBeVisible()
  await page.getByRole('button', { name: 'Keep editing' }).click()
  await expect(page.getByLabel('Quiz title')).toHaveValue('Never saved')
  await page.getByRole('main').getByRole('link', { name: /Dashboard/ }).click()
  await page.getByRole('button', { name: 'Leave', exact: true }).click()
  await expect(page).toHaveURL('/host')

  // Clean up the empty quizzes this test and the one above leave behind.
  for (const card of await page.getByRole('listitem').filter({ hasText: '0 questions' }).all()) {
    await card.getByRole('button', { name: 'Delete' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Delete quiz' }).click()
  }
  await expect(page.getByRole('listitem').filter({ hasText: '0 questions' })).toHaveCount(0)
})
