import type { AdminQuizView, ForbiddenWord, AdminQuizzesPage, AdminUser, AdminUsersPage, AdminStats, Quiz, ReviewQueuePage, Role } from '@pingpint/shared'
import { json, request } from '../api'

/** The admin API (C-017, C-019). Every call throws an ApiError when it fails. */
export const adminApi = {
  stats: async () => json<AdminStats>(await request('/api/admin/stats', 'GET')),
  users: async (page: number) => json<AdminUsersPage>(await request(`/api/admin/users?page=${page}`, 'GET')),
  userQuizzes: async (id: string, page: number) =>
    json<AdminQuizzesPage>(await request(`/api/admin/users/${id}/quizzes?page=${page}`, 'GET')),
  quiz: async (id: string) => json<AdminQuizView>(await request(`/api/admin/quizzes/${id}`, 'GET')),
  review: async (page: number) => json<ReviewQueuePage>(await request(`/api/admin/review?page=${page}`, 'GET')),
  /** Approve a quiz in review, or reject it with a reason (D-039). */
  decide: async (id: string, decision: 'APPROVED' | 'REJECTED', reason?: string) =>
    (await json<{ quiz: Quiz }>(await request(`/api/admin/quizzes/${id}/review`, 'PUT', { decision, reason }))).quiz,
  deleteQuiz: async (id: string, reason: string) => {
    await request(`/api/admin/quizzes/${id}`, 'DELETE', { reason })
  },
  deleteUser: async (id: string, reason: string) => {
    await request(`/api/admin/users/${id}`, 'DELETE', { reason })
  },
  ban: async (id: string, reason: string, days: number | null) =>
    (await json<{ user: AdminUser }>(await request(`/api/admin/users/${id}/ban`, 'PUT', { reason, days }))).user,
  liftBan: async (id: string) => (await json<{ user: AdminUser }>(await request(`/api/admin/users/${id}/ban`, 'DELETE'))).user,
  words: async () => (await json<{ words: ForbiddenWord[] }>(await request('/api/admin/words', 'GET'))).words,
  addWord: async (word: string) => (await json<{ word: ForbiddenWord }>(await request('/api/admin/words', 'POST', { word }))).word,
  removeWord: async (id: string) => {
    await request(`/api/admin/words/${id}`, 'DELETE')
  },
  setRole: async (id: string, role: Role) =>
    (await json<{ user: AdminUser }>(await request(`/api/admin/users/${id}/role`, 'PUT', { role }))).user,
}
