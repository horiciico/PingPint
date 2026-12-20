import bcrypt from 'bcryptjs'
import { getDb } from '../db.js'
import { adminSchema } from './schemas.js'

/** The variables that describe the admin account (D-031). */
export interface AdminEnv {
  ADMIN_EMAIL?: string
  ADMIN_PASSWORD?: string
  ADMIN_USERNAME?: string
}

/**
 * Creates or updates the admin named in the environment (D-031). The environment wins over what is
 * in the database. Other admins are left alone. A bad value is logged and changes nothing.
 */
export async function ensureAdmin(env: AdminEnv, log: { error: (message: string) => void }) {
  if (!env.ADMIN_EMAIL && !env.ADMIN_PASSWORD && !env.ADMIN_USERNAME) return
  const input = adminSchema.safeParse({
    email: env.ADMIN_EMAIL,
    password: env.ADMIN_PASSWORD,
    username: env.ADMIN_USERNAME || undefined,
  })
  if (!input.success) {
    // Names the variables and the rules broken, never the values.
    const problems = input.error.issues.map((issue) => `ADMIN_${String(issue.path[0]).toUpperCase()}: ${issue.message}`)
    log.error(`The admin account was not set up. ${problems.join(', ')}`)
    return
  }
  const { email, password, username } = input.data

  const db = getDb()
  const user = await db.user.findUnique({ where: { email } })
  const samePassword = user !== null && (await bcrypt.compare(password, user.passwordHash))
  const upToDate =
    samePassword && user.role === 'ADMIN' && user.isActive && user.emailVerifiedAt && (!username || user.username === username)
  if (upToDate) return

  const now = new Date()
  const data = {
    role: 'ADMIN' as const,
    isActive: true,
    emailVerifiedAt: user?.emailVerifiedAt ?? now,
    username,
    // A new password ends the sessions signed in with the old one.
    ...(!samePassword && { passwordHash: await bcrypt.hash(password, 10), passwordChangedAt: user ? now : null }),
  }
  await db.$transaction(async (tx) => {
    // The username follows the environment, also away from the previous admin.
    if (username) await tx.user.updateMany({ where: { username, NOT: { email } }, data: { username: null } })
    if (user) await tx.user.update({ where: { email }, data })
    else await tx.user.create({ data: { ...data, email, name: 'Admin', passwordHash: data.passwordHash! } })
  })
}
