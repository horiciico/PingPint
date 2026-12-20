import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import type { ApiError } from '../auth/api'
import { AuthForm, Field, type Errors } from '../auth/AuthForm'
import { useAuth } from '../auth/context'
import { useResend } from '../auth/useResend'
import { useI18n } from '../i18n/context'

// Design DS-003: docs/design/mocks/DS-003.login.html
export function Login() {
  const { t } = useI18n()
  const { login } = useAuth()
  const { state } = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [unverified, setUnverified] = useState('') // the email to confirm, after a 403

  return (
    <AuthForm
      title={t.login.title}
      subtitle={t.login.subtitle}
      action={t.login.action}
      busyAction={t.login.busy}
      check={() => {
        const errors: Errors = {}
        if (!email.trim()) errors.email = 'login_required'
        if (!password) errors.password = 'password_required'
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
          <Field id="email" label={t.form.emailOrUsername} autoComplete="username" placeholder={t.form.emailPlaceholder} value={email} onChange={setEmail} error={errors.email} />
          <Field id="password" label={t.form.password} type="password" autoComplete="current-password" placeholder={t.form.yourPassword} value={password} onChange={setPassword} error={errors.password} />
          <Link className="forgot" to="/forgot-password" state={{ email: email.includes('@') ? email.trim() : '' }}>
            {t.login.forgot}
          </Link>
        </>
      )}
      footer={
        <>
          {t.login.noAccount}{' '}
          <Link to="/register" state={state}>
            {t.login.createOne}
          </Link>
        </>
      }
    />
  )
}

/** The right password, but the email is not confirmed yet (D-027). */
function ConfirmFirst({ email }: { email: string }) {
  const { t } = useI18n()
  const { wait, status, resend, busy } = useResend(email)
  return (
    <div className="alert alert-warn" role="alert">
      <span className="mark" aria-hidden="true">
        ✉
      </span>
      <span className="alert-body">
        <span>
          <b>{t.login.confirmTitle}</b>
          {t.login.confirmText(email)}
          {status === 'failed' && ` ${t.login.resendFailed}`}
        </span>
        <span>
          <button type="button" className="btn btn-secondary" onClick={resend} disabled={busy}>
            {wait > 0 ? t.login.sentResendIn(wait) : t.mail.resend}
          </button>
        </span>
      </span>
    </div>
  )
}
