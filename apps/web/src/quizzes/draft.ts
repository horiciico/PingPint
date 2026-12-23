import { POINTS, TIME_LIMIT, type Quiz } from '@pingpint/shared'

export interface DraftOption {
  text: string
  isCorrect: boolean
}

export interface DraftQuestion {
  /** Tells questions apart while they move; the server gives new ids on every save. */
  key: string
  text: string
  timeLimitSec: number
  points: number
  options: DraftOption[]
}

/** A quiz as it is being edited, before it is saved. */
export interface Draft {
  title: string
  description: string
  questions: DraftQuestion[]
}

/** What the server takes in a save (C-018). */
export interface QuizBody {
  title: string
  description: string
  questions: { text: string; timeLimitSec: number; points: number; options: DraftOption[] }[]
}

let nextKey = 0
const newKey = () => `question-${nextKey++}`

export const fromQuiz = (quiz: Quiz): Draft => ({
  title: quiz.title,
  description: quiz.description ?? '',
  questions: quiz.questions.map(({ text, timeLimitSec, points, options }) => ({
    key: newKey(),
    text,
    timeLimitSec,
    points,
    options: options.map(({ text, isCorrect }) => ({ text, isCorrect })),
  })),
})

export const toBody = (draft: Draft): QuizBody => ({
  title: draft.title,
  description: draft.description,
  questions: draft.questions.map(({ text, timeLimitSec, points, options }) => ({ text, timeLimitSec, points, options })),
})

/** A new question: 4 empty answers, none correct. */
export const newQuestion = (): DraftQuestion => ({
  key: newKey(),
  text: '',
  timeLimitSec: TIME_LIMIT.default,
  points: POINTS.default,
  options: Array.from({ length: 4 }, () => ({ text: '', isCorrect: false })),
})

/** What is missing in a question. These are warnings: a quiz is saved as it is (D-030). */
export type Problem = { kind: 'text' } | { kind: 'few' } | { kind: 'empty'; count: number } | { kind: 'correct' }

export function problemsOf({ text, options }: DraftQuestion): Problem[] {
  const empty = options.filter((option) => !option.text.trim()).length
  return [
    ...(text.trim() ? [] : [{ kind: 'text' } as const]),
    ...(options.length < 2 ? [{ kind: 'few' } as const] : []),
    ...(empty ? [{ kind: 'empty', count: empty } as const] : []),
    ...(options.some((option) => option.isCorrect) ? [] : [{ kind: 'correct' } as const]),
  ]
}

/** The list with two places exchanged. */
export function swap<T>(list: T[], i: number, j: number): T[] {
  const copy = [...list]
  ;[copy[i], copy[j]] = [copy[j], copy[i]]
  return copy
}
