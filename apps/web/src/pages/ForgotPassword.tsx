import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import { api, type ApiError } from '../auth/api'
import { AuthForm, Field, looksLikeEmail, type Errors } from '../auth/AuthForm'
import { useCountdown } from '../auth/useCountdown'
import { useResend } from '../auth/useResend'
import { Icon } from '../Icon'

/** Seconds between two reset emails to the same address (D-028). */
const RESET_SECONDS = 60

// Design DS-008: docs/design/mocks/DS-008.forgot-password.html
export function ForgotPassword() {
  const typed = (useLocation().state as { email?: string } | null)?.email ?? ''
  const [email, setEmail] = useState(typed)
  const [sentTo, setSentTo] = useState('')
  const [wait, startWait] = useCountdown() // seconds left after "too many requests"

  if (sentTo) return <Sent email={sentTo} />

  return (
    <AuthForm
      title="Reset your password"
      subtitle="We'll email you a link to choose a new one."
      action="Send reset link"
      busyAction="Sending…"
      blocked={wait > 0}
      check={() => {
        const errors: Errors = {}
        if (!looksLikeEmail(email)) errors.email = 'Enter a valid email address.'
        return errors
      }}
      send={async () => {
        const address = email.trim().toLowerCase()
        try {
          await api.forgotPassword(address)
          setSentTo(address)
        } catch (caught) {
          const error = caught as ApiError // the only thing the auth API throws
          if (error.status !== 429) throw error
          startWait(error.retryAfter)
        }
      }}
      notice={
        wait > 0 && (
          <div className="alert alert-warn" role="alert">
            <span className="mark" aria-hidden="true">
              ⏳
            </span>
            <span>
              <b>Please wait a moment</b>You can ask for another link in {wait} {wait === 1 ? 'second' : 'seconds'}.
            </span>
          </div>
        )
      }
      fields={(errors) => (
        <Field id="email" label="Email" type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={setEmail} error={errors.email} />
      )}
      footer={
        <>
          Remembered it? <Link to="/login">Log in</Link>
        </>
      }
    />
  )
}

function Sent({ email }: { email: string }) {
  const { wait, status, resend, busy } = useResend(email, { justSent: true, send: api.forgotPassword, seconds: RESET_SECONDS })
  return (
    <div className="auth">
      <div className="glow" />
      <div>
        <h1>Check your email</h1>
        <p className="muted">Then choose a new password.</p>
      </div>
      <div className="card card-raised auth-card">
        <div className="mail-mark">
          <Icon name="mail" />
        </div>
        <p className="lead">
          We sent a reset link to <b>{email}</b>. It works once, for 1 hour.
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
        <span className="muted auth-footer">
          Remembered it? <Link to="/login">Log in</Link>
        </span>
      </div>
    </div>
  )
}
