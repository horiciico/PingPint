import { Link, useLocation } from 'react-router'
import { Icon } from '../Icon'
import { useResend } from '../auth/useResend'
import { useI18n } from '../i18n/context'

// Design DS-006: docs/design/mocks/DS-006.check-email.html
export function CheckEmail() {
  const { t } = useI18n()
  // Known only right after creating the account; lost on a reload.
  const email = (useLocation().state as { email?: string } | null)?.email

  return (
    <div className="auth">
      <div className="glow" />
      <div>
        <h1>{t.mail.title}</h1>
        <p className="muted">{t.mail.subtitle}</p>
      </div>
      <div className="card card-raised auth-card">
        <div className="mail-mark">
          <Icon name="mail" />
        </div>
        {email ? (
          <Resend email={email} />
        ) : (
          <>
            <p className="lead">{t.mail.sentLead}</p>
            <p className="hint">{t.mail.spam}</p>
            <span className="muted auth-footer">{t.mail.noEmail}</span>
          </>
        )}
        <span className="muted auth-footer">
          {t.mail.already} <Link to="/login">{t.pages.login}</Link>
        </span>
      </div>
    </div>
  )
}

function Resend({ email }: { email: string }) {
  const { t } = useI18n()
  const { wait, status, resend, busy } = useResend(email, { justSent: true })
  return (
    <>
      <p className="lead">
        {t.mail.sentTo[0]} <b>{email}</b>
        {t.mail.sentTo[1]}
      </p>
      {status === 'sent' && (
        <div className="alert alert-ok" role="status">
          <span className="mark" aria-hidden="true">
            ✓
          </span>
          <span>
            <b>{t.mail.resent}</b>
            {t.mail.older}
          </span>
        </div>
      )}
      {status === 'failed' && (
        <div className="alert" role="alert">
          <span className="mark" aria-hidden="true">
            !
          </span>
          <span>{t.mail.failed}</span>
        </div>
      )}
      <p className="hint">{t.mail.spam}</p>
      <button type="button" className="btn btn-secondary btn-lg" onClick={resend} disabled={busy}>
        {wait > 0 ? t.mail.resendIn(wait) : t.mail.resend}
      </button>
    </>
  )
}
