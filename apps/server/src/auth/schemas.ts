import { passwordProblem } from '@pingpint/shared'
import { z } from 'zod'

// Emails are trimmed and lowercased before they are checked or used (D-023).
const email = z
  .string('Enter your email address.')
  .trim()
  .toLowerCase()
  .pipe(z.email('Enter a valid email address.').max(254, 'This email address is too long.'))

const newPassword = z.string('Enter a password.').superRefine((value, ctx) => {
  const problem = passwordProblem(value)
  if (problem) ctx.addIssue({ code: 'custom', message: problem })
})

export const registerSchema = z.object({
  name: z
    .string('Enter your name.')
    .trim()
    .min(1, 'Enter your name.')
    .max(50, 'Use at most 50 characters.'),
  email,
  password: newPassword,
})

export const loginSchema = z.object({
  email,
  password: z.string('Enter your password.').min(1, 'Enter your password.').max(1000),
})

const token = z.string('This link is not valid.').min(1, 'This link is not valid.').max(200, 'This link is not valid.')

export const verifySchema = z.object({ token })

export const resetSchema = z.object({ token, password: newPassword })

export const resendSchema = z.object({ email })
