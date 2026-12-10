import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { api, type ApiError } from '../auth/api'
import { Icon } from '../Icon'

const linkGone = (error?: ApiError) => !error || error.status === 400

type Result = { state: 'checking' } | { state: 'confirmed' } | { state: 'failed'; error?: ApiError }

// Design DS-007: docs/design/mocks/DS-007.verify.html
export function Verify() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  // Read once, then taken out of the address bar and history (shared computers in bars).
  const [token] = useState(() => params.get('token'))
  const [result, setResult] = useState<Result>(token ? { state: 'checking' } : { state: 'failed' })
  // A link works only once: send it once, even when React runs the effect twice.
  const sent = useRef(false)

  useEffect(() => {
    if (params.has('token')) navigate('/verify', { replace: true })
  }, [params, navigate])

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
          <div className="checking" role="status">
            <div className="spin" aria-hidden="true" />
            <h1>Confirming your email…</h1>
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
            {/* A 400 (or no token) means the link itself is bad; anything else is a passing problem. */}
            <h1>{linkGone(result.error) ? 'This link no longer works' : "We couldn't confirm your email"}</h1>
            <div className="alert" role="alert">
              <span className="mark" aria-hidden="true">
                !
              </span>
              <span>
                {linkGone(result.error)
                  ? 'It has expired or was already used. Links work once, for 1 hour.'
                  : result.error!.message}
              </span>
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
