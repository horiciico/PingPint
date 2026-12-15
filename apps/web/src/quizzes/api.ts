import type { Quiz, QuizSummary } from '@pingpint/shared'
import { json, request } from '../api'
import type { QuizBody } from './draft'

/** The quiz API (C-006). Every call throws an ApiError when it fails. */
export const quizzes = {
  list: async () => (await json<{ quizzes: QuizSummary[] }>(await request('/api/quizzes', 'GET'))).quizzes,
  /** An empty quiz: any quiz can be saved as it is (D-030). */
  create: async () => (await json<{ quiz: Quiz }>(await request('/api/quizzes', 'POST', {}))).quiz,
  get: async (id: string) => (await json<{ quiz: Quiz }>(await request(`/api/quizzes/${id}`, 'GET'))).quiz,
  save: async (id: string, body: QuizBody) => (await json<{ quiz: Quiz }>(await request(`/api/quizzes/${id}`, 'PUT', body))).quiz,
  remove: async (id: string) => {
    await request(`/api/quizzes/${id}`, 'DELETE')
  },
}
