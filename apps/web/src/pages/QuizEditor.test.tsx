import type { Quiz } from '@pingpint/shared'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { routes } from '../routes'
import { fakeApi, host, reply } from '../test/fakeApi'

const at = '2026-12-14T10:00:00.000Z'
const option = (position: number, text: string, isCorrect = false) => ({ id: `o${position}-${text}`, position, text, isCorrect })
const question = (position: number, text: string, extra: object = {}) => ({
  id: `q${position}`,
  position,
  text,
  timeLimitSec: 20,
  points: 1000,
  options: [option(0, 'Yes', true), option(1, 'No')],
  ...extra,
})
const quiz = (extra: Partial<Quiz> = {}): Quiz => ({
  id: 'qz',
  title: 'Friday pub quiz',
  description: 'Geography',
  review: 'APPROVED',
  reviewReason: null,
  createdAt: at,
  updatedAt: at,
  questions: [question(0, 'Which river flows through Cluj?'), question(1, 'Capital of Australia?', { timeLimitSec: 30, points: 2000 })],
  ...extra,
})

const GET = 'GET /api/quizzes/qz'
const PUT = 'PUT /api/quizzes/qz'

function renderEditor(routesFor: Record<string, ReturnType<typeof reply>> = {}, path = '/host/quizzes/qz') {
  const fetch = fakeApi(host, { [GET]: reply(200, { quiz: quiz() }), [PUT]: reply(200, { quiz: quiz(), flaggedWords: [] }), ...routesFor })
  const router = createMemoryRouter(routes, { initialEntries: ['/host', path] , initialIndex: 1 })
  render(<RouterProvider router={router} />)
  return { fetch, router }
}
async function open(routesFor: Record<string, ReturnType<typeof reply>> = {}) {
  const result = renderEditor(routesFor)
  await screen.findByLabelText('Quiz title')
  return result
}

const main = () => within(screen.getByRole('main'))
const list = () => within(screen.getByRole('complementary', { name: 'Questions' }))
const panel = () => within(screen.getByRole('region', { name: /^Question \d/ }))
const type = (label: string, value: string, scope = main()) => fireEvent.change(scope.getByLabelText(label), { target: { value } })
const click = (name: string | RegExp, scope = main()) => fireEvent.click(scope.getByRole('button', { name }))
const order = () => [...screen.getByRole('complementary', { name: 'Questions' }).querySelectorAll('.preview')].map((p) => p.textContent)
const back = () => fireEvent.click(main().getByRole('link', { name: /Dashboard/ }))
const sent = (fetch: ReturnType<typeof fakeApi>) =>
  JSON.parse(fetch.mock.calls.filter(([, init]) => init?.method === 'PUT').at(-1)![1]!.body as string)
const pressed = (group: string) => panel().getByRole('group', { name: group }).querySelector('[aria-pressed="true"]')!.textContent

beforeEach(() => localStorage.clear())
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('quiz editor: loading (DS-012)', () => {
  it('keeps the page title while the quiz loads and when it is missing', async () => {
    renderEditor({ [GET]: reply(404, { code: 'quiz_not_found', message: 'x' }) })
    expect(await screen.findByRole('heading', { level: 1, name: 'Quiz editor' })).toBeTruthy()
    expect(await main().findByRole('status')).toHaveProperty('textContent', 'Loading the quiz…')
    expect((await main().findByRole('alert')).textContent).toContain('This quiz does not exist.')
    expect(main().getByRole('link', { name: /Dashboard/ }).getAttribute('href')).toBe('/host')
    expect(main().queryByLabelText('Quiz title')).toBeNull()
  })

  it('says so when the server cannot be reached', async () => {
    const fetch = fakeApi(host)
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ['/host/quizzes/qz'] })} />)
    expect((await main().findByRole('alert')).textContent).toContain("Can't reach the server.")
    fetch.mockImplementation(async (path: string) =>
      new Response(JSON.stringify(path === '/api/auth/me' ? { user: host } : { quiz: quiz() })),
    )
    click('Try again')
    expect(await main().findByLabelText('Quiz title')).toBeTruthy()
  })

  it('shows the title, the description, the questions and the first question', async () => {
    await open()
    expect((main().getByLabelText('Quiz title') as HTMLInputElement).value).toBe('Friday pub quiz')
    expect((main().getByLabelText('Description (optional)') as HTMLInputElement).value).toBe('Geography')
    expect(order()).toEqual(['Which river flows through Cluj?', 'Capital of Australia?'])
    expect(list().getByRole('button', { name: /^1/ }).getAttribute('aria-current')).toBe('true')
    expect((panel().getByLabelText('Question') as HTMLTextAreaElement).value).toBe('Which river flows through Cluj?')
    expect(pressed('Time limit')).toBe('20s')
    expect(pressed('Points')).toBe('1000')
    expect((panel().getByLabelText('Answer 1') as HTMLInputElement).value).toBe('Yes')
    expect((panel().getByLabelText('Answer 2') as HTMLInputElement).value).toBe('No')
    expect((panel().getByLabelText('Answer 1 is correct') as HTMLInputElement).checked).toBe(true)
    expect((panel().getByLabelText('Answer 2 is correct') as HTMLInputElement).checked).toBe(false)
    expect(main().queryByText(/Unsaved|Saved/)).toBeNull()
  })

  it('shows another question when it is picked', async () => {
    await open()
    click(/^2/, list())
    expect((panel().getByLabelText('Question') as HTMLTextAreaElement).value).toBe('Capital of Australia?')
    expect(pressed('Time limit')).toBe('30s')
    expect(pressed('Points')).toBe('2000')
    expect(list().getByRole('button', { name: /^2/ }).getAttribute('aria-current')).toBe('true')
  })

  it('invites to the first question when there are none', async () => {
    await open({ [GET]: reply(200, { quiz: quiz({ questions: [] }) }) })
    expect(main().getByText('No questions yet')).toBeTruthy()
    expect(main().queryByRole('region', { name: /^Question \d/ })).toBeNull()
    click('Add question', list())
    expect(order()).toEqual(['No text yet'])
  })

  it('limits the length of every text to what the server takes', async () => {
    await open()
    expect(main().getByLabelText('Quiz title').getAttribute('maxlength')).toBe('100')
    expect(main().getByLabelText('Description (optional)').getAttribute('maxlength')).toBe('500')
    expect(panel().getByLabelText('Question').getAttribute('maxlength')).toBe('300')
    expect(panel().getByLabelText('Answer 1').getAttribute('maxlength')).toBe('200')
  })
})

describe('quiz editor: questions', () => {
  it('adds a question with 4 empty answers, 20 seconds and 1000 points, and shows it', async () => {
    await open()
    click('Add question', list())
    expect(order()).toHaveLength(3)
    expect(list().getByRole('button', { name: /^3/ }).getAttribute('aria-current')).toBe('true')
    expect((panel().getByLabelText('Question') as HTMLTextAreaElement).value).toBe('')
    expect(panel().getAllByRole('textbox', { name: /^Answer \d$/ })).toHaveLength(4)
    expect(pressed('Time limit')).toBe('20s')
    expect(pressed('Points')).toBe('1000')
    expect(panel().getAllByRole('radio').every((radio) => !(radio as HTMLInputElement).checked)).toBe(true)
    expect(main().getByText('Unsaved changes')).toBeTruthy()
  })

  it('shows an empty question in the list as having no text yet', async () => {
    await open()
    click('Add question', list())
    expect(list().getByText('No text yet')).toBeTruthy()
  })

  it('stops at 100 questions', async () => {
    const many = Array.from({ length: 100 }, (_, i) => question(i, `Question ${i}`))
    await open({ [GET]: reply(200, { quiz: quiz({ questions: many }) }) })
    const add = list().getByRole('button', { name: 'Add question' }) as HTMLButtonElement
    expect(add.disabled).toBe(true)
    expect(list().getByText('At most 100 questions.')).toBeTruthy()
  })

  it('deletes the selected question and selects the one that takes its place', async () => {
    await open()
    click('Delete question 1', list())
    expect(order()).toEqual(['Capital of Australia?'])
    expect((panel().getByLabelText('Question') as HTMLTextAreaElement).value).toBe('Capital of Australia?')
  })

  it('selects the one before when the last question is deleted, and shows the empty state after the only one', async () => {
    await open()
    click(/^2/, list())
    click('Delete question 2', list())
    expect((panel().getByLabelText('Question') as HTMLTextAreaElement).value).toBe('Which river flows through Cluj?')
    click('Delete question 1', list())
    expect(order()).toEqual([])
    expect(main().getByText('No questions yet')).toBeTruthy()
  })

  it('offers the buttons of the selected question only', async () => {
    await open()
    expect(list().getAllByRole('button', { name: /^Move question \d (up|down)$/ })).toHaveLength(2)
    expect(list().queryByRole('button', { name: 'Delete question 2' })).toBeNull()
  })

  it('moves a question down and up, and the selection follows it', async () => {
    await open()
    expect((list().getByRole('button', { name: 'Move question 1 up' }) as HTMLButtonElement).disabled).toBe(true)
    click('Move question 1 down', list())
    expect(order()).toEqual(['Capital of Australia?', 'Which river flows through Cluj?'])
    expect(list().getByRole('button', { name: /^2/ }).getAttribute('aria-current')).toBe('true')
    expect((list().getByRole('button', { name: 'Move question 2 down' }) as HTMLButtonElement).disabled).toBe(true)
    click('Move question 2 up', list())
    expect(order()).toEqual(['Which river flows through Cluj?', 'Capital of Australia?'])
    expect(list().getByRole('button', { name: /^1/ }).getAttribute('aria-current')).toBe('true')
  })

  it('keeps what was typed in a question when it moves', async () => {
    await open()
    type('Question', 'Changed?', panel())
    click('Move question 1 down', list())
    expect((panel().getByLabelText('Question') as HTMLTextAreaElement).value).toBe('Changed?')
    expect(order()[1]).toBe('Changed?')
  })

  it('gives the question list the full text as a tooltip', async () => {
    await open()
    expect(list().getByText('Which river flows through Cluj?').getAttribute('title')).toBe('Which river flows through Cluj?')
  })
})

describe('quiz editor: one question', () => {
  it('sets the time limit and the points', async () => {
    await open()
    click('45s', panel())
    click('2000', panel())
    expect(pressed('Time limit')).toBe('45s')
    expect(pressed('Points')).toBe('2000')
    expect(panel().getAllByRole('button', { name: /\ds$/ })).toHaveLength(5)
  })

  it('keeps a value the buttons do not offer, so it is not lost', async () => {
    await open({ [GET]: reply(200, { quiz: quiz({ questions: [question(0, 'Q?', { timeLimitSec: 25, points: 500 })] }) }) })
    expect(pressed('Time limit')).toBe('25s')
    expect(pressed('Points')).toBe('500')
    expect(panel().getAllByRole('button', { name: /\ds$/ }).map((b) => b.textContent)).toEqual(['10s', '20s', '25s', '30s', '45s', '60s'])
  })

  it('marks one answer correct, and only one', async () => {
    await open()
    fireEvent.click(panel().getByLabelText('Answer 2 is correct'))
    expect((panel().getByLabelText('Answer 1 is correct') as HTMLInputElement).checked).toBe(false)
    expect((panel().getByLabelText('Answer 2 is correct') as HTMLInputElement).checked).toBe(true)
  })

  it('adds answers up to 4, then the button is off', async () => {
    await open()
    expect(panel().getByText('2 to 4 answers')).toBeTruthy()
    click('Add answer', panel())
    click('Add answer', panel())
    expect(panel().getAllByRole('textbox', { name: /^Answer \d$/ })).toHaveLength(4)
    expect((panel().getByRole('button', { name: 'Add answer' }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('removes answers down to 2, then the buttons are off', async () => {
    await open()
    click('Add answer', panel())
    click('Remove answer 3', panel())
    expect(panel().getAllByRole('textbox', { name: /^Answer \d$/ })).toHaveLength(2)
    expect((panel().getByRole('button', { name: 'Remove answer 1' }) as HTMLButtonElement).disabled).toBe(true)
    expect((panel().getByRole('button', { name: 'Remove answer 2' }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('leaves no answer correct when the correct one is removed', async () => {
    await open()
    click('Add answer', panel())
    click('Remove answer 1', panel())
    expect(panel().getAllByRole('radio').every((radio) => !(radio as HTMLInputElement).checked)).toBe(true)
    expect(list().getByText('Unfinished question')).toBeTruthy()
  })

  it('shows what is typed', async () => {
    await open()
    type('Answer 2', 'Maybe', panel())
    expect((panel().getByLabelText('Answer 2') as HTMLInputElement).value).toBe('Maybe')
  })
})

describe('quiz editor: unfinished questions are warned about, never blocked', () => {
  const unfinished = () =>
    quiz({
      title: '',
      questions: [
        question(0, 'Complete?'),
        question(1, '', { options: [option(0, 'a'), option(1, ''), option(2, ' ')] }),
        question(2, 'Short?', { options: [option(0, 'a', true)] }),
      ],
    })

  it('marks the unfinished questions in the list, and no other', async () => {
    await open({ [GET]: reply(200, { quiz: unfinished() }) })
    const mark = (n: number) => within(list().getByRole('button', { name: new RegExp(`^${n}`) })).queryByText('Unfinished question')
    expect(mark(1)).toBeNull()
    expect(mark(2)).toBeTruthy()
    expect(mark(3)).toBeTruthy()
  })

  it('writes the problems down only after a save, for the selected question', async () => {
    const { fetch } = await open({ [GET]: reply(200, { quiz: unfinished() }), [PUT]: reply(200, { quiz: unfinished(), flaggedWords: [] }) })
    expect(main().queryByText('This question is unfinished:')).toBeNull()
    click(/^2/, list())
    expect(main().queryByText('This question is unfinished:')).toBeNull()
    click('Save')
    expect(await main().findByText('This question is unfinished:')).toBeTruthy()
    expect(main().getByText('The question has no text.')).toBeTruthy()
    expect(main().getByText('2 answers are empty.')).toBeTruthy()
    expect(main().getByText('No answer is marked correct.')).toBeTruthy()
    expect(main().getByText('This quiz has no title.')).toBeTruthy()
    expect(panel().getByLabelText('Answer 1').getAttribute('aria-invalid')).toBeNull()
    expect(panel().getByLabelText('Answer 2').getAttribute('aria-invalid')).toBe('true')
    expect(panel().getByLabelText('Question').getAttribute('aria-invalid')).toBe('true')
    expect(fetch).toHaveBeenCalledWith('/api/quizzes/qz', expect.objectContaining({ method: 'PUT' }))

    click(/^3/, list())
    expect(main().getByText('Add at least 2 answers.')).toBeTruthy()
    expect(main().queryByText('The question has no text.')).toBeNull()
    click(/^1/, list())
    expect(main().queryByText('This question is unfinished:')).toBeNull()
  })

  it('says one answer is empty in the singular', async () => {
    await open({ [GET]: reply(200, { quiz: quiz({ questions: [question(0, 'Q?', { options: [option(0, 'a', true), option(1, '')] })] }) }) })
    click('Save')
    expect(await main().findByText('One answer is empty.')).toBeTruthy()
  })

  it('does not warn about the title once it is filled in', async () => {
    await open({ [GET]: reply(200, { quiz: unfinished() }) })
    click('Save')
    await main().findByText('This quiz has no title.')
    type('Quiz title', 'Now named')
    expect(main().queryByText('This quiz has no title.')).toBeNull()
  })
})

describe('quiz editor: saving', () => {
  it('sends the whole quiz, then shows it as saved with the values the server kept', async () => {
    const saved = quiz({ title: 'Trimmed', questions: [question(0, 'Q?')] })
    const { fetch } = await open({ [PUT]: reply(200, { quiz: saved, flaggedWords: [] }) })
    type('Quiz title', '  Trimmed  ')
    type('Description (optional)', '')
    expect(main().getByText('Unsaved changes')).toBeTruthy()
    click('Delete question 1', list())
    click(/^1/, list())
    type('Question', 'Q?', panel())
    click('Save')
    await waitFor(() => expect(main().getByText('Saved')).toBeTruthy())
    expect(sent(fetch)).toEqual({
      title: '  Trimmed  ',
      description: '',
      questions: [
        {
          text: 'Q?',
          timeLimitSec: 30,
          points: 2000,
          options: [
            { text: 'Yes', isCorrect: true },
            { text: 'No', isCorrect: false },
          ],
        },
      ],
    })
    expect((main().getByLabelText('Quiz title') as HTMLInputElement).value).toBe('Trimmed')
    expect(main().queryByText('Unsaved changes')).toBeNull()
    type('Quiz title', 'Trimmed again')
    expect(main().getByText('Unsaved changes')).toBeTruthy()
    expect(main().queryByText('Saved')).toBeNull()
  })

  it('shows that it is saving, and cannot be started twice', async () => {
    let finish!: () => void
    const { fetch } = await open()
    fetch.mockImplementation(async () => {
      await new Promise<void>((resolve) => (finish = resolve))
      return new Response(JSON.stringify({ quiz: quiz(), flaggedWords: [] }))
    })
    type('Quiz title', 'New name')
    click('Save')
    expect(main().getByText('Saving…')).toBeTruthy()
    expect((main().getByRole('button', { name: 'Save' }) as HTMLButtonElement).disabled).toBe(true)
    await act(async () => finish())
    expect((main().getByRole('button', { name: 'Save' }) as HTMLButtonElement).disabled).toBe(false)
  })

  it('keeps what was typed while the save was running, as unsaved', async () => {
    let finish!: () => void
    const { fetch } = await open()
    fetch.mockImplementation(async () => {
      await new Promise<void>((resolve) => (finish = resolve))
      return new Response(JSON.stringify({ quiz: quiz({ title: 'First' }), flaggedWords: [] }))
    })
    type('Quiz title', 'First')
    click('Save')
    type('Quiz title', 'First, then more')
    await act(async () => finish())
    expect((main().getByLabelText('Quiz title') as HTMLInputElement).value).toBe('First, then more')
    expect(main().getByText('Unsaved changes')).toBeTruthy()
  })

  it('keeps every change and says what went wrong when the save fails, and saves on the next try', async () => {
    const { fetch } = await open({ [PUT]: reply(401, { code: 'not_logged_in', message: 'x' }) })
    type('Quiz title', 'Mine')
    click('Save')
    expect((await main().findByRole('alert')).textContent).toContain('Please log in.')
    expect((main().getByLabelText('Quiz title') as HTMLInputElement).value).toBe('Mine')
    expect(main().getByText('Unsaved changes')).toBeTruthy()

    fetch.mockImplementation(async () => new Response(JSON.stringify({ quiz: quiz({ title: 'Mine' }), flaggedWords: [] })))
    click('Save')
    await waitFor(() => expect(main().getByText('Saved')).toBeTruthy())
    expect(main().queryByRole('alert')).toBeNull()
  })

  it('writes the words of the other language when it is switched', async () => {
    await open()
    fireEvent.click(within(screen.getByRole('banner')).getByRole('button', { name: 'Română' }))
    expect(main().getByLabelText('Titlul quiz-ului')).toBeTruthy()
    expect(main().getByRole('button', { name: 'Salvează' })).toBeTruthy()
  })
})

describe('quiz editor: review notice (DS-021, D-038)', () => {
  const flagged = (words: string[]) => reply(200, { quiz: quiz({ review: 'PENDING_REVIEW' }), flaggedWords: words })

  it('names the forbidden words after a save that finds them, and says the quiz waits for an admin', async () => {
    await open({ [PUT]: flagged(['casino', 'tigara']) })
    type('Quiz title', 'Casino night')
    click('Save')
    const notice = (await main().findByText('Saved, but this quiz needs an admin’s review.')).closest('.alert') as HTMLElement
    expect(within(notice).getAllByRole('listitem').map((item) => item.textContent)).toEqual(['casino', 'tigara'])
    expect(notice.textContent).toContain('These words are not allowed:')
    expect(notice.textContent).toContain('can’t be hosted')
    expect(notice.textContent).toContain('The admin has been notified.')
    expect(main().getByText('Saved')).toBeTruthy()
  })

  it('shows nothing extra after a clean save', async () => {
    await open()
    type('Quiz title', 'Changed')
    click('Save')
    await waitFor(() => expect(main().getByText('Saved')).toBeTruthy())
    expect(main().queryByText(/needs an admin/)).toBeNull()
  })

  it('takes the notice away when the next save is clean', async () => {
    await open({ [PUT]: flagged(['casino']) })
    type('Quiz title', 'Casino night')
    click('Save')
    await main().findByText(/needs an admin/)
    fakeApi(host, { [GET]: reply(200, { quiz: quiz() }), [PUT]: reply(200, { quiz: quiz(), flaggedWords: [] }) })
    type('Quiz title', 'Quiz night')
    click('Save')
    await waitFor(() => expect(main().queryByText(/needs an admin/)).toBeNull())
  })

  it('takes the notice away when the next save fails, and shows the error instead', async () => {
    await open({ [PUT]: flagged(['casino']) })
    type('Quiz title', 'Casino night')
    click('Save')
    await main().findByText(/needs an admin/)
    fakeApi(host, { [GET]: reply(200, { quiz: quiz() }), [PUT]: reply(500, { code: 'server_error', message: 'x' }) })
    type('Quiz title', 'Another')
    click('Save')
    await main().findByRole('alert')
    expect(main().queryByText(/needs an admin/)).toBeNull()
  })
})

describe('quiz editor: leaving with unsaved changes', () => {
  it('asks before going back to the dashboard, and stays on Stay', async () => {
    const { router } = await open()
    type('Quiz title', 'Changed')
    back()
    const dialog = screen.getByRole('dialog', { name: 'Leave without saving?' })
    expect(within(dialog).getByText('Your changes to this quiz will be lost.')).toBeTruthy()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Keep editing' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(router.state.location.pathname).toBe('/host/quizzes/qz')
    expect((main().getByLabelText('Quiz title') as HTMLInputElement).value).toBe('Changed')
  })

  it('leaves on Leave', async () => {
    const { router } = await open()
    type('Quiz title', 'Changed')
    back()
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Leave' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/host'))
  })

  it('asks for the other ways out too, such as the brand link', async () => {
    await open()
    type('Quiz title', 'Changed')
    fireEvent.click(within(screen.getByRole('banner')).getByRole('link', { name: /PingPint/ }))
    expect(screen.getByRole('dialog', { name: 'Leave without saving?' })).toBeTruthy()
  })

  it('does not ask when nothing changed, or after a save', async () => {
    const { router } = await open()
    back()
    await waitFor(() => expect(router.state.location.pathname).toBe('/host'))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('does not ask once the changes are saved', async () => {
    const { router } = await open({ [PUT]: reply(200, { quiz: quiz({ title: 'Changed' }), flaggedWords: [] }) })
    type('Quiz title', 'Changed')
    click('Save')
    await waitFor(() => expect(main().getByText('Saved')).toBeTruthy())
    back()
    await waitFor(() => expect(router.state.location.pathname).toBe('/host'))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('makes the browser ask before a reload or closing the tab, while there are unsaved changes', async () => {
    await open()
    const clean = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(clean)
    expect(clean.defaultPrevented).toBe(false)
    type('Quiz title', 'Changed')
    const dirty = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(dirty)
    expect(dirty.defaultPrevented).toBe(true)
    cleanup()
    const gone = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(gone)
    expect(gone.defaultPrevented).toBe(false)
  })

  it('asks before logging out, and logs out only on confirm', async () => {
    const { fetch, router } = await open({ 'POST /api/auth/logout': reply(204) })
    type('Quiz title', 'Changed')
    fireEvent.click(within(screen.getByRole('banner')).getByRole('button', { name: 'Log out' }))
    const dialog = screen.getByRole('dialog', { name: 'Log out without saving?' })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Keep editing' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(fetch).not.toHaveBeenCalledWith('/api/auth/logout', expect.anything())

    fireEvent.click(within(screen.getByRole('banner')).getByRole('button', { name: 'Log out' }))
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Log out' }))
    await waitFor(() => expect(fetch).toHaveBeenCalledWith('/api/auth/logout', expect.objectContaining({ method: 'POST' })))
    await waitFor(() => expect(router.state.location.pathname).toBe('/'))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('logs out at once when there is nothing unsaved', async () => {
    const { fetch } = await open({ 'POST /api/auth/logout': reply(204) })
    fireEvent.click(within(screen.getByRole('banner')).getByRole('button', { name: 'Log out' }))
    await waitFor(() => expect(fetch).toHaveBeenCalledWith('/api/auth/logout', expect.anything()))
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})
