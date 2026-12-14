import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import { api, type ApiError } from '../auth/api'
import { AuthForm, Field, looksLikeEmail, type Errors } from '../auth/AuthForm'
import { useCountdown } from '../auth/useCountdown'
import { useResend } from '../auth/useResend'
import { useI18n } from '../i18n/context'
import { Icon } from '../Icon'

/** Seconds between two reset emails to the same address (D-028). */
const RESET_SECONDS = 60

// Design DS-008: docs/design/mocks/DS-008.forgot-password.html
export function ForgotPassword() {
  const { t, language } = useI18n()
  const typed = (useLocation().state as { email?: string } | null)?.email ?? ''
  const [email, setEmail] = useState(typed)
  const [sentTo, setSentTo] = useState('')
  const [wait, startWait] = useCountdown() // seconds left after "too many requests"

  if (sentTo) return <Sent email={sentTo} />

  return (
    <AuthForm
      title={t.forgot.title}
      subtitle={t.forgot.subtitle}
      action={t.forgot.action}
      busyAction={t.forgot.busy}
      blocked={wait > 0}
      check={() => {
        const errors: Errors = {}
        if (!looksLikeEmail(email)) errors.email = 'email_invalid'
        return errors
      }}
      send={async () => {
        const address = email.trim().toLowerCase()
        try {
          await api.forgotPassword(address, language)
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
              <b>{t.forgot.wait}</b>
              {t.forgot.waitText(wait)}
            </span>
          </div>
        )
      }
      fields={(errors) => (
        <Field id="email" label={t.form.email} type="email" autoComplete="email" placeholder={t.form.emailPlaceholder} value={email} onChange={setEmail} error={errors.email} />
      )}
      footer={
        <>
          {t.forgot.remembered} <Link to="/login">{t.pages.login}</Link>
        </>
      }
    />
  )
}

function Sent({ email }: { email: string }) {
  const { t } = useI18n()
  const { wait, status, resend, busy } = useResend(email, { justSent: true, send: api.forgotPassword, seconds: RESET_SECONDS })
  return (
    <div className="auth">
      <div className="glow" />
      <div>
        <h1>{t.mail.title}</h1>
        <p className="muted">{t.forgot.sentSubtitle}</p>
      </div>
      <div className="card card-raised auth-card">
        <div className="mail-mark">
          <Icon name="mail" />
        </div>
        <p className="lead">
          {t.forgot.sentTo[0]} <b>{email}</b>
          {t.forgot.sentTo[1]}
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
        <span className="muted auth-footer">
          {t.forgot.remembered} <Link to="/login">{t.pages.login}</Link>
        </span>
      </div>
    </div>
  )
}
