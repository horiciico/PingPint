import type { ErrorCode } from '@pingpint/shared'
import { en } from './i18n/en'

/** A failed call to the server's API (C-005, C-018). Screens translate the codes. */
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

/** A code this app has no text for (a newer server, or a framework error) gets the general one. */
const known = (code = ''): ErrorCode => (Object.hasOwn(en.errors, code) ? (code as ErrorCode) : 'server_error')

let onBanned: (() => void) | undefined
/** Called when the server says the signed-in user is banned (C-014), so the app can show the banned screen. */
export const whenBanned = (handler: (() => void) | undefined) => {
  onBanned = handler
}

/** Calls the API; anything but a success becomes an ApiError. */
export async function request(url: string, method: 'GET' | 'POST' | 'PUT' | 'DELETE', body?: object): Promise<Response> {
  let res: Response
  try {
    res = await fetch(url, {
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
  if (data.code === 'banned') onBanned?.()
  const errors = Object.fromEntries(Object.entries(data.errorCodes ?? {}).map(([field, code]) => [field, known(code)]))
  throw new ApiError(known(data.code), res.status, errors, Number(res.headers.get('retry-after') ?? 0), data.reason)
}

export async function json<T>(res: Response): Promise<T> {
  try {
    return (await res.json()) as T
  } catch {
    throw new ApiError('server_error', res.status)
  }
}
