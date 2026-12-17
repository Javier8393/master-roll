import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { Spinner } from './ui'

export default function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading, loggedOut } = useAuth()
  const location = useLocation()
  if (loading) return <div className="mx-auto max-w-6xl px-4"><Spinner label="Comprobando la sesión…" /></div>
  // Remember where the user was only when the session expired, not after "Salir".
  if (!user) return <Navigate to="/entrar" replace state={loggedOut ? null : { from: location.pathname }} />
  return children
}
