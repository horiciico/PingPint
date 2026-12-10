import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { api, type ApiError } from '../auth/api'
import { Icon } from '../Icon'

type Result = { state: 'checking' } | { state: 'confirmed' } | { state: 'failed'; error?: ApiError }

// Design DS-007: docs/design/mocks/DS-007.verify.html
export function Verify() {
  const token = useSearchParams()[0].get('token')
  const [result, setResult] = useState<Result>(token ? { state: 'checking' } : { state: 'failed' })
  // A link works only once: send it once, even when React runs the effect twice.
  const sent = useRef(false)

  useEffect(() => {
    if (!token || sent.current) return
    sent.current = true
    api.verify(token).then(
      () => setResult({ state: 'confirmed' }),
      (error: ApiError) => setResult({ state: 'failed', error }),
    )
  }, [token])

  return (
    <div className="auth">
      <div className="glow" />
      <div className="card card-raised auth-card">
        {result.state === 'checking' && (
          <div className="checking">
            <div className="spin" aria-hidden="true" />
            <span className="lead" role="status">
              Confirming your email…
            </span>
          </div>
        )}
        {result.state === 'confirmed' && (
          <>
            <div className="mail-mark mail-mark-ok">
              <Icon name="check" />
            </div>
            <div>
              <h1>Email confirmed</h1>
              <p className="lead">Your account is ready. Log in to start hosting.</p>
            </div>
          </>
        )}
        {result.state === 'failed' && (
          <>
            <div className="alert" role="alert">
              <span className="mark" aria-hidden="true">
                !
              </span>
              {/* A 400 (or no token) means the link itself is bad; anything else is a passing problem. */}
              {!result.error || result.error.status === 400 ? (
                <span>
                  <b>This link no longer works</b>It has expired or was already used. Links work once, for 1 hour.
                </span>
              ) : (
                <span>{result.error.message}</span>
              )}
            </div>
            <p className="lead">Already confirmed? Just log in. If not, log in and we'll offer to send a new link.</p>
          </>
        )}
        {result.state !== 'checking' && (
          <Link className="btn btn-primary btn-lg" to="/login">
            Log in
          </Link>
        )}
      </div>
    </div>
  )
}
