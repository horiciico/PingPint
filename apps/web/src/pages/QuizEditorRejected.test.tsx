import type { Quiz } from '@pingpint/shared'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { routes } from '../routes'
import { fakeApi, host, reply } from '../test/fakeApi'

const at = '2026-12-14T10:00:00.000Z'
const quiz = (extra: Partial<Quiz> = {}): Quiz => ({
  id: 'qz',
  title: 'Casino night',
  description: null,
  review: 'REJECTED',
  reviewReason: 'Contains bad language aimed at other players.',
  createdAt: at,
  updatedAt: at,
  questions: [],
  ...extra,
})
const GET = 'GET /api/quizzes/qz'
const PUT = 'PUT /api/quizzes/qz'
const REQUEST = 'POST /api/quizzes/qz/review-request'

async function open(routesFor: Record<string, ReturnType<typeof reply>> = {}, saved = quiz()) {
  const fetch = fakeApi(host, { [GET]: reply(200, { quiz: saved }), ...routesFor })
  const router = createMemoryRouter(routes, { initialEntries: ['/host', '/host/quizzes/qz'], initialIndex: 1 })
  render(<RouterProvider router={router} />)
  await screen.findByLabelText('Quiz title')
  return fetch
}
const main = () => within(screen.getByRole('main'))
const notice = () => main().getByText('An admin rejected this quiz.').closest('.alert') as HTMLElement
const requestButton = () => main().getByRole('button', { name: /Request another review|Requesting…/ }) as HTMLButtonElement

beforeEach(() => localStorage.clear())
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('quiz editor: a rejected quiz (DS-025, D-039)', () => {
  it('shows the reason, what it means and a button to ask again', async () => {
    await open()
    expect(within(notice()).getByText('Contains bad language aimed at other players.').tagName).toBe('BLOCKQUOTE')
    expect(notice().textContent).toContain('only an admin’s approval lets you host it')
    expect(notice().textContent).toContain('Changing the text does not lift the rejection')
    expect(requestButton().disabled).toBe(false)
  })

  it('shows no notice for a quiz that is not rejected', async () => {
    await open({}, quiz({ review: 'APPROVED', reviewReason: null }))
    expect(main().queryByText('An admin rejected this quiz.')).toBeNull()
    expect(main().queryByRole('button', { name: 'Request another review' })).toBeNull()
  })

  it('asks for another review with no change, and says that it waits', async () => {
    const fetch = await open({ [REQUEST]: reply(200, { quiz: quiz({ review: 'PENDING_REVIEW' }), flaggedWords: [] }) })
    fireEvent.click(requestButton())
    expect(await main().findByText('Review requested.')).toBeTruthy()
    expect(main().getByText(/An admin will look at this quiz again\. Until it is approved, the quiz cannot be hosted\./)).toBeTruthy()
    expect(main().queryByText('An admin rejected this quiz.')).toBeNull()
    expect(fetch.mock.calls.filter(([, init]) => init?.method === 'POST')).toHaveLength(1)
    expect(fetch.mock.calls.some(([, init]) => init?.method === 'PUT')).toBe(false)
  })

  it('locks the button while it sends', async () => {
    await open({ [REQUEST]: reply(200, { quiz: quiz({ review: 'PENDING_REVIEW' }), flaggedWords: [] }) })
    fireEvent.click(requestButton())
    expect(requestButton().textContent).toBe('Requesting…')
    expect(requestButton().disabled).toBe(true)
    await main().findByText('Review requested.')
  })

  it('says what went wrong, keeps the notice and lets the host try again', async () => {
    await open({ [REQUEST]: reply(500, { code: 'server_error' }) })
    fireEvent.click(requestButton())
    expect((await within(notice()).findByRole('alert')).textContent).toContain('Something went wrong')
    expect(requestButton().disabled).toBe(false)
  })

  it('says that the quiz was not rejected when someone approved it meanwhile', async () => {
    await open({ [REQUEST]: reply(409, { code: 'quiz_not_rejected' }) })
    fireEvent.click(requestButton())
    expect((await within(notice()).findByRole('alert')).textContent).toBe('This quiz was not rejected.')
  })

  it('keeps the notice after a save, and does not warn about words the admin already knows', async () => {
    await open({ [PUT]: reply(200, { quiz: quiz(), flaggedWords: ['casino'] }) })
    fireEvent.change(main().getByLabelText('Quiz title'), { target: { value: 'Casino night 2' } })
    fireEvent.click(main().getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(main().getByText('Saved')).toBeTruthy())
    expect(main().getByText('An admin rejected this quiz.')).toBeTruthy()
    expect(main().queryByText(/needs an admin/)).toBeNull()
  })

  it('shows that the review was requested when the host opens a quiz that waits again', async () => {
    await open({}, quiz({ review: 'PENDING_REVIEW' }))
    expect(main().getByText('Review requested.')).toBeTruthy()
    expect(main().queryByRole('button', { name: 'Request another review' })).toBeNull()
  })

  it('does not say review requested for a quiz held for a forbidden word that was never rejected', async () => {
    await open({}, quiz({ review: 'PENDING_REVIEW', reviewReason: null }))
    expect(main().queryByText('Review requested.')).toBeNull()
  })
})
