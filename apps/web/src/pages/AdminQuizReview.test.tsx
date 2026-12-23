import type { AdminQuizView, Quiz } from '@pingpint/shared'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { routes } from '../routes'
import { admin, fakeApi, reply } from '../test/fakeApi'

const quiz = (extra: Partial<Quiz> = {}): Quiz => ({
  id: 'q1',
  title: 'Casino night',
  description: null,
  review: 'PENDING_REVIEW',
  reviewReason: null,
  createdAt: '2026-12-02T10:00:00.000Z',
  updatedAt: '2026-12-18T10:00:00.000Z',
  questions: [],
  ...extra,
})
const view = (extra: Partial<Quiz> = {}): AdminQuizView => ({ owner: { id: 'u7', name: 'Ana Popescu' }, quiz: quiz(extra), words: WORDS })
const GET = 'GET /api/admin/quizzes/q1'
const PUT = 'PUT /api/admin/quizzes/q1/review'
const WORDS = ['casino', 'tigara']

function open(routesFor: Record<string, ReturnType<typeof reply>> = {}, words = WORDS) {
  const fetch = fakeApi(admin, { [GET]: reply(200, { ...view(), words }), ...routesFor })
  const router = createMemoryRouter(routes, { initialEntries: ['/admin/quizzes/q1'] })
  render(<RouterProvider router={router} />)
  return { fetch, router }
}
const main = () => within(screen.getByRole('main'))
const dialog = () => within(screen.getByRole('dialog'))
const sent = (fetch: ReturnType<typeof fakeApi>) =>
  fetch.mock.calls.filter(([, init]) => init?.method === 'PUT').map(([, init]) => JSON.parse(init!.body as string))
const askReject = async () => {
  await main().findByRole('heading', { level: 1 })
  fireEvent.click(main().getByRole('button', { name: 'Reject' }))
}
const typeReason = (value: string) => fireEvent.change(dialog().getByRole('textbox', { name: 'Reason' }), { target: { value } })

beforeEach(() => localStorage.clear())
afterEach(cleanup)

describe('admin: deciding on a quiz in review (DS-024, D-039)', () => {
  it('shows a quiz that waits with its words, and Approve and Reject', async () => {
    open()
    const panel = (await main().findByRole('region', { name: 'This quiz waits for your decision' })) as HTMLElement
    expect(within(panel).getByText('It holds these forbidden words:')).toBeTruthy()
    expect(within(panel).getAllByRole('listitem').map((chip) => chip.textContent)).toEqual(WORDS)
    expect(within(panel).getByRole('button', { name: 'Approve' })).toBeTruthy()
    expect(within(panel).getByRole('button', { name: 'Reject' })).toBeTruthy()
    expect(main().getByText('Under review')).toBeTruthy()
    expect(main().getByRole('button', { name: 'Delete quiz' })).toBeTruthy()
  })

  it('shows a rejected quiz with its badge, and no buttons to decide', async () => {
    open({ [GET]: reply(200, { ...view({ review: 'REJECTED', reviewReason: 'No' }), words: WORDS }) })
    await main().findByRole('heading', { level: 1 })
    expect(main().getByText('Rejected')).toBeTruthy()
    expect(main().queryByRole('button', { name: 'Approve' })).toBeNull()
    expect(main().queryByRole('region', { name: 'This quiz waits for your decision' })).toBeNull()
  })

  it('shows an ordinary approved quiz as it was before: no badge, no panel', async () => {
    open({ [GET]: reply(200, { ...view({ review: 'APPROVED' }), words: [] }) })
    await main().findByRole('heading', { level: 1 })
    expect(main().queryByText('Approved')).toBeNull()
    expect(main().queryByText('Under review')).toBeNull()
    expect(main().queryByRole('region', { name: 'This quiz waits for your decision' })).toBeNull()
  })

  it('shows the reason of a rejected quiz', async () => {
    open({ [GET]: reply(200, { ...view({ review: 'REJECTED', reviewReason: 'Not for a pub' }), words: WORDS }) })
    await main().findByRole('heading', { level: 1 })
    expect(main().getByText('Rejected:').parentElement!.textContent).toBe('Rejected: Not for a pub')
  })

  describe('approving', () => {
    it('approves with one click, says so, and shows the new state', async () => {
      const { fetch } = open({ [PUT]: reply(200, { quiz: quiz({ review: 'APPROVED' }) }) })
      fireEvent.click(await main().findByRole('button', { name: 'Approve' }))
      expect((await main().findByText('Quiz approved.')).closest('[role=status]')).toBeTruthy()
      expect(sent(fetch)).toEqual([{ decision: 'APPROVED' }])
      expect(main().queryByRole('button', { name: 'Approve' })).toBeNull()
      expect(main().getByText('Approved')).toBeTruthy()
    })

    it('says what went wrong and keeps the buttons', async () => {
      open({ [PUT]: reply(500, { code: 'server_error' }) })
      fireEvent.click(await main().findByRole('button', { name: 'Approve' }))
      expect((await main().findByRole('alert')).textContent).toContain('Something went wrong')
      expect((main().getByRole('button', { name: 'Approve' }) as HTMLButtonElement).disabled).toBe(false)
    })

    it('says another admin decided first, and shows the quiz as it is now', async () => {
      open()
      const approve = await main().findByRole('button', { name: 'Approve' })
      fakeApi(admin, {
        [GET]: reply(200, { ...view({ review: 'REJECTED', reviewReason: 'Their reason' }), words: WORDS }),
        [PUT]: reply(409, { code: 'quiz_not_pending' }),
      })
      fireEvent.click(approve)
      expect(await main().findByText('Another admin has already decided on this quiz.')).toBeTruthy()
      expect((await main().findByText('Rejected:')).parentElement!.textContent).toBe('Rejected: Their reason')
      expect(main().queryByRole('button', { name: 'Approve' })).toBeNull()
    })
  })

  describe('rejecting', () => {
    it('asks for a reason, and keeps Reject quiz off until there is one', async () => {
      open()
      await askReject()
      expect(dialog().getByRole('heading', { name: 'Reject “Casino night”?' })).toBeTruthy()
      expect(dialog().getByText(/The quiz is kept, but it cannot be hosted\. Ana Popescu will see your reason/)).toBeTruthy()
      const confirm = dialog().getByRole('button', { name: 'Reject quiz' }) as HTMLButtonElement
      expect(confirm.disabled).toBe(true)
      typeReason('   ')
      expect(confirm.disabled).toBe(true)
      typeReason('Bad language')
      expect(confirm.disabled).toBe(false)
      expect(dialog().getByText('12 / 255')).toBeTruthy()
    })

    it('names a quiz without a title in the dialog', async () => {
      open({ [GET]: reply(200, { ...view({ title: '' }), words: WORDS }) })
      await askReject()
      expect(dialog().getByRole('heading', { name: 'Reject “Untitled quiz”?' })).toBeTruthy()
    })

    it('stops at 255 characters', async () => {
      open()
      await askReject()
      expect((dialog().getByRole('textbox', { name: 'Reason' }) as HTMLTextAreaElement).maxLength).toBe(255)
    })

    it('sends the trimmed reason, then says so and shows the reason', async () => {
      const { fetch } = open({ [PUT]: reply(200, { quiz: quiz({ review: 'REJECTED', reviewReason: 'Bad language' }) }) })
      await askReject()
      typeReason('  Bad language  ')
      fireEvent.click(dialog().getByRole('button', { name: 'Reject quiz' }))
      expect(await main().findByText('Quiz rejected. Ana Popescu will see your reason and can ask for another review.')).toBeTruthy()
      expect(sent(fetch)).toEqual([{ decision: 'REJECTED', reason: 'Bad language' }])
      expect(screen.queryByRole('dialog')).toBeNull()
      expect(main().getByText('Rejected:').parentElement!.textContent).toBe('Rejected: Bad language')
      expect(main().queryByRole('button', { name: 'Reject' })).toBeNull()
    })

    it('locks the dialog while it sends', async () => {
      open({ [PUT]: reply(200, { quiz: quiz({ review: 'REJECTED', reviewReason: 'x' }) }) })
      await askReject()
      typeReason('x')
      fireEvent.click(dialog().getByRole('button', { name: 'Reject quiz' }))
      expect((dialog().getByRole('button', { name: 'Rejecting…' }) as HTMLButtonElement).disabled).toBe(true)
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    })

    it('says what went wrong, keeps the dialog and the text, and lets the admin try again', async () => {
      open({ [PUT]: reply(500, { code: 'server_error' }) })
      await askReject()
      typeReason('Bad language')
      fireEvent.click(dialog().getByRole('button', { name: 'Reject quiz' }))
      expect((await dialog().findByRole('alert')).textContent).toContain('Something went wrong')
      expect((dialog().getByRole('textbox', { name: 'Reason' }) as HTMLTextAreaElement).value).toBe('Bad language')
      expect((dialog().getByRole('button', { name: 'Reject quiz' }) as HTMLButtonElement).disabled).toBe(false)
    })

    it('starts empty each time, and Cancel closes it without sending', async () => {
      const { fetch } = open()
      await askReject()
      typeReason('Draft')
      fireEvent.click(dialog().getByRole('button', { name: 'Cancel' }))
      expect(screen.queryByRole('dialog')).toBeNull()
      fireEvent.click(main().getByRole('button', { name: 'Reject' }))
      expect((dialog().getByRole('textbox', { name: 'Reason' }) as HTMLTextAreaElement).value).toBe('')
      expect(sent(fetch)).toEqual([])
    })

    it('says another admin decided first, and closes the dialog', async () => {
      open()
      await askReject()
      typeReason('Late')
      fakeApi(admin, { [GET]: reply(200, { ...view({ review: 'APPROVED' }), words: WORDS }), [PUT]: reply(409, { code: 'quiz_not_pending' }) })
      fireEvent.click(dialog().getByRole('button', { name: 'Reject quiz' }))
      expect(await main().findByText('Another admin has already decided on this quiz.')).toBeTruthy()
      expect(screen.queryByRole('dialog')).toBeNull()
    })
  })
})
