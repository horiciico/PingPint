import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { routes } from '../routes'
import { admin, fakeApi, reply } from '../test/fakeApi'

const w = (word: string) => ({ id: `id-${word}`, word })
const LIST = ['bet', 'casino', 'scam', 'tigara'].map(w)
const LOAD = 'GET /api/admin/words'
const ADD = 'POST /api/admin/words'

function renderWords() {
  const router = createMemoryRouter(routes, { initialEntries: ['/admin/words'] })
  render(<RouterProvider router={router} />)
  return router
}
const main = () => within(screen.getByRole('main'))
const shown = () => screen.queryAllByRole('listitem').map((li) => li.querySelector('.w')!.textContent)
const box = () => main().getByRole('textbox', { name: 'New word' }) as HTMLInputElement
const search = () => main().getByRole('searchbox', { name: 'Search words' }) as HTMLInputElement
const addButton = () => main().getByRole('button', { name: 'Add' }) as HTMLButtonElement
const type = (el: HTMLElement, value: string) => fireEvent.change(el, { target: { value } })
const load = async (words = LIST, extra: Parameters<typeof fakeApi>[1] = {}) => {
  const fetch = fakeApi(admin, { [LOAD]: reply(200, { words }), ...extra })
  const router = renderWords()
  await main().findByRole('heading', { level: 1, name: 'Forbidden words' })
  if (words.length) await main().findByRole('list')
  return { fetch, router }
}
const writes = (fetch: ReturnType<typeof fakeApi>) => fetch.mock.calls.filter(([, init]) => init?.method === 'POST' || init?.method === 'DELETE')

beforeEach(() => localStorage.clear())
afterEach(cleanup)

describe('admin: forbidden words (DS-020)', () => {
  it('shows a status while the words load, then the count and the words A to Z', async () => {
    fakeApi(admin, { [LOAD]: reply(200, { words: LIST }) })
    renderWords()
    await main().findByRole('heading', { level: 1, name: 'Forbidden words' })
    expect((await main().findByRole('status')).textContent).toBe('Loading the words…')
    await main().findByRole('list')
    expect(main().queryByRole('status')).toBeNull()
    expect(main().getByText('4 words')).toBeTruthy()
    expect(main().getByText('4 words, A to Z')).toBeTruthy()
    expect(shown()).toEqual(['bet', 'casino', 'scam', 'tigara'])
    expect(main().getByText(/capitals and diacritics do not matter/)).toBeTruthy()
  })

  it('says 1 word, in the singular', async () => {
    await load([w('bet')])
    expect(main().getByText('1 word')).toBeTruthy()
    expect(main().getByText('1 word, A to Z')).toBeTruthy()
  })

  it('goes back to the users', async () => {
    fakeApi(admin, { [LOAD]: reply(200, { words: LIST }), 'GET /api/admin/users?page=1': reply(200, { users: [], page: 1, pages: 1, total: 0 }) })
    const router = renderWords()
    fireEvent.click(await main().findByRole('link', { name: 'Users' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/users'))
  })

  it('says what went wrong when the list cannot be loaded, and tries again', async () => {
    const fetch = fakeApi(admin, { [LOAD]: reply(500, {}) })
    renderWords()
    expect((await main().findByRole('alert')).textContent).toBeTruthy()
    expect(main().queryByRole('list')).toBeNull()
    fakeApi(admin, { [LOAD]: reply(200, { words: LIST }) })
    fireEvent.click(main().getByRole('button', { name: /try again/i }))
    await main().findByRole('list')
    expect(fetch).toHaveBeenCalled()
  })

  describe('empty', () => {
    it('says the list is empty, and that nothing is held for review', async () => {
      await load([])
      expect(await main().findByText('The list is empty.')).toBeTruthy()
      expect(main().getByText('0 words')).toBeTruthy()
      expect(main().queryByRole('searchbox')).toBeNull()
      expect(main().queryByRole('list')).toBeNull()
    })

    it('leaves it when the first word is added', async () => {
      await load([], { [ADD]: reply(201, { word: w('spam') }) })
      await main().findByText('The list is empty.')
      type(box(), 'Spam')
      fireEvent.click(addButton())
      await main().findByRole('list')
      expect(shown()).toEqual(['spam'])
      expect(main().queryByText('The list is empty.')).toBeNull()
    })
  })

  describe('search', () => {
    it('filters as you type, ignoring capitals and diacritics, and counts', async () => {
      await load()
      type(search(), 'Ță')
      expect(shown()).toEqual([])
      type(search(), 'ĂR')
      expect(shown()).toEqual(['tigara'])
      expect(main().getByText('1 of 4 words')).toBeTruthy()
      type(search(), 'ca')
      expect(shown()).toEqual(['casino', 'scam'])
      expect(main().getByText('2 of 4 words')).toBeTruthy()
    })

    it('says no word matches, and brings the list back when the search is cleared', async () => {
      await load()
      type(search(), 'zzz')
      expect(main().getByText('No word matches “zzz”.')).toBeTruthy()
      expect(main().queryByRole('list')).toBeNull()
      expect(main().getByText('0 of 4 words')).toBeTruthy()
      type(search(), '')
      expect(shown()).toHaveLength(4)
      expect(main().queryByText(/No word matches/)).toBeNull()
    })

    it('keeps the search after adding or removing a word', async () => {
      await load(LIST, { [ADD]: reply(201, { word: w('casino2') }), 'DELETE /api/admin/words/id-scam': reply(204) })
      type(search(), 'ca')
      type(box(), 'casino2')
      fireEvent.click(addButton())
      await main().findByText('Word added.')
      expect(shown()).toEqual(['casino', 'casino2', 'scam'])
      fireEvent.click(main().getByRole('button', { name: 'Remove scam' }))
      await main().findByText('Word removed.')
      expect(shown()).toEqual(['casino', 'casino2'])
      expect(search().value).toBe('ca')
    })
  })

  describe('adding', () => {
    it('has Add off until there is a word', async () => {
      await load()
      expect(addButton().disabled).toBe(true)
      type(box(), '   ')
      expect(addButton().disabled).toBe(true)
      type(box(), 'a')
      expect(addButton().disabled).toBe(false)
    })

    it('sends the word as typed, empties the box, says so, and puts the word in order', async () => {
      const { fetch } = await load(LIST, { [ADD]: reply(201, { word: w('mere') }) })
      type(box(), '  Mere ')
      fireEvent.click(addButton())
      expect((await main().findByRole('status')).textContent).toContain('Word added.')
      expect(JSON.parse(writes(fetch)[0][1]!.body as string)).toEqual({ word: 'Mere' })
      expect(box().value).toBe('')
      expect(shown()).toEqual(['bet', 'casino', 'mere', 'scam', 'tigara'])
      expect(main().getByText('5 words')).toBeTruthy()
    })

    it('adds with Enter', async () => {
      const { fetch } = await load(LIST, { [ADD]: reply(201, { word: w('mere') }) })
      type(box(), 'mere')
      fireEvent.submit(box().closest('form')!)
      await main().findByText('Word added.')
      expect(writes(fetch)).toHaveLength(1)
    })

    it('locks Add while the word is sent', async () => {
      let settle!: (r: Response) => void
      const { fetch } = await load()
      const real = fetch.getMockImplementation()!
      fetch.mockImplementation(async (path: string, init?: RequestInit) =>
        init?.method === 'POST' ? new Promise<Response>((resolve) => (settle = resolve)) : real(path, init),
      )
      type(box(), 'mere')
      fireEvent.click(addButton())
      await waitFor(() => expect(addButton().disabled).toBe(true))
      fireEvent.submit(box().closest('form')!)
      expect(writes(fetch)).toHaveLength(1)
      settle(new Response(JSON.stringify({ word: w('mere') }), { status: 201 }))
      await main().findByText('Word added.')
    })

    it.each([
      ['two words', 400, { errorCodes: { word: 'word_invalid' }, code: 'invalid_fields' }, 'Use one word of 2 to 40 letters or digits.'],
      ['casino', 409, { code: 'word_exists' }, 'This word is already in the list.'],
    ])('shows what the server refused for %s under the box, and keeps what was typed', async (text, status, body, message) => {
      await load(LIST, { [ADD]: reply(status, body) })
      type(box(), text)
      fireEvent.click(addButton())
      const error = await main().findByRole('alert')
      expect(error.textContent).toBe(message)
      expect(box().value).toBe(text)
      expect(box().getAttribute('aria-invalid')).toBe('true')
      expect(box().getAttribute('aria-describedby')).toBe(error.id)
      expect(main().queryByRole('status')).toBeNull()
      expect(shown()).toEqual(['bet', 'casino', 'scam', 'tigara'])
      // Typing again clears it.
      type(box(), `${text}s`)
      expect(main().queryByRole('alert')).toBeNull()
      expect(box().getAttribute('aria-invalid')).toBeNull()
    })

    it('says so when the server cannot be reached', async () => {
      await load(LIST, { [ADD]: reply(500, {}) })
      type(box(), 'mere')
      fireEvent.click(addButton())
      expect((await main().findByRole('alert')).textContent).toBeTruthy()
    })

    it('forgets the last note when a new word is typed', async () => {
      await load(LIST, { [ADD]: reply(201, { word: w('mere') }) })
      type(box(), 'mere')
      fireEvent.click(addButton())
      await main().findByText('Word added.')
      type(box(), 'p')
      expect(main().queryByText('Word added.')).toBeNull()
    })
  })

  describe('removing', () => {
    it('removes at once, with no question, and says so', async () => {
      const { fetch } = await load(LIST, { 'DELETE /api/admin/words/id-casino': reply(204) })
      fireEvent.click(main().getByRole('button', { name: 'Remove casino' }))
      expect((await main().findByRole('status')).textContent).toContain('Word removed.')
      expect(screen.queryByRole('dialog')).toBeNull()
      expect(shown()).toEqual(['bet', 'scam', 'tigara'])
      expect(main().getByText('3 words')).toBeTruthy()
      expect(writes(fetch).map(([url, init]) => [url, init!.method])).toEqual([['/api/admin/words/id-casino', 'DELETE']])
    })

    it('shows the empty list after the last word is removed', async () => {
      await load([w('bet')], { 'DELETE /api/admin/words/id-bet': reply(204) })
      fireEvent.click(main().getByRole('button', { name: 'Remove bet' }))
      await main().findByText('The list is empty.')
    })

    it('keeps the word and says what went wrong', async () => {
      await load(LIST, { 'DELETE /api/admin/words/id-bet': reply(404, { code: 'word_not_found' }) })
      fireEvent.click(main().getByRole('button', { name: 'Remove bet' }))
      expect((await main().findByRole('alert')).textContent).toContain('This word does not exist.')
      expect(shown()).toContain('bet')
      expect(main().queryByRole('status')).toBeNull()
    })

    it('forgets the error on the next try', async () => {
      await load(LIST, { 'DELETE /api/admin/words/id-bet': reply(404, { code: 'word_not_found' }), 'DELETE /api/admin/words/id-scam': reply(204) })
      fireEvent.click(main().getByRole('button', { name: 'Remove bet' }))
      await main().findByRole('alert')
      fireEvent.click(main().getByRole('button', { name: 'Remove scam' }))
      await main().findByText('Word removed.')
      expect(main().queryByRole('alert')).toBeNull()
    })
  })

  it('is written in Romanian', async () => {
    localStorage.setItem('pp-lang', 'ro')
    fakeApi(admin, { [LOAD]: reply(200, { words: LIST }), [ADD]: reply(409, { code: 'word_exists' }) })
    renderWords()
    expect(await main().findByRole('heading', { level: 1, name: 'Cuvinte interzise' })).toBeTruthy()
    await main().findByRole('list')
    expect(main().getByText('4 cuvinte, de la A la Z')).toBeTruthy()
    type(main().getByRole('textbox', { name: 'Cuvânt nou' }), 'casino')
    fireEvent.click(main().getByRole('button', { name: 'Adaugă' }))
    expect((await main().findByRole('alert')).textContent).toBe('Cuvântul este deja în listă.')
    type(main().getByRole('searchbox', { name: 'Caută cuvinte' }), 'zzz')
    expect(main().getByText('Niciun cuvânt nu se potrivește cu „zzz”.')).toBeTruthy()
    expect(within(screen.getByRole('main')).queryAllByRole('button', { name: /^Șterge/ })).toHaveLength(0)
  })

  it.each([
    [1, '1 cuvânt'],
    [4, '4 cuvinte'],
    [20, '20 de cuvinte'],
  ])('counts %i words in Romanian: %s', async (n, text) => {
    localStorage.setItem('pp-lang', 'ro')
    fakeApi(admin, { [LOAD]: reply(200, { words: Array.from({ length: n }, (_, i) => w(`w${String(i).padStart(2, '0')}`)) }) })
    renderWords()
    await main().findByRole('list')
    expect(main().getAllByText(new RegExp(`^${text}`)).length).toBeGreaterThan(0)
  })
})
