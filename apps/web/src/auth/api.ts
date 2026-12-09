import type { PublicUser } from '@pingpint/shared'

/** A failed call to the auth API (C-001). `message` is shown to the user. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly errors: Record<string, string> = {},
    readonly retryAfter = 0,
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
  const data = (await res.json().catch(() => ({}))) as { message?: string; errors?: Record<string, string> }
  const message = data.message ?? SERVER_ERROR
  throw new ApiError(message, res.status, data.errors, Number(res.headers.get('retry-after') ?? 0))
}

const SERVER_ERROR = 'Something went wrong on our side. Please try again.'

async function userFrom(res: Response): Promise<PublicUser> {
  try {
    return ((await res.json()) as { user: PublicUser }).user
  } catch {
    throw new ApiError(SERVER_ERROR, res.status)
  }
}

export const api = {
  me: async () => userFrom(await call('me', 'GET')),
  login: async (input: { email: string; password: string }) => userFrom(await call('login', 'POST', input)),
  register: async (input: { name: string; email: string; password: string }) =>
    userFrom(await call('register', 'POST', input)),
  logout: async () => {
    await call('logout', 'POST')
  },
}
