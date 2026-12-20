import type { AdminUsersPage, ErrorCode } from '@pingpint/shared'
import { useEffect, useState } from 'react'
import type { ApiError } from '../api'
import { adminApi } from '../admin/api'
import { useI18n } from '../i18n/context'
import { Icon } from '../Icon'

// Design DS-013: docs/design/mocks/DS-013.admin-users.html
export function Admin() {
  const { t } = useI18n()
  const [page, setPage] = useState(1)
  const [attempt, setAttempt] = useState(0)
  /** The last page that arrived: it stays on screen while the next one loads or fails. */
  const [data, setData] = useState<AdminUsersPage | null>(null)
  /** How the latest request ended, and which request that was. */
  const [outcome, setOutcome] = useState<{ request: string; failure: ErrorCode | null } | null>(null)
  const request = `${page}.${attempt}`
  const loading = outcome?.request !== request
  const failure = outcome?.request === request ? outcome.failure : null

  useEffect(() => {
    let current = true
    adminApi.users(page).then(
      (answer) => {
        if (!current) return
        setData(answer)
        setOutcome({ request: `${page}.${attempt}`, failure: null })
      },
      (error: ApiError) => current && setOutcome({ request: `${page}.${attempt}`, failure: error.code }),
    )
    return () => {
      current = false
    }
  }, [page, attempt])

  const date = (iso: string) =>
    new Date(iso).toLocaleDateString(t.dashboard.dateLocale, { day: 'numeric', month: 'short', year: 'numeric' })

  return (
    <>
      <div className="head">
        <h1>{t.pages.admin}</h1>
      </div>
      <div className="sub">
        <h2>{t.admin.users}</h2>
        {data && <span className="note-muted">{t.admin.count(data.total)}</span>}
      </div>

      {failure && (
        <div className="alert banner-top" role="alert">
          <span className="mark" aria-hidden="true">
            !
          </span>
          <p>{t.errors[failure]}</p>
          <button type="button" className="btn btn-secondary" onClick={() => setAttempt((n) => n + 1)}>
            {t.admin.retry}
          </button>
        </div>
      )}

      {loading && !data && (
        <>
          <p className="sr" role="status">
            {t.admin.loading}
          </p>
          <div className="card card-raised skeleton user-skeleton" aria-hidden="true" />
        </>
      )}

      {data && (
        <>
          <table className="user-table" aria-busy={loading}>
            <thead>
              <tr>
                <th scope="col">{t.admin.name}</th>
                <th scope="col">{t.admin.email}</th>
                <th scope="col">{t.admin.role}</th>
                <th scope="col">{t.admin.emailStatus}</th>
                <th scope="col">{t.admin.signedUp}</th>
                <th scope="col" className="num">
                  {t.admin.quizzes}
                </th>
              </tr>
            </thead>
            <tbody>
              {data.users.map((user) => (
                <tr key={user.id}>
                  <td data-label={t.admin.name}>{user.name}</td>
                  <td data-label={t.admin.email}>{user.email}</td>
                  <td data-label={t.admin.role}>
                    <span className={user.role === 'ADMIN' ? 'badge badge-accent' : 'badge'}>{t.admin.roles[user.role]}</span>
                  </td>
                  <td data-label={t.admin.emailStatus}>
                    {!user.isActive ? t.admin.disabled : user.emailConfirmed ? t.admin.confirmed : t.admin.notConfirmed}
                  </td>
                  <td data-label={t.admin.signedUp}>{date(user.createdAt)}</td>
                  <td data-label={t.admin.quizzes} className="num">
                    {user.quizCount}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <nav className="pager" aria-label={t.admin.pages}>
            <button type="button" className="btn btn-secondary" disabled={loading || data.page <= 1} onClick={() => setPage(data.page - 1)}>
              <Icon name="back" />
              {t.admin.previous}
            </button>
            <span className="note-muted">{t.admin.pageOf(data.page, data.pages)}</span>
            <button type="button" className="btn btn-secondary" disabled={loading || data.page >= data.pages} onClick={() => setPage(data.page + 1)}>
              {t.admin.next}
              <Icon name="arrow" />
            </button>
          </nav>
        </>
      )}
    </>
  )
}
