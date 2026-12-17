import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { api, parseError } from '../api/client'
import type { AdminUser } from '../api/types'
import { useAuth } from '../auth/AuthContext'
import { ErrorState, PageHeader, Spinner } from '../components/ui'
import { useApi } from '../lib/useApi'

export default function Admin() {
  const { user } = useAuth()
  const users = useApi<AdminUser[]>(user?.has_admin_access ? '/admin/users/' : null)
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null)
  if (!user?.has_admin_access) return <Navigate to="/" replace />

  async function toggle(u: AdminUser, field: 'is_master' | 'is_admin' | 'is_active') {
    setMessage(null)
    // Optimistic update: the checkbox changes at once and is reverted if the API refuses.
    const replace = (next: AdminUser) => users.setData((list) => list?.map((x) => (x.id === next.id ? next : x)) ?? null)
    replace({ ...u, [field]: !u[field] })
    try {
      const { data } = await api.patch<AdminUser>(`/admin/users/${u.id}/`, { [field]: !u[field] })
      replace(data)
      setMessage({ text: `${u.username} actualizado.`, ok: true })
    } catch (err) {
      replace(u)
      setMessage({ text: parseError(err).message, ok: false })
    }
  }

  return (
    <>
      <PageHeader eyebrow="Solo administradores" title="Administración">
        <a className="btn-ghost" href={`${import.meta.env.VITE_API_URL ?? ""}/admin/`}>Editar razas, oficios y estadísticas (Django admin)</a>
      </PageHeader>
      <div aria-live="polite">
        {message && <p className={`mb-4 text-sm ${message.ok ? 'text-moss-500' : 'text-ember-500'}`}>{message.text}</p>}
      </div>
      {users.loading && <Spinner />}
      {users.error && <ErrorState message={users.error} onRetry={users.reload} />}
      {users.data && (
        <div className="card overflow-x-auto">
          <table className="w-full text-sm">
            <caption className="sr-only">Usuarios y permisos</caption>
            <thead className="text-left text-xs text-slate-400">
              <tr>
                <th scope="col" className="p-3">Usuario</th>
                <th scope="col" className="p-3">Email</th>
                <th scope="col" className="p-3">Máster</th>
                <th scope="col" className="p-3">Admin</th>
                <th scope="col" className="p-3">Activo</th>
              </tr>
            </thead>
            <tbody>
              {users.data.map((u) => (
                <tr key={u.id} className="border-t border-night-700">
                  <th scope="row" className="p-3 text-left font-medium">{u.username}</th>
                  <td className="p-3 text-slate-400">{u.email}</td>
                  {(['is_master', 'is_admin', 'is_active'] as const).map((f) => (
                    <td key={f} className="p-3">
                      <label className="inline-flex min-h-11 cursor-pointer items-center gap-2">
                        <input type="checkbox" className="size-5 accent-gold-400" checked={u[f]} onChange={() => toggle(u, f)} />
                        <span className="sr-only">{f} de {u.username}</span>
                      </label>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
