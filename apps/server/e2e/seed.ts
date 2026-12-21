// Empties the E2E database and creates the accounts the browser tests log in with.
// It deletes every user, so it only runs against a database whose name ends in "_e2e".
import bcrypt from 'bcryptjs'
import { getDb } from '../src/db.js'

const database = new URL(process.env.DATABASE_URL ?? 'postgresql://x/none').pathname
if (!database.endsWith('_e2e')) {
  throw new Error(`Refusing to seed "${database.slice(1)}": the database name must end in "_e2e".`)
}

// Throwaway test accounts; the same values are in apps/web/e2e/accounts.ts.
// The admin is not here: the server creates it from the e2e settings (E2E_ENV in scripts/test-runner.mjs) when it starts (D-031).
const passwordHash = await bcrypt.hash('E2e-Password-1', 10)
const emailVerifiedAt = new Date()
const db = getDb()
await db.user.deleteMany() // their email tokens go with them
await db.user.createMany({
  data: [
    { name: 'Seed Host', email: 'host@e2e.invalid', passwordHash, role: 'HOST', emailVerifiedAt },
    { name: 'Disabled Host', email: 'disabled@e2e.invalid', passwordHash, isActive: false, emailVerifiedAt },
    { name: 'Unconfirmed Host', email: 'unconfirmed@e2e.invalid', passwordHash },
    { name: 'Forgetful Host', email: 'forgetful@e2e.invalid', passwordHash, emailVerifiedAt },
    // Enough accounts to fill more than one page of the admin's user list. Dated far ahead, so they are
    // always first in the list (newest first) and a test can count on finding them on the first page.
    ...Array.from({ length: 7 }, (_, n) => ({
      name: `Extra Host ${n + 1}`,
      email: `extra${n + 1}@e2e.invalid`,
      passwordHash,
      emailVerifiedAt,
      createdAt: new Date(Date.UTC(2999, 0, 1) - n * 1000),
    })),
  ],
})
// A quiz for the admin to read (extra3's), with one question.
const reader = await db.user.findUniqueOrThrow({ where: { email: 'extra3@e2e.invalid' } })
await db.quiz.create({
  data: {
    title: 'Seeded pub quiz',
    description: 'For the admin to read',
    ownerId: reader.id,
    questions: {
      create: [
        {
          position: 0,
          text: 'Which river flows through Cluj-Napoca?',
          options: { create: [{ position: 0, text: 'Mureș', isCorrect: false }, { position: 1, text: 'Someș', isCorrect: true }] },
        },
      ],
    },
  },
})
// An account with a quiz for the admin to delete. Dated just after the 7 extras, so the first page still holds eight of the seeded accounts.
await db.user.create({
  data: {
    name: 'Delete Me',
    email: 'deleteme@e2e.invalid',
    passwordHash,
    emailVerifiedAt,
    createdAt: new Date(Date.UTC(2999, 0, 1) - 7 * 1000),
    quizzes: { create: { title: 'Quiz that goes with the account' } },
  },
})
await db.$disconnect()
