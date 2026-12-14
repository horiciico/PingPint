import type { ErrorCode, Language, PublicUser } from '@pingpint/shared'
import { en } from '../i18n/en'

/** A failed call to the auth API (C-004). Screens translate the codes. */
export class ApiError extends Error {
  constructor(
    readonly code: ErrorCode,
    readonly status: number,
    /** By field. */
    readonly errors: Record<string, ErrorCode> = {},
    readonly retryAfter = 0,
    /** Why the server refused, when it says: "unverified" for an unconfirmed email. */
    readonly reason?: string,
  ) {
    super(code)
  }
}

async function call(path: string, method: 'GET' | 'POST', body?: object): Promise<Response> {
  let res: Response
  try {
    res = await fetch(`/api/auth/${path}`, {
      method,
      headers: body ? { 'content-type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new ApiError('unreachable', 0)
  }
  if (res.ok) return res
  const data = (await res.json().catch(() => ({}))) as {
    code?: string
    errorCodes?: Record<string, string>
    reason?: string
  }
  const errors = Object.fromEntries(Object.entries(data.errorCodes ?? {}).map(([field, code]) => [field, known(code)]))
  throw new ApiError(known(data.code), res.status, errors, Number(res.headers.get('retry-after') ?? 0), data.reason)
}

/** A code this app has no text for (a newer server, or a framework error) gets the general one. */
const known = (code = ''): ErrorCode => (Object.hasOwn(en.errors, code) ? (code as ErrorCode) : 'server_error')

async function json<T>(res: Response): Promise<T> {
  try {
    return (await res.json()) as T
  } catch {
    throw new ApiError('server_error', res.status)
  }
}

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
