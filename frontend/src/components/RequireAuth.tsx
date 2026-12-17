import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { ErrorState, Spinner } from './ui'

export default function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading, bootError, retryBoot, loggedOut } = useAuth()
  const location = useLocation()
  if (loading) return <div className="mx-auto max-w-6xl px-4"><Spinner label="Comprobando la sesión…" /></div>
  // The server could not be reached: keep the session and let the user retry.
  if (bootError) return <main className="mx-auto max-w-6xl px-4 py-10"><ErrorState message={bootError} onRetry={retryBoot} /></main>
  // Remember where the user was only when the session expired, not after "Salir".
  if (!user) return <Navigate to="/entrar" replace state={loggedOut ? null : { from: location.pathname }} />
  return children
}
