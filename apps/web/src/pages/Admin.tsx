import type { AdminUser, AdminUsersPage, ErrorCode, Role } from '@pingpint/shared'
import { useEffect, useState } from 'react'
import type { ApiError } from '../api'
import { adminApi } from '../admin/api'
import { useAuth } from '../auth/context'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { useI18n } from '../i18n/context'
import { Icon } from '../Icon'

// Design DS-013 (the Action column and its dialogs, 2026-12-20): docs/design/mocks/DS-013.admin-users.html
export function Admin() {
  const { t } = useI18n()
  const { user: me } = useAuth()
  const [page, setPage] = useState(1)
  const [attempt, setAttempt] = useState(0)
  /** The last page that arrived: it stays on screen while the next one loads or fails. */
  const [data, setData] = useState<AdminUsersPage | null>(null)
  /** How the latest request ended, and which request that was. */
  const [outcome, setOutcome] = useState<{ request: string; failure: ErrorCode | null } | null>(null)
  /** The change the admin is being asked to confirm, the row being saved, and what went wrong. */
  const [asking, setAsking] = useState<{ user: AdminUser; role: Role } | null>(null)
  const [savingId, setSavingId] = useState<string | null>(null)
  const [changeFailure, setChangeFailure] = useState<ErrorCode | null>(null)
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

  function ask(user: AdminUser, role: Role) {
    setChangeFailure(null)
    setAsking({ user, role })
  }

  async function change({ user, role }: { user: AdminUser; role: Role }) {
    setAsking(null)
    setSavingId(user.id)
    try {
      const changed = await adminApi.setRole(user.id, role)
      setData((current) => current && { ...current, users: current.users.map((u) => (u.id === changed.id ? changed : u)) })
    } catch (error) {
      setChangeFailure((error as ApiError).code)
    }
    setSavingId(null)
  }

  /** The button that fits the row, or the reason there is none. The server checks every change itself. */
  function action(user: AdminUser) {
    if (user.id === me?.id) return <span className="why">{t.admin.you}</span>
    if (user.isEnvAdmin) return <span className="why">{t.admin.serverAdmin}</span>
    if (user.role === 'ADMIN') return button(user, 'HOST', t.admin.makeHost)
    if (!user.emailConfirmed) return <span className="why">{t.admin.needsConfirm}</span>
    return button(user, 'ADMIN', t.admin.makeAdmin)
  }
  const button = (user: AdminUser, role: Role, label: string) => (
    <span className="act">
      <button type="button" className="btn btn-secondary" disabled={savingId === user.id} onClick={() => ask(user, role)}>
        {label}
      </button>
    </span>
  )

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

      {changeFailure && (
        <div className="alert banner-top" role="alert">
          <span className="mark" aria-hidden="true">
            !
          </span>
          <p>{t.errors[changeFailure]}</p>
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
                <th scope="col">{t.admin.action}</th>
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
                  <td data-label={t.admin.action}>{action(user)}</td>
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

      {asking && (
        <ConfirmDialog
          title={asking.role === 'ADMIN' ? t.admin.makeAdminTitle(asking.user.name) : t.admin.makeHostTitle(asking.user.name)}
          text={asking.role === 'ADMIN' ? t.admin.makeAdminText : t.admin.makeHostText}
          cancel={t.admin.cancel}
          confirm={asking.role === 'ADMIN' ? t.admin.makeAdmin : t.admin.makeHost}
          onCancel={() => setAsking(null)}
          onConfirm={() => change(asking)}
        />
      )}
    </>
  )
}
