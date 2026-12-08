// Empties the E2E database and creates the accounts the browser tests log in with.
// It deletes every user, so it only runs against a database whose name ends in "_e2e".
import bcrypt from 'bcryptjs'
import { getDb } from '../src/db.js'

const database = new URL(process.env.DATABASE_URL ?? 'postgresql://x/none').pathname
if (!database.endsWith('_e2e')) {
  throw new Error(`Refusing to seed "${database.slice(1)}": the database name must end in "_e2e".`)
}

// Throwaway test accounts; the same values are in apps/web/e2e/accounts.ts.
const passwordHash = await bcrypt.hash('E2e-Password-1', 10)
const db = getDb()
await db.user.deleteMany()
await db.user.createMany({
  data: [
    { name: 'Seed Host', email: 'host@e2e.invalid', passwordHash, role: 'HOST' },
    { name: 'Seed Admin', email: 'admin@e2e.invalid', passwordHash, role: 'ADMIN' },
    { name: 'Disabled Host', email: 'disabled@e2e.invalid', passwordHash, isActive: false },
  ],
})
await db.$disconnect()
