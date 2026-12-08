import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import { AuthForm, Field, looksLikeEmail, type Errors } from '../auth/AuthForm'
import { useAuth } from '../auth/context'

// Design DS-003: docs/design/mocks/DS-003.login.html
export function Login() {
  const { login } = useAuth()
  const { state } = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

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
      send={() => login({ email, password })}
      fields={(errors) => (
        <>
          <Field id="email" label="Email" type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={setEmail} error={errors.email} />
          <Field id="password" label="Password" type="password" autoComplete="current-password" placeholder="Your password" value={password} onChange={setPassword} error={errors.password} />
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
