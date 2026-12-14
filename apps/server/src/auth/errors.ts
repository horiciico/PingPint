import type { ErrorCode } from '@pingpint/shared'

/** The English for each code that needs no number in it (C-004). */
const ENGLISH = {
  invalid_fields: 'Please check the highlighted fields.',
  name_required: 'Enter your name.',
  name_too_long: 'Use at most 50 characters.',
  email_required: 'Enter your email address.',
  email_invalid: 'Enter a valid email address.',
  email_too_long: 'This email address is too long.',
  email_used: 'This email is already used.',
  email_taken: 'An account with this email already exists. Try logging in.',
  email_no_account: 'This email has no account.',
  no_account: 'There is no account with this email. Check it, or create an account.',
  password_missing: 'Enter a password.',
  password_required: 'Enter your password.',
  password_too_short: 'Use at least 8 characters.',
  password_too_long: 'This password is too long.',
  password_no_capital: 'Add at least one capital letter.',
  password_no_number: 'Add at least one number.',
  password_same: 'Choose a password different from your current one.',
  wrong_credentials: 'Wrong email or password.',
  unverified: 'Confirm your email first. Open the link we sent you, or send a new one.',
  link_invalid: 'This link is not valid.',
  link_gone: 'This link no longer works. It has expired or was already used.',
  not_logged_in: 'Please log in.',
  forbidden: 'You are not allowed to do this.',
} satisfies Partial<Record<ErrorCode, string>>

export type FixedCode = keyof typeof ENGLISH

/** The body of an error answer. */
export const problem = (code: FixedCode) => ({ code, message: ENGLISH[code] })

/** The body of a 400 or 409 that points at fields: a code and its English for each. */
export function fieldProblems(code: FixedCode, fields: Record<string, FixedCode>) {
  const errors = Object.fromEntries(Object.entries(fields).map(([field, of]) => [field, ENGLISH[of]]))
  return { ...problem(code), errors, errorCodes: fields }
}
