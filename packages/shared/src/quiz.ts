/** What a quiz may hold at most (C-016). Nothing has a minimum: an unfinished quiz can be saved (D-030). */
export const QUIZ_LIMITS = {
  title: 100,
  description: 500,
  questionText: 300,
  optionText: 200,
  questions: 100,
  options: 4,
} as const

/** Seconds a player has to answer. */
export const TIME_LIMIT = { min: 5, max: 120, default: 20 } as const

export const POINTS = { min: 1, max: 10_000, default: 1000 } as const

/** Places (`position`) count from 0, in the order the lists were saved. */
export interface AnswerOption {
  id: string
  position: number
  text: string
  isCorrect: boolean
}

export interface Question {
  id: string
  position: number
  text: string
  timeLimitSec: number
  points: number
  options: AnswerOption[]
}

/** Whether a quiz may be hosted (D-038, D-039): a forbidden word holds it for an admin's review, who approves or rejects it. */
export const QUIZ_REVIEWS = ['APPROVED', 'PENDING_REVIEW', 'REJECTED'] as const
export type QuizReview = (typeof QUIZ_REVIEWS)[number]

/** A quiz as the API answers it. Times are ISO 8601 text. */
export interface QuizInfo {
  id: string
  title: string
  description: string | null
  review: QuizReview
  /** The admin's reason while the quiz is REJECTED, otherwise null. */
  reviewReason: string | null
  createdAt: string
  updatedAt: string
}

export interface Quiz extends QuizInfo {
  questions: Question[]
}

/** One row of the list of quizzes. */
export interface QuizSummary extends QuizInfo {
  _count: { questions: number }
}

/** What saving a quiz answers (C-016): the quiz, and the forbidden words found in it on this save (D-038). */
export interface SavedQuiz {
  quiz: Quiz
  flaggedWords: string[]
}
