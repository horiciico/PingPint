export const COOKIE_NAME = 'pp_session'
export const SESSION_SECONDS = 48 * 60 * 60

export const cookieOptions = () => ({
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: process.env.NODE_ENV === 'production',
  path: '/',
})
