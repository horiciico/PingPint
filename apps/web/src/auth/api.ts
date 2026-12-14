import type { PublicUser } from '@pingpint/shared'

/** A failed call to the auth API (C-003). `message` is shown to the user. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly errors: Record<string, string> = {},
    readonly retryAfter = 0,
    /** Why the server refused, when it says: "unverified" for an unconfirmed email. */
    readonly reason?: string,
  ) {
    super(message)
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
    throw new ApiError("Can't reach the server. Check your connection and try again.", 0)
  }
  if (res.ok) return res
  const data = (await res.json().catch(() => ({}))) as {
    message?: string
    errors?: Record<string, string>
    reason?: string
  }
  const message = data.message ?? SERVER_ERROR
  throw new ApiError(message, res.status, data.errors, Number(res.headers.get('retry-after') ?? 0), data.reason)
}

const SERVER_ERROR = 'Something went wrong on our side. Please try again.'

async function json<T>(res: Response): Promise<T> {
  try {
    return (await res.json()) as T
  } catch {
    throw new ApiError(SERVER_ERROR, res.status)
  }
}

const userFrom = async (res: Response) => (await json<{ user: PublicUser }>(res)).user

export const api = {
  me: async () => userFrom(await call('me', 'GET')),
  login: async (input: { email: string; password: string }) => userFrom(await call('login', 'POST', input)),
  /** Creates an unconfirmed account and returns the email the link was sent to (D-027). */
  register: async (input: { name: string; email: string; password: string }) =>
    (await json<{ email: string }>(await call('register', 'POST', input))).email,
  verify: async (token: string) => {
    await call('verify', 'POST', { token })
  },
  resend: async (email: string) => {
    await call('resend-verification', 'POST', { email })
  },
  forgotPassword: async (email: string) => {
    await call('forgot-password', 'POST', { email })
  },
  /** Checks a reset link without using it up (D-028). */
  checkReset: async (token: string) => {
    await call('reset-password/check', 'POST', { token })
  },
  resetPassword: async (token: string, password: string) => {
    await call('reset-password', 'POST', { token, password })
  },
  logout: async () => {
    await call('logout', 'POST')
  },
}
