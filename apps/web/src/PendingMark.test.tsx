import type { AdminStats, Quiz } from '@pingpint/shared'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { routes } from './routes'
import { admin, fakeApi, host, reply } from './test/fakeApi'

const STATS = 'GET /api/admin/stats'
const stats = (pendingReviews: number): AdminStats => ({
  pendingReviews,
  newUsers: { total: 0, perDay: [0, 0, 0, 0, 0, 0, 0], until: '2026-12-23T12:00:00.000Z' },
})
const quiz = (review: Quiz['review']): Quiz => ({
  id: 'q1', title: 'Casino night', description: null, review, reviewReason: null,
  createdAt: '2026-12-02T10:00:00.000Z', updatedAt: '2026-12-18T10:00:00.000Z', questions: [],
})
const GET_QUIZ = 'GET /api/admin/quizzes/q1'
const PUT_QUIZ = 'PUT /api/admin/quizzes/q1/review'

/** An api whose stats answer can change between calls, as the queue does when quizzes are decided. */
function openAt(path: string, count: () => number | 'fail', extra: Record<string, ReturnType<typeof reply>> = {}, user = admin) {
  const routesFor = {
    get [STATS]() {
      const n = count()
      return n === 'fail' ? reply(500, { code: 'server_error' }) : reply(200, stats(n))
    },
    ...extra,
  }
  const fetch = fakeApi(user, routesFor)
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(<RouterProvider router={router} />)
  return fetch
}
const link = async () => within(await screen.findByRole('navigation', { name: 'Main' })).findByRole('link', { name: /^Pending reviews/ })
const statsCalls = (fetch: ReturnType<typeof fakeApi>) => fetch.mock.calls.filter(([path]) => path === '/api/admin/stats').length

beforeEach(() => localStorage.clear())
afterEach(cleanup)

describe('the count marker on Pending reviews in the admin menu (DS-028, D-042)', () => {
  it('shows the number in a circle, and says it to a screen reader after the name', async () => {
    openAt('/admin/users', () => 3)
    const entry = await link()
    await waitFor(() => expect(entry.querySelector('.nav-mark')!.textContent).toBe('3'))
    expect(entry.querySelector('.nav-mark')!.getAttribute('aria-hidden')).toBe('true')
    expect(entry.textContent).toBe('Pending reviews3 3 waiting')
    expect(within(entry).getByText('3 waiting').classList.contains('sr')).toBe(true)
    expect(entry.getAttribute('href')).toBe('/admin/review')
  })

  it('shows 9 as it is, and 9+ from ten up while the screen reader hears the number', async () => {
    openAt('/admin/users', () => 9)
    await waitFor(async () => expect((await link()).querySelector('.nav-mark')!.textContent).toBe('9'))
    cleanup()
    openAt('/admin/users', () => 12)
    await waitFor(async () => expect((await link()).querySelector('.nav-mark')!.textContent).toBe('9+'))
    expect(within(await link()).getByText('12 waiting')).toBeTruthy()
  })

  it('shows nothing when none wait', async () => {
    const fetch = openAt('/admin/users', () => 0)
    const entry = await link()
    await waitFor(() => expect(statsCalls(fetch)).toBe(1))
    await screen.findByRole('heading', { level: 1, name: 'Users' })
    expect(entry.querySelector('.nav-mark')).toBeNull()
    expect(entry.textContent).toBe('Pending reviews')
  })

  it('shows nothing, and breaks nothing, when the number cannot be read', async () => {
    const fetch = openAt('/admin/users', () => 'fail')
    const entry = await link()
    await waitFor(() => expect(statsCalls(fetch)).toBe(1))
    expect(entry.querySelector('.nav-mark')).toBeNull()
    expect(await screen.findByRole('heading', { level: 1, name: 'Users' })).toBeTruthy()
  })

  it('says the number in Romanian', async () => {
    localStorage.setItem('pp-lang', 'ro')
    openAt('/admin/users', () => 2)
    const entry = await within(await screen.findByRole('navigation', { name: 'Principal' })).findByRole('link', { name: /^Verificări în așteptare/ })
    await waitFor(() => expect(within(entry).getByText('2 în așteptare')).toBeTruthy())
  })

  it('is not asked for, and not shown, for a host', async () => {
    const fetch = openAt('/host', () => 3, {}, host)
    await screen.findByRole('navigation', { name: 'Main' })
    await screen.findByRole('heading', { level: 1, name: 'Host dashboard' })
    expect(statsCalls(fetch)).toBe(0)
    expect(document.querySelector('.nav-mark')).toBeNull()
  })

  describe('after a decision', () => {
    let waiting = 3
    beforeEach(() => {
      waiting = 3
    })
    const decide = async () => {
      const entry = await link()
      await waitFor(() => expect(entry.querySelector('.nav-mark')!.textContent).toBe('3'))
      return entry
    }

    it('is read again when an admin approves, and shows the new number', async () => {
      const fetch = openAt('/admin/quizzes/q1', () => waiting, { [GET_QUIZ]: reply(200, { owner: { id: 'u7', name: 'Ana' }, quiz: quiz('PENDING_REVIEW'), words: ['casino'] }), [PUT_QUIZ]: reply(200, { quiz: quiz('APPROVED') }) })
      const entry = await decide()
      waiting = 2
      fireEvent.click(await screen.findByRole('button', { name: 'Approve' }))
      await screen.findByText('Quiz approved.')
      await waitFor(() => expect(entry.querySelector('.nav-mark')!.textContent).toBe('2'))
      expect(statsCalls(fetch)).toBe(2)
    })

    it('is read again when another admin had already decided', async () => {
      openAt('/admin/quizzes/q1', () => waiting, { [GET_QUIZ]: reply(200, { owner: { id: 'u7', name: 'Ana' }, quiz: quiz('PENDING_REVIEW'), words: ['casino'] }), [PUT_QUIZ]: reply(409, { code: 'quiz_not_pending' }) })
      const entry = await decide()
      waiting = 1
      fireEvent.click(await screen.findByRole('button', { name: 'Approve' }))
      await waitFor(() => expect(entry.querySelector('.nav-mark')!.textContent).toBe('1'))
    })

    it('disappears when the last waiting quiz is decided', async () => {
      waiting = 1
      openAt('/admin/quizzes/q1', () => waiting, { [GET_QUIZ]: reply(200, { owner: { id: 'u7', name: 'Ana' }, quiz: quiz('PENDING_REVIEW'), words: ['casino'] }), [PUT_QUIZ]: reply(200, { quiz: quiz('APPROVED') }) })
      const entry = await link()
      await waitFor(() => expect(entry.querySelector('.nav-mark')!.textContent).toBe('1'))
      waiting = 0
      fireEvent.click(await screen.findByRole('button', { name: 'Approve' }))
      await waitFor(() => expect(entry.querySelector('.nav-mark')).toBeNull())
    })
  })
})
