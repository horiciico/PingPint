import { passwordProblem } from '@pingpint/shared'
import { z } from 'zod'

// Each message is an error code (C-004); routes.ts adds the English.
// Emails are trimmed and lowercased before they are checked or used (D-023).
const email = z
  .string('email_required')
  .trim()
  .toLowerCase()
  .pipe(z.email('email_invalid').max(254, 'email_too_long'))

const newPassword = z.string('password_missing').superRefine((value, ctx) => {
  const problem = passwordProblem(value)
  if (problem) ctx.addIssue({ code: 'custom', message: problem })
})

export const registerSchema = z.object({
  name: z
    .string('name_required')
    .trim()
    .min(1, 'name_required')
    .max(50, 'name_too_long'),
  email,
  password: newPassword,
})

export const loginSchema = z.object({
  email,
  password: z.string('password_required').min(1, 'password_required').max(1000, 'password_too_long'),
})

const token = z.string('link_invalid').min(1, 'link_invalid').max(200, 'link_invalid')

export const verifySchema = z.object({ token })

export const resetSchema = z.object({ token, password: newPassword })

export const resendSchema = z.object({ email })
