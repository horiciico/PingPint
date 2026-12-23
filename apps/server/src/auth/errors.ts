import type { ErrorCode } from '@pingpint/shared'

/** The English for each code that needs no number in it (C-004). */
const ENGLISH = {
  invalid_fields: 'Please check the highlighted fields.',
  name_required: 'Enter your name.',
  name_too_long: 'Use at most 50 characters.',
  email_required: 'Enter your email address.',
  login_required: 'Enter your email or username.',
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
  wrong_credentials: 'Wrong email, username or password.',
  unverified: 'Confirm your email first. Open the link we sent you, or send a new one.',
  link_invalid: 'This link is not valid.',
  link_gone: 'This link no longer works. It has expired or was already used.',
  not_logged_in: 'Please log in.',
  forbidden: 'You are not allowed to do this.',
  quiz_not_found: 'This quiz does not exist.',
  user_not_found: 'This user does not exist.',
  role_invalid: 'Choose the role ADMIN or HOST.',
  user_not_confirmed: 'This user has not confirmed their email yet.',
  cannot_change_own_role: 'You cannot change your own role.',
  cannot_change_env_admin: "This admin is set in the server's settings and cannot be changed here.",
  banned: 'Your account is banned.',
  days_invalid: 'Choose 1, 7 or 30 days, or until the ban is lifted.',
  cannot_ban_self: 'You cannot ban yourself.',
  cannot_ban_env_admin: "This admin is set in the server's settings and cannot be banned.",
  word_invalid: 'Use one word of 2 to 40 letters or digits.',
  word_exists: 'This word is already in the list.',
  word_not_found: 'This word does not exist.',
  cannot_delete_self: 'You cannot delete your own account.',
  cannot_delete_env_admin: "This admin is set in the server's settings and cannot be deleted here.",
  reason_invalid: 'Give a reason of 1 to 255 characters.',
  decision_invalid: 'Choose to approve or to reject.',
  quiz_not_pending: 'This quiz is not waiting for a decision.',
  quiz_not_rejected: 'This quiz was not rejected.',
  title_too_long: 'Use at most 100 characters for the title.',
  description_too_long: 'Use at most 500 characters for the description.',
  question_text_too_long: 'Use at most 300 characters for a question.',
  option_text_too_long: 'Use at most 200 characters for an answer.',
  too_many_questions: 'A quiz can have at most 100 questions.',
  too_many_options: 'A question can have at most 4 answers.',
  more_than_one_correct: 'Only one answer can be marked correct.',
  time_limit_invalid: 'Choose a time from 5 to 120 seconds.',
  points_invalid: 'Choose from 1 to 10000 points.',
} satisfies Partial<Record<ErrorCode, string>>

export type FixedCode = keyof typeof ENGLISH

/** The body of an error answer. */
export const problem = (code: FixedCode) => ({ code, message: ENGLISH[code] })

/** The body of a 400 or 409 that points at fields: a code and its English for each. */
export function fieldProblems(code: FixedCode, fields: Record<string, FixedCode>) {
  const errors = Object.fromEntries(Object.entries(fields).map(([field, of]) => [field, ENGLISH[of]]))
  return { ...problem(code), errors, errorCodes: fields }
}
