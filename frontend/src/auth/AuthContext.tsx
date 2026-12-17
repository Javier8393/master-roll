import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, parseError, tokens } from '../api/client'
import type { User } from '../api/types'

interface AuthState {
  user: User | null
  loading: boolean
  /** The session could not be checked (network error or server down); tokens are kept. */
  bootError: string | null
  retryBoot: () => void
  /** True after the user pressed "Salir" in this tab. */
  loggedOut: boolean
  login: (username: string, password: string) => Promise<void>
  register: (username: string, email: string, password: string) => Promise<void>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthState | null>(null)

const hasSession = () => Boolean(tokens.access || tokens.refresh)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(hasSession)
  const [bootError, setBootError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [loggedOut, setLoggedOut] = useState(false)

  const loadMe = useCallback(async () => {
    const { data } = await api.get<User>('/auth/me/')
    setUser(data)
  }, [])

  // On start, check the stored session. An expired access token is refreshed
  // by the API client; only a rejected refresh token ends the session (the
  // client clears the tokens then). Any other error keeps them.
  useEffect(() => {
    if (!hasSession()) return
    let active = true
    api
      .get<User>('/auth/me/')
      .then(({ data }) => {
        if (!active) return
        setUser(data)
        setBootError(null)
      })
      .catch((err) => {
        if (!active) return
        const error = parseError(err)
        if (error.status === 401) tokens.clear()
        else setBootError(error.message)
      })
      .finally(() => active && setLoading(false))
    return () => {
      active = false
    }
  }, [attempt])

  useEffect(() => {
    const onLogout = () => setUser(null)
    window.addEventListener('mr:logout', onLogout)
    return () => window.removeEventListener('mr:logout', onLogout)
  }, [])

  const value = useMemo<AuthState>(
    () => ({
      user,
      loading,
      bootError,
      loggedOut,
      retryBoot() {
        setBootError(null)
        setLoading(true)
        setAttempt((n) => n + 1)
      },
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
          // The refresh token is the credential: this works even with an expired access token.
          if (refresh) await api.post('/auth/logout/', { refresh })
        } catch {
          // The local session ends anyway; the token expires on its own.
        } finally {
          tokens.clear()
          setLoggedOut(true)
          setUser(null)
        }
      },
    }),
    [user, loading, bootError, loggedOut, loadMe],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
