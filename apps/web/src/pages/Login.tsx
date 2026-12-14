import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import type { ApiError } from '../auth/api'
import { AuthForm, Field, looksLikeEmail, type Errors } from '../auth/AuthForm'
import { useAuth } from '../auth/context'
import { useResend } from '../auth/useResend'

// Design DS-003: docs/design/mocks/DS-003.login.html
export function Login() {
  const { login } = useAuth()
  const { state } = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [unverified, setUnverified] = useState('') // the email to confirm, after a 403

  return (
    <AuthForm
      title="Log in"
      subtitle="For hosts. Players don't need an account."
      action="Log in"
      busyAction="Logging in…"
      check={() => {
        const errors: Errors = {}
        if (!looksLikeEmail(email)) errors.email = 'Enter a valid email address.'
        if (!password) errors.password = 'Enter your password.'
        return errors
      }}
      send={async () => {
        setUnverified('')
        try {
          await login({ email, password })
        } catch (error) {
          if ((error as ApiError).reason !== 'unverified') throw error
          setUnverified(email.trim().toLowerCase())
        }
      }}
      notice={unverified && <ConfirmFirst key={unverified} email={unverified} />}
      fields={(errors) => (
        <>
          <Field id="email" label="Email" type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={setEmail} error={errors.email} />
          <Field id="password" label="Password" type="password" autoComplete="current-password" placeholder="Your password" value={password} onChange={setPassword} error={errors.password} />
          <Link className="forgot" to="/forgot-password" state={{ email: email.trim() }}>
            Forgot your password?
          </Link>
        </>
      )}
      footer={
        <>
          No account?{' '}
          <Link to="/register" state={state}>
            Create one
          </Link>
        </>
      }
    />
  )
}

/** The right password, but the email is not confirmed yet (D-027). */
function ConfirmFirst({ email }: { email: string }) {
  const { wait, status, resend, busy } = useResend(email)
  return (
    <div className="alert alert-warn" role="alert">
      <span className="mark" aria-hidden="true">
        ✉
      </span>
      <span className="alert-body">
        <span>
          <b>Confirm your email first</b>
          Open the link we sent to {email}. It works for 1 hour.
          {status === 'failed' && " We couldn't send a new email. Try again in a moment."}
        </span>
        <span>
          <button type="button" className="btn btn-secondary" onClick={resend} disabled={busy}>
            {wait > 0 ? `Sent · resend in ${wait} s` : 'Resend email'}
          </button>
        </span>
      </span>
    </div>
  )
}
