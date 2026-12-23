import { findForbidden, quizTexts } from '@pingpint/shared'
import { getDb } from '../db.js'

/** The quizzes read at a time. */
export const RECHECK_BATCH = 50

const logs = 'Could not check the saved quizzes for a new forbidden word'

/**
 * Checks the approved quizzes against words that were just added (D-040), in the background.
 * One scan runs at a time: words added meanwhile wait and are checked together in one more pass.
 * Nothing is stored, so a scan cut off by a restart is lost.
 */
export function createRechecker(log: { error: (details: object, message: string) => void }, batchSize = RECHECK_BATCH, db = getDb()) {
  let waiting = new Set<string>()
  let running: Promise<void> | undefined

  /** One pass over every approved quiz, by id, a batch at a time. */
  async function pass(words: Set<string>) {
    let after: string | undefined
    for (;;) {
      const batch = await db.quiz.findMany({
        // After the last id seen, not a cursor: a quiz deleted meanwhile cannot end the scan early.
        where: { review: 'APPROVED', ...(after ? { id: { gt: after } } : {}) },
        orderBy: { id: 'asc' },
        take: batchSize,
        select: {
          id: true,
          title: true,
          description: true,
          updatedAt: true,
          questions: { select: { text: true, options: { select: { text: true } } } },
        },
      })
      for (const quiz of batch) {
        if (!findForbidden(quizTexts(quiz), words).length) continue
        // Only if nobody saved it since it was read (a save checks the whole quiz), and with its saved date kept.
        await db.quiz.updateMany({
          where: { id: quiz.id, review: 'APPROVED', updatedAt: quiz.updatedAt },
          data: { review: 'PENDING_REVIEW', updatedAt: quiz.updatedAt },
        })
      }
      if (batch.length < batchSize) return
      after = batch[batch.length - 1].id
      // Let the requests waiting in line go first.
      await new Promise((resolve) => setImmediate(resolve))
    }
  }

  async function run() {
    try {
      while (waiting.size) {
        const words = waiting
        waiting = new Set()
        try {
          await pass(words)
        } catch (error) {
          log.error({ err: error }, logs)
        }
      }
    } finally {
      running = undefined
    }
  }

  return {
    /** Returns at once; the scan goes on in the background. */
    start(words: string[]): void {
      for (const word of words) waiting.add(word)
      running ??= run()
    },
    /** Resolves when no scan runs: for tests and for closing the server. */
    idle: async (): Promise<void> => running,
  }
}
