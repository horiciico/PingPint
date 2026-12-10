import { passwordProblem } from '@pingpint/shared'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { api, type ApiError } from '../auth/api'
import { AuthForm, Field, type Errors } from '../auth/AuthForm'
import { Icon } from '../Icon'

const linkGone = (error?: ApiError) => !error || error.status === 400

type State = 'checking' | 'form' | 'changed' | { failed: ApiError | undefined }

// Design DS-009: docs/design/mocks/DS-009.reset-password.html
export function ResetPassword() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  // Read once, then taken out of the address bar and history: on a shared computer the link
  // would otherwise stay usable for an hour.
  const [token] = useState(() => params.get('token'))
  const [state, setState] = useState<State>(token ? 'checking' : { failed: undefined })
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const matches = password !== '' && password === confirm

  useEffect(() => {
    if (params.has('token')) navigate('/reset-password', { replace: true })
  }, [params, navigate])

  // Opening the link only checks it; it is used up when the password is saved (D-028).
  useEffect(() => {
    if (!token) return
    api.checkReset(token).then(
      () => setState('form'),
      (error: ApiError) => setState({ failed: error }),
    )
  }, [token])

  if (state === 'form') {
    return (
      <AuthForm
        title="Choose a new password"
        subtitle="You will use it to log in from now on."
        action="Save new password"
        busyAction="Saving…"
        blocked={!matches}
        check={() => {
          const errors: Errors = {}
          const problem = passwordProblem(password)
          if (problem) errors.password = problem
          return errors
        }}
        send={async () => {
          try {
            await api.resetPassword(token!, password)
            setState('changed')
          } catch (caught) {
            const error = caught as ApiError // the only thing the auth API throws
            // A 400 without field errors: the link has expired or was used meanwhile.
            if (error.status === 400 && !error.errors.password) setState({ failed: error })
            else throw error
          }
        }}
        fields={(errors) => (
          <>
            <Field id="password" label="New password" type="password" autoComplete="new-password" placeholder="Choose a password" value={password} onChange={setPassword} error={errors.password} hint="At least 8 characters, with a capital letter and a number." />
            <Field id="confirm" label="Confirm new password" type="password" autoComplete="new-password" placeholder="Type it again" value={confirm} onChange={setConfirm} error={confirm && !matches ? "The passwords don't match." : undefined} />
          </>
        )}
        footer="You'll be logged out on every device."
      />
    )
  }

  return (
    <div className="auth">
      <div className="glow" />
      <div className="card card-raised auth-card">
        {state === 'checking' && (
          <div className="checking" role="status">
            <div className="spin" aria-hidden="true" />
            <h1>Checking your link…</h1>
          </div>
        )}
        {state === 'changed' && (
          <>
            <div className="mail-mark mail-mark-ok">
              <Icon name="check" />
            </div>
            <div>
              <h1>Password changed</h1>
              <p className="lead">Log in with your new password. Other devices have been logged out.</p>
            </div>
            <Link className="btn btn-primary btn-lg" to="/login">
              Log in
            </Link>
          </>
        )}
        {typeof state === 'object' && (
          <>
            {/* A 400 (or no token) means the link itself is bad; anything else is a passing problem. */}
            <h1>{linkGone(state.failed) ? 'This link no longer works' : "We couldn't check your link"}</h1>
            <div className="alert" role="alert">
              <span className="mark" aria-hidden="true">
                !
              </span>
              <span>
                {linkGone(state.failed)
                  ? 'It has expired or was already used. Links work once, for 1 hour.'
                  : state.failed!.message}
              </span>
            </div>
            <Link className="btn btn-primary btn-lg" to="/forgot-password">
              Ask for a new link
            </Link>
          </>
        )}
      </div>
    </div>
  )
}
