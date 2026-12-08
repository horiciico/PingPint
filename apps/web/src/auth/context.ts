import type { PublicUser } from '@pingpint/shared'
import { createContext, useContext } from 'react'
import type { api } from './api'

export interface Auth {
  user: PublicUser | null
  /** True until the first answer to "who am I?". */
  isLoading: boolean
  login: (input: Parameters<typeof api.login>[0]) => Promise<void>
  register: (input: Parameters<typeof api.register>[0]) => Promise<void>
  logout: () => Promise<void>
}

export const AuthContext = createContext<Auth | null>(null)

export function useAuth(): Auth {
  const auth = useContext(AuthContext)
  if (!auth) throw new Error('useAuth needs an AuthProvider')
  return auth
}
