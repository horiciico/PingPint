import type { AdminStats } from '@pingpint/shared'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { routes } from '../routes'
import { admin, fakeApi, host, reply } from '../test/fakeApi'

// 2026-12-23 is a Wednesday; noon keeps the weekday the same in every time zone.
const stats = (extra: Partial<AdminStats> = {}, perDay = [1, 0, 2, 1, 6, 0, 2]): AdminStats => ({
  pendingReviews: 3,
  newUsers: { total: perDay.reduce((sum, n) => sum + n, 0), perDay, until: '2026-12-23T12:00:00.000Z' },
  ...extra,
})
const STATS = 'GET /api/admin/stats'

function open(path = '/admin') {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(<RouterProvider router={router} />)
  return router
}
const main = () => within(screen.getByRole('main'))
const card = async (name: string) => (await main().findByRole('region', { name })) as HTMLElement

beforeEach(() => localStorage.clear())
afterEach(cleanup)

describe('admin: the dashboard (DS-027, D-041)', () => {
  it('is where an admin lands, with the title', async () => {
    fakeApi(admin, { [STATS]: reply(200, stats()) })
    open()
    expect(await main().findByRole('heading', { level: 1, name: 'Dashboard' })).toBeTruthy()
    expect(main().getByText('Where the platform stands right now')).toBeTruthy()
  })

  it('shows a status while the numbers load', async () => {
    fakeApi(admin, { [STATS]: reply(200, stats()) })
    open()
    expect(await main().findByText('Loading the dashboard…')).toBeTruthy()
    await card('Pending reviews')
    expect(main().queryByText('Loading the dashboard…')).toBeNull()
  })

  it('shows how many quizzes wait, and links to the queue', async () => {
    fakeApi(admin, { [STATS]: reply(200, stats()) })
    open()
    const pending = within(await card('Pending reviews'))
    expect(pending.getByText('3')).toBeTruthy()
    expect(pending.getByText('quizzes wait for a decision')).toBeTruthy()
    expect(pending.getByRole('link', { name: 'Open the queue' }).getAttribute('href')).toBe('/admin/review')
  })

  it('says 1 quiz in the singular, and that nothing waits at 0 with no link', async () => {
    fakeApi(admin, { [STATS]: reply(200, stats({ pendingReviews: 1 })) })
    open()
    expect(within(await card('Pending reviews')).getByText('quiz waits for a decision')).toBeTruthy()
    cleanup()
    fakeApi(admin, { [STATS]: reply(200, stats({ pendingReviews: 0 })) })
    open()
    const none = within(await card('Pending reviews'))
    expect(await none.findByText('Nothing is waiting.')).toBeTruthy()
    expect(none.queryByRole('link')).toBeNull()
  })

  it('shows the live sessions as a placeholder until games exist', async () => {
    fakeApi(admin, { [STATS]: reply(200, stats()) })
    open()
    const live = within(await card('Live sessions Coming soon'))
    expect(live.getByText('0')).toBeTruthy()
    expect(live.getByText('Coming soon')).toBeTruthy()
    expect(live.getByText('Games that are running now will be counted here.')).toBeTruthy()
  })

  it('shows the new users of the last 7 days, with a bar for each day and the last one as Today', async () => {
    fakeApi(admin, { [STATS]: reply(200, stats()) })
    open()
    const users = within(await card('New users'))
    expect(users.getByText('12')).toBeTruthy()
    expect(users.getByText('new users in the last 7 days')).toBeTruthy()
    const bars = users.getByRole('list', { name: 'New users per day, last 7 days' })
    const days = within(bars).getAllByRole('listitem')
    expect(days.map((day) => day.querySelector('.v')!.textContent)).toEqual(['1', '0', '2', '1', '6', '0', '2'])
    // Wednesday is today; the days before it count back from there.
    expect(days.map((day) => day.querySelector('.d')!.textContent)).toEqual(['Thu', 'Fri', 'Sat', 'Sun', 'Mon', 'Tue', 'Today'])
    expect(days.map((day) => (day.querySelector('.col') as HTMLElement).style.height)).toEqual(['17%', '', '33%', '17%', '100%', '', '33%'])
    expect(days[1].querySelector('.col')!.classList.contains('zero')).toBe(true)
    expect(users.getByRole('link', { name: 'See all users' }).getAttribute('href')).toBe('/admin/users')
  })

  it('says 1 new user in the singular', async () => {
    fakeApi(admin, { [STATS]: reply(200, stats({}, [0, 0, 0, 0, 0, 0, 1])) })
    open()
    expect(within(await card('New users')).getByText('new user in the last 7 days')).toBeTruthy()
  })

  it('says that no one signed up, and shows no bars, when the week was empty', async () => {
    fakeApi(admin, { [STATS]: reply(200, stats({ pendingReviews: 0 }, [0, 0, 0, 0, 0, 0, 0])) })
    open()
    const users = within(await card('New users'))
    expect(await users.findByText('No one signed up in the last 7 days.')).toBeTruthy()
    expect(users.queryByRole('list')).toBeNull()
  })

  it('names the weekdays in Romanian', async () => {
    localStorage.setItem('pp-lang', 'ro')
    fakeApi(admin, { [STATS]: reply(200, stats()) })
    open()
    const bars = within(await card('Utilizatori noi')).getByRole('list', { name: 'Utilizatori noi pe zi, ultimele 7 zile' })
    const labels = within(bars).getAllByRole('listitem').map((day) => day.querySelector('.d')!.textContent)
    expect(labels.at(-1)).toBe('Azi')
    expect(labels[0]).toMatch(/^joi/i)
  })

  it('says what went wrong, and tries again', async () => {
    fakeApi(admin, { [STATS]: reply(500, { code: 'server_error' }) })
    open()
    const alert = await main().findByRole('alert')
    expect(alert.textContent).toContain('Something went wrong')
    fakeApi(admin, { [STATS]: reply(200, stats()) })
    fireEvent.click(within(alert).getByRole('button', { name: 'Try again' }))
    expect(await card('Pending reviews')).toBeTruthy()
  })
})

describe('the Admin section of the menu (D-041)', () => {
  it('lists Dashboard, Users, Forbidden words and Pending reviews for an admin, after Play and Host', async () => {
    fakeApi(admin, { [STATS]: reply(200, stats()) })
    open()
    const nav = await screen.findByRole('navigation', { name: 'Main' })
    const labels = [...nav.querySelectorAll('.nav-label')].map((label) => label.textContent)
    expect(labels).toEqual(['Play', 'Host', 'Admin', 'Account'])
    const links = within(nav).getAllByRole('link').map((link) => [link.textContent, link.getAttribute('href')])
    expect(links.slice(-4)).toEqual([
      ['Dashboard', '/admin'],
      ['Users', '/admin/users'],
      ['Forbidden words', '/admin/words'],
      ['Pending reviews', '/admin/review'],
    ])
  })

  it('shows a host no Admin section', async () => {
    fakeApi(host)
    open('/host')
    const nav = await screen.findByRole('navigation', { name: 'Main' })
    await within(nav).findByRole('link', { name: 'Host dashboard' })
    expect([...nav.querySelectorAll('.nav-label')].map((label) => label.textContent)).not.toContain('Admin')
  })
})
