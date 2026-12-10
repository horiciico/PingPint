import { passwordProblem } from '@pingpint/shared'
import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { api } from '../auth/api'
import { AuthForm, Field, looksLikeEmail, type Errors } from '../auth/AuthForm'

// Design DS-004: docs/design/mocks/DS-004.register.html
export function Register() {
  const navigate = useNavigate()
  const { state } = useLocation()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const matches = password !== '' && password === confirm

  return (
    <AuthForm
      title="Create account"
      subtitle="Host your own quiz nights."
      action="Create account"
      busyAction="Creating account…"
      blocked={!matches}
      limited={{ title: 'Too many attempts', text: 'Creating accounts is paused for a moment.' }}
      check={() => {
        const errors: Errors = {}
        if (!name.trim()) errors.name = 'Enter your name.'
        if (!looksLikeEmail(email)) errors.email = 'Enter a valid email address.'
        const problem = passwordProblem(password)
        if (problem) errors.password = problem
        return errors
      }}
      send={async () => {
        const sentTo = await api.register({ name, email, password })
        navigate('/check-email', { state: { email: sentTo } })
      }}
      fields={(errors) => (
        <>
          <Field id="name" label="Name" autoComplete="name" placeholder="Your name" value={name} onChange={setName} error={errors.name} />
          <Field id="email" label="Email" type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={setEmail} error={errors.email} />
          <Field id="password" label="Password" type="password" autoComplete="new-password" placeholder="Choose a password" value={password} onChange={setPassword} error={errors.password} hint="At least 8 characters, with a capital letter and a number." />
          <Field id="confirm" label="Confirm password" type="password" autoComplete="new-password" placeholder="Type it again" value={confirm} onChange={setConfirm} error={confirm && !matches ? "The passwords don't match." : undefined} />
        </>
      )}
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" state={state}>
            Log in
          </Link>
        </>
      }
    />
  )
}
