import type { UserBan } from '@pingpint/shared'

/** The ban fields of a user row. */
export interface BanFields {
  bannedAt: Date | null
  bannedUntil: Date | null
  banReason: string | null
}

/**
 * The ban that is in force, or nothing. It is worked out each time, so a ban with an end stops by
 * itself and needs no job; only an admin's lift clears the fields (D-036).
 */
export function activeBan({ bannedAt, bannedUntil, banReason }: BanFields, now = new Date()): UserBan | undefined {
  if (!bannedAt || (bannedUntil && bannedUntil <= now)) return undefined
  return { reason: banReason ?? '', until: bannedUntil?.toISOString() ?? null }
}
