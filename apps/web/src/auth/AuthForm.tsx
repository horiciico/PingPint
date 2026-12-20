import type { ErrorCode } from '@pingpint/shared'
import { useState, type FormEvent, type ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router'
import { useI18n } from '../i18n/context'
import type { ApiError } from './api'
import { useAuth } from './context'
import { homeOf } from './guards'
import { useCountdown } from './useCountdown'

/** By field. Codes, not text, so a shown error follows a language change. */
export type Errors = Record<string, ErrorCode>

interface Props {
  title: string
  subtitle: string
  action: string
  busyAction: string
  /** Problems found before sending, by field. */
  check: () => Errors
  send: () => Promise<void>
  blocked?: boolean
  /** The errors arrive as text. */
  fields: (errors: Record<string, string>) => ReactNode
  footer: ReactNode
  /** Shown above the fields, such as the "confirm your email first" alert. */
  notice?: ReactNode
  /** What a 429 says, above the countdown. */
  limited?: { title: string; text: string }
}

/** The shared frame of the log in and create account screens (DS-003, DS-004). */
export function AuthForm({
  title,
  subtitle,
  action,
  busyAction,
  check,
  send,
  blocked,
  fields,
  footer,
  notice,
  limited,
}: Props) {
  const { t } = useI18n()
  const pause = limited ?? { title: t.login.limitedTitle, text: t.login.limitedText }
  const { user } = useAuth()
  const from = (useLocation().state as { from?: string } | null)?.from
  const [errors, setErrors] = useState<Errors>({})
  const [failure, setFailure] = useState<ErrorCode | ''>('')
  const [busy, setBusy] = useState(false)
  const [wait, setWait] = useCountdown() // seconds left after "too many attempts"

  // Signed in (just now, or already): go on.
  if (user) return <Navigate to={from ?? homeOf(user)} replace />

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (busy || wait || blocked) return
    const problems = check()
    setErrors(problems)
    setFailure('')
    if (Object.keys(problems).length) return
    setBusy(true)
    try {
      await send()
    } catch (caught) {
      const error = caught as ApiError // the only thing the auth API throws
      if (error.status === 429) setWait(error.retryAfter || 60)
      else {
        setErrors(error.errors)
        setFailure(error.code)
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="auth">
      <div className="glow" />
      <div>
        <h1>{title}</h1>
        <p className="muted">{subtitle}</p>
      </div>
      <form className="card card-raised" onSubmit={submit} noValidate>
        {wait > 0 && (
          <div className="alert alert-warn" role="alert">
            <span className="mark" aria-hidden="true">
              ⏳
            </span>
            <span>
              <b>{pause.title}</b>
              {pause.text} {t.form.tryAgainIn(wait)}
            </span>
          </div>
        )}
        {failure && (
          <div className="alert" role="alert">
            <span className="mark" aria-hidden="true">
              !
            </span>
            <span>{t.errors[failure]}</span>
          </div>
        )}
        {notice}
        {fields(Object.fromEntries(Object.entries(errors).map(([field, code]) => [field, t.errors[code]])))}
        <button className="btn btn-primary btn-lg" type="submit" disabled={busy || wait > 0 || blocked}>
          {busy ? busyAction : action}
        </button>
        <span className="muted auth-footer">{footer}</span>
      </form>
    </div>
  )
}

interface FieldProps {
  id: string
  label: string
  type?: string
  autoComplete: string
  placeholder: string
  value: string
  onChange: (value: string) => void
  error?: string
  hint?: string
}

export function Field({ id, label, type = 'text', value, onChange, error, hint, ...rest }: FieldProps) {
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ')
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        className="input"
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy || undefined}
        {...rest}
      />
      {hint && (
        <span className="hint" id={`${id}-hint`}>
          {hint}
        </span>
      )}
      {error && (
        <span className="field-error" id={`${id}-error`}>
          {error}
        </span>
      )}
    </div>
  )
}

// A first check only; the server validates the address properly.
export const looksLikeEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
