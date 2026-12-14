import type { PasswordProblem } from './errors.js'

export type Role = 'HOST' | 'ADMIN'

/** The signed-in user as the API returns it (C-001). */
export interface PublicUser {
  id: string
  email: string
  name: string
  role: Role
}

/** Why a password is not acceptable (D-023), or null if it is. */
export function passwordProblem(password: string): PasswordProblem | null {
  if (password.length < 8) return 'password_too_short'
  // bcrypt ignores everything after 72 bytes.
  if (new TextEncoder().encode(password).length > 72) return 'password_too_long'
  if (!/\p{Lu}/u.test(password)) return 'password_no_capital'
  if (!/\d/.test(password)) return 'password_no_number'
  return null
}
