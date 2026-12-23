import type { Quiz, QuizSummary, SavedQuiz } from '@pingpint/shared'
import { json, request } from '../api'
import type { QuizBody } from './draft'

/** The quiz API (C-018). Every call throws an ApiError when it fails. */
export const quizzes = {
  list: async () => (await json<{ quizzes: QuizSummary[] }>(await request('/api/quizzes', 'GET'))).quizzes,
  /** An empty quiz: any quiz can be saved as it is (D-030). */
  create: async () => (await json<{ quiz: Quiz }>(await request('/api/quizzes', 'POST', {}))).quiz,
  get: async (id: string) => (await json<{ quiz: Quiz }>(await request(`/api/quizzes/${id}`, 'GET'))).quiz,
  /** The saved quiz, and the forbidden words the save found in it (D-038). */
  save: async (id: string, body: QuizBody) => json<SavedQuiz>(await request(`/api/quizzes/${id}`, 'PUT', body)),
  /** Ask for another review of a rejected quiz (D-039). */
  requestReview: async (id: string) => json<SavedQuiz>(await request(`/api/quizzes/${id}/review-request`, 'POST')),
  remove: async (id: string) => {
    await request(`/api/quizzes/${id}`, 'DELETE')
  },
}
