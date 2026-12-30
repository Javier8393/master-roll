import { Navigate } from 'react-router-dom'
import { API_ORIGIN } from '../api/client'
import { adminUsers } from '../api/services'
import type { AdminUser } from '../api/types'
import { useAuth } from '../auth/AuthContext'
import { ErrorState, PageHeader, Spinner } from '../components/ui'
import { useAction } from '../lib/useAction'
import { useApi } from '../lib/useApi'

type Flag = 'is_master' | 'is_admin' | 'is_active'
const FLAGS: { field: Flag; label: string }[] = [
  { field: 'is_master', label: 'Máster' },
  { field: 'is_admin', label: 'Admin' },
  { field: 'is_active', label: 'Activo' },
]

export default function Admin() {
  const { user } = useAuth()
  const users = useApi<AdminUser[]>(user?.has_admin_access ? '/admin/users/' : null)
  const { message, run } = useAction()
  if (!user?.has_admin_access) return <Navigate to="/" replace />

  function toggle(u: AdminUser, field: Flag) {
    // Optimistic update: the checkbox changes at once and is reverted if the API refuses.
    const replace = (next: AdminUser) => users.setData((list) => list?.map((x) => (x.id === next.id ? next : x)) ?? null)
    replace({ ...u, [field]: !u[field] })
    run(async () => {
      try {
        replace(await adminUsers.update(u.id, { [field]: !u[field] }))
      } catch (err) {
        replace(u)
        throw err
      }
    }, `${u.username} actualizado.`)
  }

  const checkbox = (u: AdminUser, field: Flag, label: string) => (
    <label className="inline-flex min-h-11 cursor-pointer items-center gap-2">
      <input type="checkbox" className="size-5 accent-brand-400" checked={u[field]} onChange={() => toggle(u, field)} />
      <span className="sr-only">{label} de {u.username}</span>
      <span aria-hidden="true" className="text-sm text-slate-300 sm:hidden">{label}</span>
    </label>
  )

  return (
    <>
      <PageHeader eyebrow="Solo administradores" title="Administración">
        <a className="btn-primary" href={`${API_ORIGIN}/admin/game/specialization/`}>Especializaciones</a>
        <a className="btn-ghost" href={`${API_ORIGIN}/admin/game/ability/`}>Habilidades</a>
        {/* Admins get Django admin access for game content (User.is_staff follows is_admin). */}
        <a className="btn-ghost" href={`${API_ORIGIN}/admin/`}>Editar razas, oficios y estadísticas (Django admin)</a>
      </PageHeader>
      <div aria-live="polite">
        {message && <p className={`mb-4 text-sm ${message.ok ? 'text-moss-500' : 'text-ember-500'}`}>{message.text}</p>}
      </div>
      {users.loading && <Spinner />}
      {users.error && <ErrorState message={users.error} onRetry={users.retry} />}
      {users.data && (
        <>
          {/* Small screens: one card per user, every permission visible. */}
          <ul className="grid gap-3 sm:hidden" aria-label="Usuarios y permisos">
            {users.data.map((u) => (
              <li key={u.id} className="card p-4">
                <p className="break-all font-medium">{u.username}</p>
                <p className="break-words text-sm text-slate-400">Alias · {u.alias}</p>
                <div className="mt-2 flex flex-wrap gap-x-5">
                  {FLAGS.map(({ field, label }) => <span key={field}>{checkbox(u, field, label)}</span>)}
                </div>
              </li>
            ))}
          </ul>
          <div className="card hidden overflow-x-auto sm:block">
            <table className="w-full text-sm">
              <caption className="sr-only">Usuarios y permisos</caption>
              <thead className="text-left text-xs text-slate-400">
                <tr>
                  <th scope="col" className="p-3">Usuario</th>
                  <th scope="col" className="p-3">Alias</th>
                  {FLAGS.map(({ field, label }) => <th key={field} scope="col" className="p-3">{label}</th>)}
                </tr>
              </thead>
              <tbody>
                {users.data.map((u) => (
                  <tr key={u.id} className="border-t border-night-700">
                    <th scope="row" className="p-3 text-left font-medium">{u.username}</th>
                    <td className="max-w-60 break-words p-3 text-slate-400">{u.alias}</td>
                    {FLAGS.map(({ field, label }) => <td key={field} className="p-3">{checkbox(u, field, label)}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  )
}
