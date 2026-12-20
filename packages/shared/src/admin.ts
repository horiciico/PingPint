import type { Role } from './auth.js'

/** How many users the admin's list shows on a page (C-009). */
export const ADMIN_PAGE_SIZE = 10

/** One row of the admin's user list. Never the password hash. */
export interface AdminUser {
  id: string
  name: string
  email: string
  role: Role
  createdAt: string
  /** The email was confirmed (D-027). */
  emailConfirmed: boolean
  /** False when the account was switched off. */
  isActive: boolean
  quizCount: number
  /** The admin set in the server's settings (D-031): its role cannot be changed. */
  isEnvAdmin: boolean
}

export interface AdminUsersPage {
  users: AdminUser[]
  /** The page shown, from 1: the one asked for, or the last one when that is past the end. */
  page: number
  pages: number
  total: number
}
