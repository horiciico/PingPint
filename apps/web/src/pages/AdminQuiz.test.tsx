import type { AdminQuizView } from '@pingpint/shared'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { routes } from '../routes'
import { admin, fakeApi, host, reply } from '../test/fakeApi'

const view: AdminQuizView = {
  owner: { id: 'u7', name: 'Ana Popescu' },
  quiz: {
    id: 'q1',
    title: 'Friday pub quiz',
    description: 'Ten rounds',
    createdAt: '2026-12-02T10:00:00.000Z',
    updatedAt: '2026-12-18T10:00:00.000Z',
    questions: [
      {
        id: 'a',
        position: 0,
        text: 'Which river flows through Cluj-Napoca?',
        timeLimitSec: 20,
        points: 1000,
        options: [
          { id: 'o1', position: 0, text: 'Mureș', isCorrect: false },
          { id: 'o2', position: 1, text: 'Someș', isCorrect: true },
        ],
      },
      { id: 'b', position: 1, text: '', timeLimitSec: 1, points: 500, options: [] },
    ],
  },
}
const ROUTE = 'GET /api/admin/quizzes/q1'

function open() {
  const router = createMemoryRouter(routes, { initialEntries: ['/admin/quizzes/q1'] })
  render(<RouterProvider router={router} />)
}
const main = () => within(screen.getByRole('main'))

beforeEach(() => localStorage.clear())
afterEach(cleanup)

describe('admin: a quiz, read-only (DS-015)', () => {
  it('shows a status while the quiz loads', async () => {
    fakeApi(admin, { [ROUTE]: reply(200, view) })
    open()
    expect(await main().findByText('Loading the quiz…')).toBeTruthy()
    await main().findByRole('heading', { level: 1 })
    expect(main().queryByText('Loading the quiz…')).toBeNull()
  })

  it('shows the quiz, whose it is, and that it cannot be changed here', async () => {
    fakeApi(admin, { [ROUTE]: reply(200, view) })
    open()
    expect((await main().findByRole('heading', { level: 1 })).textContent).toBe('Friday pub quiz')
    expect(main().getByText('Ten rounds')).toBeTruthy()
    expect(main().getByText('By Ana Popescu')).toBeTruthy()
    expect(main().getByText('2 questions')).toBeTruthy()
    expect(main().getByText('Created 2 Dec 2026')).toBeTruthy()
    expect(main().getByText('Updated 18 Dec 2026')).toBeTruthy()
    expect(main().getByText('You are viewing this quiz as an admin. It cannot be changed here.')).toBeTruthy()
    expect(main().getByRole('link', { name: 'Ana Popescu' }).getAttribute('href')).toBe('/admin/users/u7')
  })

  it('shows every question with its time and points, and marks the correct answer in words', async () => {
    fakeApi(admin, { [ROUTE]: reply(200, view) })
    open()
    const [first] = (await main().findAllByRole('heading', { level: 3 })).map((h) => within(h.closest('li') as HTMLElement))
    expect(first.getByText('Question 1 of 2')).toBeTruthy()
    expect(first.getByText('Which river flows through Cluj-Napoca?')).toBeTruthy()
    expect(first.getByText('20 seconds')).toBeTruthy()
    expect(first.getByText('1000 points')).toBeTruthy()
    const answers = first.getAllByRole('listitem')
    expect(answers.map((a) => a.textContent)).toEqual(['Mureș', 'SomeșCorrect'])
    expect(first.getAllByText('Correct')).toHaveLength(1)
  })

  it('says what is missing: no question text, no answers, and a time of one second', async () => {
    fakeApi(admin, { [ROUTE]: reply(200, view) })
    open()
    const [, second] = (await main().findAllByRole('heading', { level: 3 })).map((h) => within(h.closest('li') as HTMLElement))
    expect(second.getByText('No question text')).toBeTruthy()
    expect(second.getByText('No answers.')).toBeTruthy()
    expect(second.getByText('1 second')).toBeTruthy()
    expect(second.getByText('500 points')).toBeTruthy()
  })

  it('has nothing to change: no buttons, no fields', async () => {
    fakeApi(admin, { [ROUTE]: reply(200, view) })
    open()
    await main().findByRole('heading', { level: 1 })
    expect(main().queryAllByRole('button')).toHaveLength(0)
    expect(main().queryAllByRole('textbox')).toHaveLength(0)
    expect(main().queryAllByRole('radio')).toHaveLength(0)
  })

  it('copes with a quiz that has no title, no description and no questions', async () => {
    const bare = { ...view, quiz: { ...view.quiz, title: '', description: null, questions: [] } }
    fakeApi(admin, { [ROUTE]: reply(200, bare) })
    open()
    expect((await main().findByRole('heading', { level: 1 })).textContent).toBe('Untitled quiz')
    expect(main().getByText('0 questions')).toBeTruthy()
    expect(main().getByText('This quiz has no questions yet.')).toBeTruthy()
    expect(main().queryByText('Ten rounds')).toBeNull()
  })

  it('says what went wrong and asks again on Try again', async () => {
    fakeApi(admin, { [ROUTE]: reply(404, { code: 'quiz_not_found' }) })
    open()
    expect((await main().findByRole('alert')).textContent).toContain('This quiz does not exist.')
    fakeApi(admin, { [ROUTE]: reply(200, view) })
    fireEvent.click(main().getByRole('button', { name: 'Try again' }))
    expect(await main().findByRole('heading', { level: 1, name: 'Friday pub quiz' })).toBeTruthy()
    expect(main().queryByRole('alert')).toBeNull()
  })

  it('is written in Romanian', async () => {
    localStorage.setItem('pp-lang', 'ro')
    fakeApi(admin, { [ROUTE]: reply(200, view) })
    open()
    await main().findByRole('heading', { level: 1, name: 'Friday pub quiz' })
    expect(main().getByText('De Ana Popescu')).toBeTruthy()
    expect(main().getByText('2 întrebări')).toBeTruthy()
    expect(main().getByText('Creat la 2 dec. 2026')).toBeTruthy()
    expect(main().getByText('Actualizat 18 dec. 2026')).toBeTruthy()
    expect(main().getByText('Vezi acest quiz ca admin. Nu poate fi modificat de aici.')).toBeTruthy()
    expect(main().getByText('Întrebarea 1 din 2')).toBeTruthy()
    expect(main().getByText('20 de secunde')).toBeTruthy()
    expect(main().getByText('1000 de puncte')).toBeTruthy()
    expect(main().getByText('Corect')).toBeTruthy()
    expect(main().getByText('Fără text de întrebare')).toBeTruthy()
    expect(main().getByText('Fără răspunsuri.')).toBeTruthy()
  })

  it('is not for a host', async () => {
    const fetch = fakeApi(host)
    open()
    await screen.findByRole('heading', { level: 1, name: 'Not allowed' })
    expect(fetch.mock.calls.map(([url]) => url)).toEqual(['/api/auth/me'])
  })
})
