import type { AdminQuizzesPage, QuizSummary } from '@pingpint/shared'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { routes } from '../routes'
import { admin, fakeApi, host, reply } from '../test/fakeApi'

const quiz = (n: number, extra: Partial<QuizSummary> = {}): QuizSummary => ({
  id: `q${n}`,
  title: `Quiz ${n}`,
  description: `About quiz ${n}`,
  review: 'APPROVED',
  reviewReason: null,
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: '2026-12-18T10:00:00.000Z',
  _count: { questions: 12 },
  ...extra,
})
const user = { id: 'u7', name: 'Ana Popescu', email: 'ana@example.com' }
const page = (quizzes: QuizSummary[], number = 1, pages = 2, total = 14): AdminQuizzesPage => ({ user, quizzes, page: number, pages, total })
const route = (n: number) => `GET /api/admin/users/u7/quizzes?page=${n}`

function open(path = '/admin/users/u7') {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(<RouterProvider router={router} />)
  return router
}
const main = () => within(screen.getByRole('main'))

beforeEach(() => localStorage.clear())
afterEach(cleanup)

describe("admin: a user's quizzes (DS-014)", () => {
  it('shows a status while the quizzes load', async () => {
    fakeApi(admin, { [route(1)]: reply(200, page([quiz(1)])) })
    open()
    expect(await main().findByText('Loading the quizzes…')).toBeTruthy()
    await main().findByRole('list')
    expect(main().queryByText('Loading the quizzes…')).toBeNull()
  })

  it('names the user, counts the quizzes and links back to the users', async () => {
    fakeApi(admin, { [route(1)]: reply(200, page([quiz(1)])) })
    open()
    expect((await main().findByRole('heading', { level: 1 })).textContent).toBe('Ana Popescu')
    expect(main().getByText('ana@example.com')).toBeTruthy()
    expect(main().getByRole('heading', { level: 2, name: 'Quizzes' })).toBeTruthy()
    expect(main().getByText('14 quizzes')).toBeTruthy()
    expect(main().getByRole('link', { name: 'Users' }).getAttribute('href')).toBe('/admin/users')
  })

  it('lists each quiz with its questions and when it changed, each title opening the quiz, with nothing to edit', async () => {
    const quizzes = [quiz(1), quiz(2, { title: '', description: null, _count: { questions: 1 } })]
    fakeApi(admin, { [route(1)]: reply(200, page(quizzes)) })
    open()
    const rows = await main().findAllByRole('listitem')
    expect(within(rows[0]).getByRole('link', { name: 'Quiz 1' }).getAttribute('href')).toBe('/admin/quizzes/q1')
    expect(within(rows[0]).getByText('About quiz 1')).toBeTruthy()
    expect(within(rows[0]).getByText('12 questions')).toBeTruthy()
    expect(within(rows[0]).getByText('Updated 18 Dec 2026')).toBeTruthy()
    expect(within(rows[1]).getByRole('link', { name: 'Untitled quiz' }).getAttribute('href')).toBe('/admin/quizzes/q2')
    expect(within(rows[1]).getByText('1 question')).toBeTruthy()
    expect(within(rows[1]).queryByText('About quiz 2')).toBeNull()
    // Only the pager has buttons: nothing here changes a quiz.
    expect(main().getAllByRole('button').map((b) => b.textContent)).toEqual(['Previous', 'Next'])
  })

  it('says so when the user has no quizzes, with no pager', async () => {
    fakeApi(admin, { [route(1)]: reply(200, page([], 1, 1, 0)) })
    open()
    expect(await main().findByText('This user has no quizzes yet.')).toBeTruthy()
    expect(main().getByText('0 quizzes')).toBeTruthy()
    expect(main().queryByRole('navigation')).toBeNull()
  })

  it('pages with Previous and Next, and keeps the page in the address', async () => {
    const fetch = fakeApi(admin, {
      [route(1)]: reply(200, page([quiz(1)])),
      [route(2)]: reply(200, page([quiz(11)], 2)),
    })
    const router = open()
    await main().findByText('Page 1 of 2')
    expect((main().getByRole('button', { name: 'Previous' }) as HTMLButtonElement).disabled).toBe(true)
    fireEvent.click(main().getByRole('button', { name: 'Next' }))
    expect(await main().findByRole('link', { name: 'Quiz 11' })).toBeTruthy()
    expect(router.state.location.search).toBe('?page=2')
    expect((main().getByRole('button', { name: 'Next' }) as HTMLButtonElement).disabled).toBe(true)
    fireEvent.click(main().getByRole('button', { name: 'Previous' }))
    expect(await main().findByRole('link', { name: 'Quiz 1' })).toBeTruthy()
    expect(router.state.location.search).toBe('')
    expect(fetch.mock.calls.map(([path]) => path).filter((p) => p.includes('quizzes'))).toEqual([route(1), route(2), route(1)].map((r) => r.slice(4)))
  })

  it('opens at the page in the address, and ignores a page that is not a number', async () => {
    fakeApi(admin, { [route(2)]: reply(200, page([quiz(11)], 2)), [route(1)]: reply(200, page([quiz(1)])) })
    open('/admin/users/u7?page=2')
    expect(await main().findByRole('link', { name: 'Quiz 11' })).toBeTruthy()
    cleanup()
    open('/admin/users/u7?page=abc')
    expect(await main().findByRole('link', { name: 'Quiz 1' })).toBeTruthy()
  })

  it('says what went wrong and asks again on Try again', async () => {
    fakeApi(admin, { [route(1)]: reply(404, { code: 'user_not_found' }) })
    open()
    expect((await main().findByRole('alert')).textContent).toContain('This user does not exist.')
    fakeApi(admin, { [route(1)]: reply(200, page([quiz(1)])) })
    fireEvent.click(main().getByRole('button', { name: 'Try again' }))
    expect(await main().findByRole('link', { name: 'Quiz 1' })).toBeTruthy()
    expect(main().queryByRole('alert')).toBeNull()
  })

  it('is written in Romanian', async () => {
    localStorage.setItem('pp-lang', 'ro')
    fakeApi(admin, { [route(1)]: reply(200, page([quiz(1)], 1, 2, 20)) })
    open()
    expect(await main().findByText('20 de quiz-uri')).toBeTruthy()
    expect(main().getByRole('link', { name: 'Utilizatori' }).getAttribute('href')).toBe('/admin/users')
    expect(main().getByText('12 întrebări')).toBeTruthy()
    expect(main().getByText('Actualizat 18 dec. 2026')).toBeTruthy()
    expect(main().getByText('Pagina 1 din 2')).toBeTruthy()
  })

  it('is not for a host', async () => {
    const fetch = fakeApi(host)
    open()
    await screen.findByRole('heading', { level: 1, name: 'Not allowed' })
    expect(fetch.mock.calls.map(([url]) => url)).toEqual(['/api/auth/me'])
  })
})
