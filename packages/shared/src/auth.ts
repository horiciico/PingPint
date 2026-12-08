export type Role = 'HOST' | 'ADMIN'

/** The signed-in user as the API returns it (C-001). */
export interface PublicUser {
  id: string
  email: string
  name: string
  role: Role
}

/** Why a password is not acceptable (D-023), or null if it is. */
export function passwordProblem(password: string): string | null {
  if (password.length < 8) return 'Use at least 8 characters.'
  // bcrypt ignores everything after 72 bytes.
  if (new TextEncoder().encode(password).length > 72) return 'This password is too long.'
  if (!/\p{Lu}/u.test(password)) return 'Add at least one capital letter.'
  if (!/\d/.test(password)) return 'Add at least one number.'
  return null
}
