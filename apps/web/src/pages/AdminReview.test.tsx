import type { ReviewQueueItem, ReviewQueuePage } from '@pingpint/shared'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { routes } from '../routes'
import { admin, fakeApi, reply } from '../test/fakeApi'

const item = (id: string, title: string, extra: Partial<ReviewQueueItem> = {}): ReviewQueueItem => ({
  id,
  title,
  description: null,
  updatedAt: '2026-12-18T10:00:00.000Z',
  questionCount: 12,
  owner: { id: 'u1', name: 'Ana Popescu' },
  words: ['casino', 'tigara'],
  ...extra,
})
const page = (quizzes: ReviewQueueItem[], extra: Partial<ReviewQueuePage> = {}): ReviewQueuePage => ({
  quizzes,
  page: 1,
  pages: 1,
  total: quizzes.length,
  ...extra,
})
const FIRST = 'GET /api/admin/review?page=1'

function open(path = '/admin/review') {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(<RouterProvider router={router} />)
  return router
}
const main = () => within(screen.getByRole('main'))

beforeEach(() => localStorage.clear())
afterEach(cleanup)

describe('admin: pending reviews (DS-023, D-039)', () => {
  it('shows a status while the queue loads', async () => {
    fakeApi(admin, { [FIRST]: reply(200, page([item('q1', 'Casino night')])) })
    open()
    expect(await main().findByText('Loading the reviews…')).toBeTruthy()
    await main().findByRole('link', { name: 'Casino night' })
    expect(main().queryByText('Loading the reviews…')).toBeNull()
  })

  it('shows the title, how many quizzes wait, and what to do', async () => {
    fakeApi(admin, { [FIRST]: reply(200, page([item('q1', 'Casino night'), item('q2', 'Friday')], { total: 3, pages: 2 })) })
    open()
    expect(await main().findByRole('heading', { level: 1, name: 'Pending reviews' })).toBeTruthy()
    expect(await main().findByText('3 quizzes wait for a decision')).toBeTruthy()
    expect(main().getByText(/Open it to read it, then approve it or reject it/)).toBeTruthy()
  })

  it('says 1 quiz in the singular', async () => {
    fakeApi(admin, { [FIRST]: reply(200, page([item('q1', 'Casino night')])) })
    open()
    expect(await main().findByText('1 quiz waits for a decision')).toBeTruthy()
  })

  it('shows each quiz with its owner, the words found, its size and when it was saved', async () => {
    fakeApi(admin, { [FIRST]: reply(200, page([item('q1', 'Casino night', { questionCount: 1 }), item('q2', 'Friday', { words: ['bet'], owner: { id: 'u2', name: 'Mihai' } })])) })
    open()
    const row = ((await main().findByRole('link', { name: 'Casino night' })).closest('li')) as HTMLElement
    expect(within(row).getByRole('link').getAttribute('href')).toBe('/admin/quizzes/q1')
    expect(within(row).getByText('By Ana Popescu')).toBeTruthy()
    expect(within(row).getAllByRole('listitem').map((chip) => chip.textContent)).toEqual(['casino', 'tigara'])
    expect(within(row).getByText('1 question')).toBeTruthy()
    expect(within(row).getByText('Saved 18 Dec 2026')).toBeTruthy()
    const other = main().getByRole('link', { name: 'Friday' }).closest('li') as HTMLElement
    expect(within(other).getByText('By Mihai')).toBeTruthy()
    expect(within(other).getAllByRole('listitem').map((chip) => chip.textContent)).toEqual(['bet'])
  })

  it('names a quiz without a title, and shows no chips for a quiz whose words are gone', async () => {
    fakeApi(admin, { [FIRST]: reply(200, page([item('q1', '', { words: [] })])) })
    open()
    const row = ((await main().findByRole('link', { name: 'Untitled quiz' })).closest('li')) as HTMLElement
    expect(within(row).queryAllByRole('listitem')).toHaveLength(0)
  })

  it('says that nothing is waiting', async () => {
    fakeApi(admin, { [FIRST]: reply(200, page([], { total: 0 })) })
    open()
    expect(await main().findByRole('heading', { level: 2, name: 'Nothing is waiting' })).toBeTruthy()
    expect(main().getByText('No quiz needs a review right now.')).toBeTruthy()
    expect(main().getByText('0 quizzes wait for a decision')).toBeTruthy()
    expect(main().queryByRole('navigation', { name: 'Pages' })).toBeNull()
  })

  it('says what went wrong, and tries again', async () => {
    const fetch = fakeApi(admin, { [FIRST]: reply(500, { code: 'server_error' }) })
    open()
    const alert = await main().findByRole('alert')
    expect(alert.textContent).toContain('Something went wrong')
    fakeApi(admin, { [FIRST]: reply(200, page([item('q1', 'Casino night')])) })
    fireEvent.click(within(alert).getByRole('button', { name: 'Try again' }))
    expect(await main().findByRole('link', { name: 'Casino night' })).toBeTruthy()
    expect(fetch).toHaveBeenCalled()
  })

  it('pages through the queue, and keeps the page in the address', async () => {
    fakeApi(admin, {
      [FIRST]: reply(200, page([item('q1', 'First')], { pages: 2, total: 11 })),
      'GET /api/admin/review?page=2': reply(200, page([item('q11', 'Eleventh')], { page: 2, pages: 2, total: 11 })),
    })
    const router = open()
    await main().findByRole('link', { name: 'First' })
    fireEvent.click(main().getByRole('button', { name: /Next/ }))
    await main().findByRole('link', { name: 'Eleventh' })
    expect(router.state.location.search).toBe('?page=2')
    expect(main().getByText('Page 2 of 2')).toBeTruthy()
    fireEvent.click(main().getByRole('button', { name: /Previous/ }))
    await main().findByRole('link', { name: 'First' })
    await waitFor(() => expect(router.state.location.search).toBe(''))
  })

  it('opens the page asked for in the address, and page 1 for anything else', async () => {
    fakeApi(admin, {
      'GET /api/admin/review?page=2': reply(200, page([item('q11', 'Eleventh')], { page: 2, pages: 2, total: 11 })),
      [FIRST]: reply(200, page([item('q1', 'First')])),
    })
    open('/admin/review?page=2')
    expect(await main().findByRole('link', { name: 'Eleventh' })).toBeTruthy()
    cleanup()
    open('/admin/review?page=abc')
    expect(await main().findByRole('link', { name: 'First' })).toBeTruthy()
  })

  it('is in the side menu under Admin, for an admin', async () => {
    fakeApi(admin, { [FIRST]: reply(200, page([])) })
    open()
    const nav = await screen.findByRole('navigation', { name: 'Main' })
    expect((await within(nav).findByRole('link', { name: 'Pending reviews' })).getAttribute('href')).toBe('/admin/review')
  })
})
