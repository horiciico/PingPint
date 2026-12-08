import type { PublicUser } from '@pingpint/shared'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { api } from './api'
import { AuthContext, type Auth } from './context'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<PublicUser | null>(null)
  const [isLoading, setLoading] = useState(true)

  // The cookie cannot be read by scripts: ask the server who is signed in.
  useEffect(() => {
    api
      .me()
      .then(setUser, () => setUser(null))
      .finally(() => setLoading(false))
  }, [])

  const auth = useMemo<Auth>(
    () => ({
      user,
      isLoading,
      login: async (input) => setUser(await api.login(input)),
      register: async (input) => setUser(await api.register(input)),
      logout: async () => {
        await api.logout()
        setUser(null)
      },
    }),
    [user, isLoading],
  )

  return <AuthContext value={auth}>{children}</AuthContext>
}
