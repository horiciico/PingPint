import type { AdminUser, AdminUsersPage, Role } from '@pingpint/shared'
import { json, request } from '../api'

/** The admin API (C-009). Every call throws an ApiError when it fails. */
export const adminApi = {
  users: async (page: number) => json<AdminUsersPage>(await request(`/api/admin/users?page=${page}`, 'GET')),
  setRole: async (id: string, role: Role) =>
    (await json<{ user: AdminUser }>(await request(`/api/admin/users/${id}/role`, 'PUT', { role }))).user,
}
