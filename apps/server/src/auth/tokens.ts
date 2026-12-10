import { createHash, randomBytes } from 'node:crypto'
import { getDb } from '../db.js'

/** How long an email link works (D-027). */
export const TOKEN_MS = 60 * 60 * 1000

const hash = (token: string) => createHash('sha256').update(token).digest('hex')

/**
 * Makes a new email link token for the account and returns it. Only its hash is stored.
 * The account's older unused tokens are marked used, so only the newest link works.
 */
export async function newEmailToken(userId: string): Promise<string> {
  const token = randomBytes(32).toString('base64url')
  const now = new Date()
  const db = getDb()
  await db.$transaction([
    db.emailToken.updateMany({ where: { userId, usedAt: null }, data: { usedAt: now } }),
    db.emailToken.create({
      data: { userId, tokenHash: hash(token), expiresAt: new Date(now.getTime() + TOKEN_MS) },
    }),
  ])
  return token
}

/**
 * Uses the token and confirms the account's email. Returns false when the token is unknown,
 * used or expired. The single conditional update means two clicks at once cannot both succeed.
 */
export async function useEmailToken(token: string): Promise<boolean> {
  const tokenHash = hash(token)
  const now = new Date()
  return getDb().$transaction(async (tx) => {
    const { count } = await tx.emailToken.updateMany({
      where: { tokenHash, usedAt: null, expiresAt: { gt: now } },
      data: { usedAt: now },
    })
    if (!count) return false
    const { userId } = await tx.emailToken.findUniqueOrThrow({ where: { tokenHash } })
    await tx.user.update({ where: { id: userId }, data: { emailVerifiedAt: now } })
    return true
  })
}

/** True while the account has a link that still works; a pending sign-up is then left alone (D-027). */
export async function hasUsableToken(userId: string): Promise<boolean> {
  return (await getDb().emailToken.count({ where: { userId, usedAt: null, expiresAt: { gt: new Date() } } })) > 0
}

/** How long used or expired links, and sign-ups never confirmed, are kept (D-027). */
export const KEEP_MS = 7 * 24 * 60 * 60 * 1000

/** Deletes links that expired over 7 days ago and sign-ups not confirmed or changed for 7 days. */
export async function cleanUp(now = new Date()) {
  const before = new Date(now.getTime() - KEEP_MS)
  const db = getDb()
  await db.$transaction([
    db.emailToken.deleteMany({ where: { expiresAt: { lt: before } } }),
    db.user.deleteMany({ where: { emailVerifiedAt: null, updatedAt: { lt: before } } }),
  ])
}
