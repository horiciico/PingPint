// What the quiz routes read, for the host (C-018) and for the admin (C-010): the same shape.

export const INFO = { id: true, title: true, description: true, review: true, reviewReason: true, createdAt: true, updatedAt: true } as const

/** A whole quiz as the API answers it: everything in order, without the keys that link the rows. */
export const FULL = {
  ...INFO,
  questions: {
    orderBy: { position: 'asc' },
    select: {
      id: true,
      position: true,
      text: true,
      timeLimitSec: true,
      points: true,
      options: { orderBy: { position: 'asc' }, select: { id: true, position: true, text: true, isCorrect: true } },
    },
  },
} as const
