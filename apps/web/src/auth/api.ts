import type { Language, PublicUser } from '@pingpint/shared'
import { json, request } from '../api'

export { ApiError } from '../api'

const call = (path: string, method: 'GET' | 'POST', body?: object) => request(`/api/auth/${path}`, method, body)

const userFrom = async (res: Response) => (await json<{ user: PublicUser }>(res)).user

export const api = {
  me: async () => userFrom(await call('me', 'GET')),
  login: async (input: { email: string; password: string }) => userFrom(await call('login', 'POST', input)),
  /** Creates an unconfirmed account and returns the email the link was sent to (D-027). */
  register: async (input: { name: string; email: string; password: string; language: Language }) =>
    (await json<{ email: string }>(await call('register', 'POST', input))).email,
  verify: async (token: string) => {
    await call('verify', 'POST', { token })
  },
  resend: async (email: string, language: Language) => {
    await call('resend-verification', 'POST', { email, language })
  },
  forgotPassword: async (email: string, language: Language) => {
    await call('forgot-password', 'POST', { email, language })
  },
  /** Checks a reset link without using it up (D-028). */
  checkReset: async (token: string) => {
    await call('reset-password/check', 'POST', { token })
  },
  resetPassword: async (token: string, password: string, language: Language) => {
    await call('reset-password', 'POST', { token, password, language })
  },
  logout: async () => {
    await call('logout', 'POST')
  },
}
