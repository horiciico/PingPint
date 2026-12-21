import { BAN_DAYS, REASON_MAX, type AdminUser, type ErrorCode, type Role } from '@pingpint/shared'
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
// DS-017 (Delete account, with a reason): docs/design/mocks/DS-017.admin-delete-account.html
// and DS-018 (Ban and lift a ban): docs/design/mocks/DS-018.admin-ban.html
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
  /** The note after a change that went through. */
  const [note, setNote] = useState<'accountDeleted' | 'userBanned' | 'banLifted' | null>(null)
  /** The user being banned: the period (0 is until lifted), the reason, the call running and what went wrong. */
  const [banning, setBanning] = useState<AdminUser | null>(null)
  const [days, setDays] = useState<number>(7)
  const [banReason, setBanReason] = useState('')
  const [banBusy, setBanBusy] = useState(false)
  const [banFailure, setBanFailure] = useState<ErrorCode | null>(null)

  function ask(user: AdminUser, role: Role) {
    setChangeFailure(null)
    setNote(null)
    setAsking({ user, role })
  }

  function askDelete(user: AdminUser) {
    setChangeFailure(null)
    setNote(null)
    setDeleteFailure(null)
    setReason('')
    setDeleting(user)
  }

  function askBan(user: AdminUser) {
    setChangeFailure(null)
    setNote(null)
    setBanFailure(null)
    setBanReason('')
    setDays(7)
    setBanning(user)
  }

  /** Puts the row the server sent in place of the one on screen. */
  const replace = (changed: AdminUser) =>
    setData((current) => current && { ...current, users: current.users.map((u) => (u.id === changed.id ? changed : u)) })

  async function ban(user: AdminUser) {
    setBanBusy(true)
    setBanFailure(null)
    try {
      replace(await adminApi.ban(user.id, banReason.trim(), days || null))
      setBanning(null)
      setNote('userBanned')
    } catch (error) {
      setBanFailure((error as ApiError).code)
    }
    setBanBusy(false)
  }

  async function lift(user: AdminUser) {
    setChangeFailure(null)
    setNote(null)
    setSavingId(user.id)
    try {
      replace(await adminApi.liftBan(user.id))
      setNote('banLifted')
    } catch (error) {
      setChangeFailure((error as ApiError).code)
    }
    setSavingId(null)
  }

  async function remove(user: AdminUser) {
    setDeleteBusy(true)
    setDeleteFailure(null)
    try {
      await adminApi.deleteUser(user.id, reason.trim())
      setDeleting(null)
      setNote('accountDeleted')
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
        {user.ban ? (
          <button type="button" className="btn btn-secondary" disabled={savingId === user.id} onClick={() => lift(user)}>
            {t.admin.liftBan}
          </button>
        ) : (
          <button type="button" className="btn btn-secondary btn-delete" disabled={savingId === user.id} onClick={() => askBan(user)}>
            {t.admin.ban}
          </button>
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
        <Link className="btn btn-secondary sub-end" to="/admin/words">
          {t.admin.wordsLink}
        </Link>
      </div>

      {failure && <LoadFailure code={failure} onRetry={retry} />}

      {note && (
        <div className="alert alert-ok banner-top" role="status">
          <span className="mark" aria-hidden="true">
            <Icon name="check" />
          </span>
          <p>{t.admin[note]}</p>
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
                    <span>
                      {!user.isActive ? t.admin.disabled : user.emailConfirmed ? t.admin.confirmed : t.admin.notConfirmed}
                      {user.ban && (
                        <span className="st-ban">
                          {user.ban.until ? t.admin.bannedUntil(date(user.ban.until)) : t.admin.bannedUntilLifted}
                        </span>
                      )}
                    </span>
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

      {banning && (
        <ConfirmDialog
          title={t.admin.banTitle(banning.name)}
          text={t.admin.banText(banning.name)}
          cancel={t.admin.cancel}
          confirm={t.admin.ban}
          busy={banBusy ? t.admin.banning : undefined}
          error={banFailure ? t.errors[banFailure] : undefined}
          field={{
            label: t.admin.reasonLabel,
            placeholder: t.admin.banReasonPlaceholder,
            max: REASON_MAX,
            value: banReason,
            counter: t.admin.reasonCount(banReason.length, REASON_MAX),
            onChange: setBanReason,
          }}
          onCancel={() => setBanning(null)}
          onConfirm={() => ban(banning)}
        >
          <fieldset className="period">
            <legend>{t.admin.banHow}</legend>
            {[...BAN_DAYS, 0].map((n) => (
              <label key={n}>
                <input type="radio" name="ban-period" checked={days === n} disabled={banBusy} onChange={() => setDays(n)} />
                {t.admin.banPeriods[n as 0 | 1 | 7 | 30]}
              </label>
            ))}
          </fieldset>
        </ConfirmDialog>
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
