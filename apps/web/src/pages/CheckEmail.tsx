import { Link, useLocation } from 'react-router'
import { Icon } from '../Icon'
import { useResend } from '../auth/useResend'

// Design DS-006: docs/design/mocks/DS-006.check-email.html
export function CheckEmail() {
  // Known only right after creating the account; lost on a reload.
  const email = (useLocation().state as { email?: string } | null)?.email

  return (
    <div className="auth">
      <div className="glow" />
      <div>
        <h1>Check your email</h1>
        <p className="muted">One more step before you can host.</p>
      </div>
      <div className="card card-raised auth-card">
        <div className="mail-mark">
          <Icon name="mail" />
        </div>
        {email ? (
          <Resend email={email} />
        ) : (
          <>
            <p className="lead">We sent a confirmation link to your email. Open it within 1 hour to confirm your account.</p>
            <p className="hint">Can't find it? Look in your spam folder.</p>
            <span className="muted auth-footer">No email? Log in and we'll offer to send a new link.</span>
          </>
        )}
        <span className="muted auth-footer">
          Already confirmed? <Link to="/login">Log in</Link>
        </span>
      </div>
    </div>
  )
}

function Resend({ email }: { email: string }) {
  const { wait, status, resend, busy } = useResend(email, { justSent: true })
  return (
    <>
      <p className="lead">
        We sent a link to <b>{email}</b>. Open it within 1 hour to confirm your account.
      </p>
      {status === 'sent' && (
        <div className="alert alert-ok" role="status">
          <span className="mark" aria-hidden="true">
            ✓
          </span>
          <span>
            <b>New link sent</b>Older links no longer work.
          </span>
        </div>
      )}
      {status === 'failed' && (
        <div className="alert" role="alert">
          <span className="mark" aria-hidden="true">
            !
          </span>
          <span>We couldn't send the email. Try again in a moment.</span>
        </div>
      )}
      <p className="hint">Can't find it? Look in your spam folder.</p>
      <button type="button" className="btn btn-secondary btn-lg" onClick={resend} disabled={busy}>
        {wait > 0 ? `Resend email in ${wait} s` : 'Resend email'}
      </button>
    </>
  )
}
