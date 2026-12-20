import type { AdminUsersPage } from '@pingpint/shared'
import { json, request } from '../api'

/** The admin API (C-008). Every call throws an ApiError when it fails. */
export const adminApi = {
  users: async (page: number) => json<AdminUsersPage>(await request(`/api/admin/users?page=${page}`, 'GET')),
}
