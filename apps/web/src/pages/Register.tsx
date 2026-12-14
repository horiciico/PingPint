import { passwordProblem } from '@pingpint/shared'
import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { api } from '../auth/api'
import { AuthForm, Field, looksLikeEmail, type Errors } from '../auth/AuthForm'
import { useI18n } from '../i18n/context'

// Design DS-004: docs/design/mocks/DS-004.register.html
export function Register() {
  const { t, language } = useI18n()
  const navigate = useNavigate()
  const { state } = useLocation()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const matches = password !== '' && password === confirm

  return (
    <AuthForm
      title={t.register.title}
      subtitle={t.register.subtitle}
      action={t.register.action}
      busyAction={t.register.busy}
      blocked={!matches}
      limited={{ title: t.register.limitedTitle, text: t.register.limitedText }}
      check={() => {
        const errors: Errors = {}
        if (!name.trim()) errors.name = 'name_required'
        if (!looksLikeEmail(email)) errors.email = 'email_invalid'
        const problem = passwordProblem(password)
        if (problem) errors.password = problem
        return errors
      }}
      send={async () => {
        const sentTo = await api.register({ name, email, password, language })
        navigate('/check-email', { state: { email: sentTo } })
      }}
      fields={(errors) => (
        <>
          <Field id="name" label={t.register.name} autoComplete="name" placeholder={t.register.namePlaceholder} value={name} onChange={setName} error={errors.name} />
          <Field id="email" label={t.form.email} type="email" autoComplete="email" placeholder={t.form.emailPlaceholder} value={email} onChange={setEmail} error={errors.email} />
          <Field id="password" label={t.form.password} type="password" autoComplete="new-password" placeholder={t.form.choosePassword} value={password} onChange={setPassword} error={errors.password} hint={t.form.passwordHint} />
          <Field id="confirm" label={t.register.confirm} type="password" autoComplete="new-password" placeholder={t.form.typeAgain} value={confirm} onChange={setConfirm} error={confirm && !matches ? t.form.mismatch : undefined} />
        </>
      )}
      footer={
        <>
          {t.register.have}{' '}
          <Link to="/login" state={state}>
            {t.pages.login}
          </Link>
        </>
      }
    />
  )
}
