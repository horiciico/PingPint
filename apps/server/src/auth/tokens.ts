import { createHash, randomBytes } from 'node:crypto'
import type { Prisma, TokenPurpose } from '../../generated/prisma/client.js'
import { getDb } from '../db.js'

/** How long an email link works (D-027, D-028). */
export const TOKEN_MS = 60 * 60 * 1000

const hash = (token: string) => createHash('sha256').update(token).digest('hex')

/** A token that is unused and not expired, with this purpose. */
const usable = (token: string, purpose: TokenPurpose, now: Date) => ({
  tokenHash: hash(token),
  purpose,
  usedAt: null,
  expiresAt: { gt: now },
})

/**
 * Makes a new email link token for the account and returns it. Only its hash is stored.
 * The account's older unused tokens with the same purpose are marked used, so only the newest link works.
 */
export async function newEmailToken(userId: string, purpose: TokenPurpose): Promise<string> {
  const token = randomBytes(32).toString('base64url')
  const now = new Date()
  const db = getDb()
  await db.$transaction([
    db.emailToken.updateMany({ where: { userId, purpose, usedAt: null }, data: { usedAt: now } }),
    db.emailToken.create({
      data: { userId, purpose, tokenHash: hash(token), expiresAt: new Date(now.getTime() + TOKEN_MS) },
    }),
  ])
  return token
}

/** The account of a usable token, without using the token up; null when it is unknown, used or expired. */
export async function findEmailToken(token: string, purpose: TokenPurpose) {
  const found = await getDb().emailToken.findFirst({ where: usable(token, purpose, new Date()), include: { user: true } })
  return found?.user ?? null
}

/**
 * Uses the token and, in the same transaction, applies the change to its account. Returns false when
 * the token is unknown, used or expired. The single conditional update means two uses at once cannot both succeed.
 */
export async function useEmailToken(
  token: string,
  purpose: TokenPurpose,
  apply: (tx: Prisma.TransactionClient, userId: string, now: Date) => Promise<unknown>,
): Promise<boolean> {
  const now = new Date()
  return getDb().$transaction(async (tx) => {
    const { count } = await tx.emailToken.updateMany({ where: usable(token, purpose, now), data: { usedAt: now } })
    if (!count) return false
    const { userId } = await tx.emailToken.findUniqueOrThrow({ where: { tokenHash: hash(token) } })
    await apply(tx, userId, now)
    return true
  })
}

/** True while the account has a confirmation link that still works; a pending sign-up is then left alone (D-027). */
export async function hasUsableToken(userId: string): Promise<boolean> {
  const where = { userId, purpose: 'VERIFY_EMAIL' as const, usedAt: null, expiresAt: { gt: new Date() } }
  return (await getDb().emailToken.count({ where })) > 0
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
