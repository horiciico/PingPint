import { LANGUAGES, passwordProblem } from '@pingpint/shared'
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

// The language on screen, which the email is written in (D-029).
const language = z.enum(LANGUAGES, 'invalid_fields')

export const registerSchema = z.object({
  name: z
    .string('name_required')
    .trim()
    .min(1, 'name_required')
    .max(50, 'name_too_long'),
  email,
  password: newPassword,
  language,
})

// What the login field holds: an email or a username (D-032). A username has no "@".
const emailOrUsername = z
  .string('login_required')
  .trim()
  .toLowerCase()
  .min(1, 'login_required')
  .max(254, 'email_too_long')

/** The admin account named in the environment (D-031). */
export const adminSchema = z.object({
  email,
  password: newPassword,
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9._-]{3,30}$/, 'use 3 to 30 letters, digits, ".", "_" or "-"')
    .optional(),
})

export const loginSchema = z.object({
  email: emailOrUsername,
  password: z.string('password_required').min(1, 'password_required').max(1000, 'password_too_long'),
})

const token = z.string('link_invalid').min(1, 'link_invalid').max(200, 'link_invalid')

export const verifySchema = z.object({ token })

export const resetSchema = z.object({ token, password: newPassword, language })

/** Asking for a confirmation or a reset link. */
export const resendSchema = z.object({ email, language })
