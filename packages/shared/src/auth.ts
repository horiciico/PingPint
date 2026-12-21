import type { PasswordProblem } from './errors.js'

export type Role = 'HOST' | 'ADMIN'

/** The periods an admin can ban for, in days; no period means until the ban is lifted (C-013). */
export const BAN_DAYS = [1, 7, 30] as const

/** A ban that is in force (C-014): why, and when it ends, or null until an admin lifts it. */
export interface UserBan {
  reason: string
  until: string | null
}

/** The signed-in user as the API returns it (C-014). */
export interface PublicUser {
  id: string
  email: string
  name: string
  role: Role
  /** Only while a ban is in force. */
  ban?: UserBan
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
