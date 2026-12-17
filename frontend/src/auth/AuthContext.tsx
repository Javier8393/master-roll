import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, tokens } from '../api/client'
import type { User } from '../api/types'

interface AuthState {
  user: User | null
  loading: boolean
  /** True after the user pressed "Salir" in this tab. */
  loggedOut: boolean
  login: (username: string, password: string) => Promise<void>
  register: (username: string, email: string, password: string) => Promise<void>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(Boolean(tokens.access))
  const [loggedOut, setLoggedOut] = useState(false)

  const loadMe = useCallback(async () => {
    const { data } = await api.get<User>('/auth/me/')
    setUser(data)
  }, [])

  useEffect(() => {
    if (!tokens.access) return
    api
      .get<User>('/auth/me/')
      .then(({ data }) => setUser(data))
      .catch(() => tokens.clear())
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    const onLogout = () => setUser(null)
    window.addEventListener('mr:logout', onLogout)
    return () => window.removeEventListener('mr:logout', onLogout)
  }, [])

  const value = useMemo<AuthState>(
    () => ({
      user,
      loading,
      loggedOut,
      async login(username, password) {
        const { data } = await api.post('/auth/login/', { username, password })
        tokens.set(data.access, data.refresh)
        await loadMe()
      },
      async register(username, email, password) {
        const { data } = await api.post('/auth/register/', { username, email, password })
        tokens.set(data.access, data.refresh)
        setUser(data.user)
      },
      async logout() {
        const refresh = tokens.refresh
        try {
          if (refresh) await api.post('/auth/logout/', { refresh })
        } finally {
          tokens.clear()
          setLoggedOut(true)
          setUser(null)
        }
      },
    }),
    [user, loading, loggedOut, loadMe],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
