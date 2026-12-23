import type { QuizSummary } from '@pingpint/shared'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { routes } from '../routes'
import { fakeApi, host, reply } from '../test/fakeApi'

const summary = (id: string, title: string, count: number, updatedAt = '2026-12-14T10:00:00.000Z', review: QuizSummary['review'] = 'APPROVED'): QuizSummary => ({
  id,
  title,
  description: null,
  review,
  reviewReason: null,
  createdAt: updatedAt,
  updatedAt,
  _count: { questions: count },
})

const friday = summary('q1', 'Friday pub quiz', 12)
const student = summary('q2', 'Student night', 1, '2026-12-02T10:00:00.000Z')
const untitled = summary('q3', '', 0)

const LIST = 'GET /api/quizzes'

function renderDashboard() {
  const router = createMemoryRouter(routes, { initialEntries: ['/host'] })
  render(<RouterProvider router={router} />)
  return router
}
const card = (title: string) => screen.getByRole('heading', { name: title }).closest('li') as HTMLElement
const main = () => within(screen.getByRole('main'))

beforeEach(() => localStorage.clear())
afterEach(cleanup)

describe('host dashboard (DS-011)', () => {
  it('shows a status while the quizzes load, under the page title', async () => {
    fakeApi(host, { [LIST]: reply(200, { quizzes: [] }) })
    renderDashboard()
    expect(await screen.findByRole('heading', { level: 1, name: 'Host dashboard' })).toBeTruthy()
    expect(await main().findByRole('status')).toHaveProperty('textContent', 'Loading your quizzes…')
    await main().findByText('No quizzes yet')
    expect(main().queryByRole('status')).toBeNull()
  })

  it('shows a card for each quiz, in the order the server sent them', async () => {
    fakeApi(host, { [LIST]: reply(200, { quizzes: [friday, student, untitled] }) })
    renderDashboard()
    await screen.findByRole('heading', { name: 'Friday pub quiz' })
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      'Friday pub quiz',
      'Student night',
      'Untitled quiz',
    ])
    expect(within(card('Friday pub quiz')).getByText(/^12 questions · Updated .*2026/)).toBeTruthy()
    expect(within(card('Student night')).getByText(/^1 question · /)).toBeTruthy()
    expect(within(card('Untitled quiz')).getByText(/^0 questions · /)).toBeTruthy()
  })

  it('marks a quiz that waits for an admin with an Under review badge, and no other (DS-022)', async () => {
    const held = summary('q4', 'Casino night', 3, '2026-12-14T10:00:00.000Z', 'PENDING_REVIEW')
    fakeApi(host, { [LIST]: reply(200, { quizzes: [held, friday] }) })
    renderDashboard()
    await screen.findByRole('heading', { name: 'Casino night' })
    expect(within(card('Casino night')).getByText('Under review')).toBeTruthy()
    expect(within(card('Friday pub quiz')).queryByText('Under review')).toBeNull()
    expect(within(card('Casino night')).getByRole('link', { name: 'Edit' })).toBeTruthy()
  })

  it('marks a rejected quiz with a Rejected badge, and keeps it editable (DS-026)', async () => {
    const rejected = summary('q5', 'Casino night', 3, '2026-12-14T10:00:00.000Z', 'REJECTED')
    fakeApi(host, { [LIST]: reply(200, { quizzes: [rejected, friday] }) })
    renderDashboard()
    await screen.findByRole('heading', { name: 'Casino night' })
    expect(within(card('Casino night')).getByText('Rejected')).toBeTruthy()
    expect(within(card('Casino night')).queryByText('Under review')).toBeNull()
    expect(within(card('Friday pub quiz')).queryByText('Rejected')).toBeNull()
    expect(within(card('Casino night')).getByRole('link', { name: 'Edit' })).toBeTruthy()
  })

  it('writes the date in the language of the page', async () => {
    localStorage.setItem('pp-lang', 'ro')
    fakeApi(host, { [LIST]: reply(200, { quizzes: [friday] }) })
    renderDashboard()
    await screen.findByRole('heading', { name: 'Friday pub quiz' })
    expect(screen.getByText(/^12 întrebări · Actualizat .*dec.*2026/)).toBeTruthy()
  })

  it('links Edit to the editor of that quiz', async () => {
    fakeApi(host, { [LIST]: reply(200, { quizzes: [friday] }) })
    renderDashboard()
    const edit = await within(await screen.findByRole('list')).findByRole('link', { name: 'Edit' })
    expect(edit.getAttribute('href')).toBe('/host/quizzes/q1')
  })

  it('has a Start live button that is not available yet', async () => {
    const fetch = fakeApi(host, { [LIST]: reply(200, { quizzes: [friday] }) })
    const router = renderDashboard()
    const live = await within(await screen.findByRole('list')).findByRole('button', { name: /Start live/ })
    expect(live.getAttribute('aria-disabled')).toBe('true')
    expect(live.getAttribute('title')).toBe('Coming soon')
    fireEvent.click(live)
    expect(router.state.location.pathname).toBe('/host')
    expect(fetch).toHaveBeenCalledTimes(2) // who am I, and the list
  })

  it('explains an empty list and offers the first quiz', async () => {
    fakeApi(host, { [LIST]: reply(200, { quizzes: [] }) })
    renderDashboard()
    expect(await main().findByText('No quizzes yet')).toBeTruthy()
    expect(main().getByText(/Create the first one/)).toBeTruthy()
    expect(main().getAllByRole('button', { name: 'New quiz' })).toHaveLength(2)
  })

  it('says what went wrong and tries again', async () => {
    const fetch = fakeApi(host, { [LIST]: reply(500, { code: 'server_error', message: 'x' }) })
    renderDashboard()
    expect((await main().findByRole('alert')).textContent).toContain('Something went wrong on our side.')
    fetch.mockImplementation(async (path: string) =>
      path === '/api/auth/me'
        ? new Response(JSON.stringify({ user: host }))
        : new Response(JSON.stringify({ quizzes: [friday] })),
    )
    fireEvent.click(main().getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('heading', { name: 'Friday pub quiz' })).toBeTruthy()
    expect(main().queryByRole('alert')).toBeNull()
  })

  describe('new quiz', () => {
    it('creates an empty quiz and opens it in the editor', async () => {
      const fetch = fakeApi(host, {
        [LIST]: reply(200, { quizzes: [friday] }),
        'POST /api/quizzes': reply(201, { quiz: { ...summary('new', '', 0), questions: [] } }),
        'GET /api/quizzes/new': reply(200, { quiz: { ...summary('new', '', 0), questions: [] } }),
      })
      const router = renderDashboard()
      await screen.findByRole('heading', { name: 'Friday pub quiz' })
      fireEvent.click(main().getByRole('button', { name: 'New quiz' }))
      await waitFor(() => expect(router.state.location.pathname).toBe('/host/quizzes/new'))
      expect(fetch).toHaveBeenCalledWith('/api/quizzes', expect.objectContaining({ method: 'POST', body: '{}' }))
    })

    it('stays and says so when the quiz cannot be created', async () => {
      fakeApi(host, { [LIST]: reply(200, { quizzes: [friday] }), 'POST /api/quizzes': reply(401, { code: 'not_logged_in', message: 'x' }) })
      const router = renderDashboard()
      await screen.findByRole('heading', { name: 'Friday pub quiz' })
      fireEvent.click(main().getByRole('button', { name: 'New quiz' }))
      expect((await main().findByRole('alert')).textContent).toContain('Please log in.')
      expect(router.state.location.pathname).toBe('/host')
    })
  })

  describe('delete', () => {
    const open = async (quizzes = [friday, student]) => {
      const fetch = fakeApi(host, {
        [LIST]: reply(200, { quizzes }),
        'DELETE /api/quizzes/q1': reply(204),
      })
      renderDashboard()
      await screen.findByRole('heading', { name: 'Friday pub quiz' })
      const button = within(card('Friday pub quiz')).getByRole('button', { name: 'Delete' })
      button.focus() // a click moves the focus in a browser
      fireEvent.click(button)
      return { fetch, dialog: screen.getByRole('dialog', { name: 'Delete this quiz?' }) }
    }

    it('asks first, naming the quiz and its questions, and starts on Cancel', async () => {
      const { dialog } = await open()
      expect(within(dialog).getByText(/“Friday pub quiz” and its 12 questions will be deleted\. This cannot be undone\./)).toBeTruthy()
      expect(document.activeElement).toBe(within(dialog).getByRole('button', { name: 'Cancel' }))
    })

    it('names an untitled quiz as such', async () => {
      fakeApi(host, { [LIST]: reply(200, { quizzes: [untitled] }) })
      renderDashboard()
      await screen.findByRole('heading', { name: 'Untitled quiz' })
      fireEvent.click(within(card('Untitled quiz')).getByRole('button', { name: 'Delete' }))
      expect(within(screen.getByRole('dialog')).getByText(/“Untitled quiz” and its 0 questions/)).toBeTruthy()
    })

    it('keeps the quiz on Cancel, and gives the focus back', async () => {
      const { fetch, dialog } = await open()
      fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
      expect(screen.queryByRole('dialog')).toBeNull()
      expect(screen.getByRole('heading', { name: 'Friday pub quiz' })).toBeTruthy()
      expect(fetch).not.toHaveBeenCalledWith('/api/quizzes/q1', expect.anything())
      expect(document.activeElement).toBe(within(card('Friday pub quiz')).getByRole('button', { name: 'Delete' }))
    })

    it('keeps the quiz on Escape', async () => {
      const { dialog } = await open()
      fireEvent.keyDown(dialog, { key: 'Escape' })
      expect(screen.queryByRole('dialog')).toBeNull()
      expect(screen.getByRole('heading', { name: 'Friday pub quiz' })).toBeTruthy()
    })

    it('keeps the focus inside while it is open', async () => {
      const { dialog } = await open()
      const cancel = within(dialog).getByRole('button', { name: 'Cancel' })
      const remove = within(dialog).getByRole('button', { name: 'Delete quiz' })
      fireEvent.keyDown(cancel, { key: 'Tab', shiftKey: true })
      expect(document.activeElement).toBe(remove)
      fireEvent.keyDown(remove, { key: 'Tab' })
      expect(document.activeElement).toBe(cancel)
      remove.focus()
      fireEvent.keyDown(remove, { key: 'Tab', shiftKey: true }) // in the middle of the loop: the browser moves it
      expect(document.activeElement).toBe(remove)
      fireEvent.keyDown(cancel, { key: 'a' })
      expect(screen.getByRole('dialog')).toBeTruthy()
    })

    it('deletes the quiz on confirm and removes its card', async () => {
      const { fetch, dialog } = await open()
      fireEvent.click(within(dialog).getByRole('button', { name: 'Delete quiz' }))
      await waitFor(() => expect(screen.queryByRole('heading', { name: 'Friday pub quiz' })).toBeNull())
      expect(screen.queryByRole('dialog')).toBeNull()
      expect(screen.getByRole('heading', { name: 'Student night' })).toBeTruthy()
      expect(fetch).toHaveBeenCalledWith('/api/quizzes/q1', expect.objectContaining({ method: 'DELETE' }))
    })

    it('shows the empty state after the last quiz is deleted', async () => {
      const { dialog } = await open([friday])
      fireEvent.click(within(dialog).getByRole('button', { name: 'Delete quiz' }))
      expect(await main().findByText('No quizzes yet')).toBeTruthy()
    })

    it('keeps the card and says so when the delete fails', async () => {
      fakeApi(host, { [LIST]: reply(200, { quizzes: [friday] }), 'DELETE /api/quizzes/q1': reply(404, { code: 'quiz_not_found', message: 'x' }) })
      renderDashboard()
      await screen.findByRole('heading', { name: 'Friday pub quiz' })
      fireEvent.click(within(card('Friday pub quiz')).getByRole('button', { name: 'Delete' }))
      fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete quiz' }))
      expect((await main().findByRole('alert')).textContent).toContain('This quiz does not exist.')
      expect(screen.queryByRole('dialog')).toBeNull()
      expect(screen.getByRole('heading', { name: 'Friday pub quiz' })).toBeTruthy()
    })
  })
})
