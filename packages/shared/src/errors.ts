/**
 * What went wrong, as the auth API says it (C-004). The web app translates the code;
 * the English `message` beside it is for logs and other API users.
 */
export type ErrorCode =
  | 'invalid_fields'
  | 'name_required'
  | 'name_too_long'
  | 'email_required'
  | 'email_invalid'
  | 'email_too_long'
  | 'email_used'
  | 'email_taken'
  | 'email_no_account'
  | 'no_account'
  | 'password_missing'
  | 'password_required'
  | 'password_too_short'
  | 'password_too_long'
  | 'password_no_capital'
  | 'password_no_number'
  | 'password_same'
  | 'wrong_credentials'
  | 'unverified'
  | 'link_invalid'
  | 'link_gone'
  | 'login_limited'
  | 'register_wait'
  | 'resend_wait'
  | 'forgot_wait'
  | 'network_wait'
  | 'not_logged_in'
  | 'forbidden'
  /** Only in the web app: the server could not be reached, or gave no code it knows. */
  | 'unreachable'
  | 'server_error'

export type PasswordProblem = Extract<ErrorCode, `password_${string}`>
