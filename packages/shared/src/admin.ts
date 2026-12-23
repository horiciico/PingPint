import type { Role, UserBan } from './auth.js'
import type { Quiz, QuizSummary } from './quiz.js'

/** How many users the admin's list shows on a page (C-010). */
export const ADMIN_PAGE_SIZE = 10

/** The longest reason an admin gives when deleting a quiz (C-011). */
export const REASON_MAX = 255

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
  /** The ban in force, if any (C-013). */
  ban: UserBan | null
}

export interface AdminUsersPage {
  users: AdminUser[]
  /** The page shown, from 1: the one asked for, or the last one when that is past the end. */
  page: number
  pages: number
  total: number
}

/** Whose quizzes a page of the admin's list shows (C-010). */
export interface AdminQuizOwner {
  id: string
  name: string
  email: string
}

/** One page of a user's quizzes, the last changed first. Ten to a page, like the users (ADMIN_PAGE_SIZE). */
export interface AdminQuizzesPage {
  user: AdminQuizOwner
  quizzes: QuizSummary[]
  /** The page shown, from 1: the one asked for, or the last one when that is past the end. */
  page: number
  /** At least 1, also when the user has no quizzes. */
  pages: number
  total: number
}

/** A whole quiz for the admin to read, and whose it is. */
export interface AdminQuizView {
  quiz: Quiz
  owner: { id: string; name: string }
  /** The listed words found in the quiz now (not stored). */
  words: string[]
}

/** One quiz waiting for an admin's decision (C-017). */
export interface ReviewQueueItem {
  id: string
  title: string
  description: string | null
  updatedAt: string
  questionCount: number
  owner: { id: string; name: string }
  /** The listed words found in the quiz now (not stored). */
  words: string[]
}

/** One page of the review queue, the oldest first. Ten to a page, like the users (ADMIN_PAGE_SIZE). */
export interface ReviewQueuePage {
  quizzes: ReviewQueueItem[]
  /** The page shown, from 1: the one asked for, or the last one when that is past the end. */
  page: number
  /** At least 1, also when nothing waits. */
  pages: number
  /** All quizzes that wait, on every page. */
  total: number
}

/** The numbers on the admin's dashboard (C-019). */
export interface AdminStats {
  /** Quizzes waiting for a decision. */
  pendingReviews: number
  newUsers: {
    total: number
    /** Accounts created in each of the last 7 periods of 24 hours, oldest first; the last ends at `until`. */
    perDay: number[]
    /** The server's time of the request, ISO 8601. */
    until: string
  }
}
