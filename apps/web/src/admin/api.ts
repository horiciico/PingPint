import type { AdminQuizView, AdminQuizzesPage, AdminUser, AdminUsersPage, Role } from '@pingpint/shared'
import { json, request } from '../api'

/** The admin API (C-013). Every call throws an ApiError when it fails. */
export const adminApi = {
  users: async (page: number) => json<AdminUsersPage>(await request(`/api/admin/users?page=${page}`, 'GET')),
  userQuizzes: async (id: string, page: number) =>
    json<AdminQuizzesPage>(await request(`/api/admin/users/${id}/quizzes?page=${page}`, 'GET')),
  quiz: async (id: string) => json<AdminQuizView>(await request(`/api/admin/quizzes/${id}`, 'GET')),
  deleteQuiz: async (id: string, reason: string) => {
    await request(`/api/admin/quizzes/${id}`, 'DELETE', { reason })
  },
  deleteUser: async (id: string, reason: string) => {
    await request(`/api/admin/users/${id}`, 'DELETE', { reason })
  },
  ban: async (id: string, reason: string, days: number | null) =>
    (await json<{ user: AdminUser }>(await request(`/api/admin/users/${id}/ban`, 'PUT', { reason, days }))).user,
  liftBan: async (id: string) => (await json<{ user: AdminUser }>(await request(`/api/admin/users/${id}/ban`, 'DELETE'))).user,
  setRole: async (id: string, role: Role) =>
    (await json<{ user: AdminUser }>(await request(`/api/admin/users/${id}/role`, 'PUT', { role }))).user,
}
