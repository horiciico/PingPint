import { useState } from 'react'
import { useNavigate } from 'react-router'
import { useAuth } from '../auth/context'
import { useI18n } from '../i18n/context'
import { Icon } from '../Icon'

// Design DS-019: docs/design/mocks/DS-019.banned.html
/** All a banned user sees (D-036): why, until when, and Log out. The server refuses everything else. */
export function Banned() {
  const { t } = useI18n()
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [failed, setFailed] = useState(false)
  const ban = user!.ban!

  async function leave() {
    setFailed(false)
    try {
      await logout()
    } catch {
      setFailed(true)
      return
    }
    await navigate('/', { replace: true })
  }

  return (
    <section className="card banned" aria-labelledby="banned-title">
      <span className="ban-mark" aria-hidden="true">
        <Icon name="ban" />
      </span>
      <h1 id="banned-title">{t.banned.title}</h1>
      <p className="lead">{t.banned.lead}</p>
      <dl className="facts">
        <div>
          <dt>{t.banned.until}</dt>
          <dd>
            {ban.until
              ? new Date(ban.until).toLocaleDateString(t.dashboard.dateLocale, { day: 'numeric', month: 'short', year: 'numeric' })
              : t.banned.untilLifted}
          </dd>
        </div>
        <div>
          <dt>{t.banned.reason}</dt>
          <dd className="reason">{ban.reason}</dd>
        </div>
      </dl>
      {failed && (
        <div className="alert" role="alert">
          <span className="mark" aria-hidden="true">
            !
          </span>
          <p>{t.nav.logOutFailed}</p>
        </div>
      )}
      <div>
        <button type="button" className="btn btn-secondary" onClick={leave}>
          {t.nav.logOut}
        </button>
      </div>
    </section>
  )
}
