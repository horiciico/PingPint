import { REASON_MAX, type AdminUser, type ErrorCode, type Role } from '@pingpint/shared'
import { useCallback, useState } from 'react'
import { Link } from 'react-router'
import { adminApi } from '../admin/api'
import type { ApiError } from '../api'
import { useLoaded } from '../admin/useLoaded'
import { useAuth } from '../auth/context'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { LoadFailure } from '../components/LoadFailure'
import { Pager } from '../components/Pager'
import { useI18n } from '../i18n/context'
import { Icon } from '../Icon'

// Design DS-013 (the Action column and its dialogs, 2026-12-20; the count links to DS-014): docs/design/mocks/DS-013.admin-users.html
// and DS-017 (Delete account, with a reason): docs/design/mocks/DS-017.admin-delete-account.html
export function Admin() {
  const { t } = useI18n()
  const { user: me } = useAuth()
  const [page, setPage] = useState(1)
  const load = useCallback(() => adminApi.users(page), [page])
  /** The last page that arrived stays on screen while the next one loads or fails. */
  const { data, setData, loading, failure, retry } = useLoaded(load)
  /** The change the admin is being asked to confirm, the row being saved, and what went wrong. */
  const [asking, setAsking] = useState<{ user: AdminUser; role: Role } | null>(null)
  const [savingId, setSavingId] = useState<string | null>(null)
  const [changeFailure, setChangeFailure] = useState<ErrorCode | null>(null)
  /** The account the admin is deleting: the reason typed so far, the call running, what went wrong, and the note once done. */
  const [deleting, setDeleting] = useState<AdminUser | null>(null)
  const [reason, setReason] = useState('')
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [deleteFailure, setDeleteFailure] = useState<ErrorCode | null>(null)
  const [deleted, setDeleted] = useState(false)

  function ask(user: AdminUser, role: Role) {
    setChangeFailure(null)
    setDeleted(false)
    setAsking({ user, role })
  }

  function askDelete(user: AdminUser) {
    setChangeFailure(null)
    setDeleted(false)
    setDeleteFailure(null)
    setReason('')
    setDeleting(user)
  }

  async function remove(user: AdminUser) {
    setDeleteBusy(true)
    setDeleteFailure(null)
    try {
      await adminApi.deleteUser(user.id, reason.trim())
      setDeleting(null)
      setDeleted(true)
      // The list as it is now; a page that is past the end comes back as the last one.
      retry()
    } catch (error) {
      setDeleteFailure((error as ApiError).code)
    }
    setDeleteBusy(false)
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

  /** The buttons that fit the row, or the reason there are none. The server checks every change itself. */
  function action(user: AdminUser) {
    if (user.id === me?.id) return <span className="why">{t.admin.you}</span>
    if (user.isEnvAdmin) return <span className="why">{t.admin.serverAdmin}</span>
    return (
      <span className="act">
        {user.role === 'ADMIN' ? (
          button(user, 'HOST', t.admin.makeHost)
        ) : user.emailConfirmed ? (
          button(user, 'ADMIN', t.admin.makeAdmin)
        ) : (
          <span className="why">{t.admin.needsConfirm}</span>
        )}
        <button type="button" className="btn btn-secondary btn-delete" disabled={savingId === user.id} onClick={() => askDelete(user)}>
          {t.admin.deleteAccount}
        </button>
      </span>
    )
  }
  const button = (user: AdminUser, role: Role, label: string) => (
    <button type="button" className="btn btn-secondary" disabled={savingId === user.id} onClick={() => ask(user, role)}>
      {label}
    </button>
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

      {failure && <LoadFailure code={failure} onRetry={retry} />}

      {deleted && (
        <div className="alert alert-ok banner-top" role="status">
          <span className="mark" aria-hidden="true">
            <Icon name="check" />
          </span>
          <p>{t.admin.accountDeleted}</p>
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
                    {user.quizCount > 0 ? <Link to={`/admin/users/${user.id}`}>{user.quizCount}</Link> : user.quizCount}
                  </td>
                  <td data-label={t.admin.action}>{action(user)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <Pager page={data.page} pages={data.pages} busy={loading} onPage={setPage} />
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

      {deleting && (
        <ConfirmDialog
          title={t.admin.deleteAccountTitle(deleting.name)}
          text={t.admin.deleteAccountText(deleting.name, deleting.quizCount)}
          cancel={t.admin.cancel}
          confirm={t.admin.deleteAccount}
          busy={deleteBusy ? t.admin.deleting : undefined}
          error={deleteFailure ? t.errors[deleteFailure] : undefined}
          field={{
            label: t.admin.reasonLabel,
            placeholder: t.admin.accountReasonPlaceholder,
            max: REASON_MAX,
            value: reason,
            counter: t.admin.reasonCount(reason.length, REASON_MAX),
            onChange: setReason,
          }}
          onCancel={() => setDeleting(null)}
          onConfirm={() => remove(deleting)}
        />
      )}
    </>
  )
}
