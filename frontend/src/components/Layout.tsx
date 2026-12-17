import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { API_ORIGIN } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import { Badge, D20 } from './ui'

const navClass = ({ isActive }: { isActive: boolean }) =>
  `inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-medium whitespace-nowrap transition ${
    isActive ? 'bg-night-800 text-gold-300' : 'text-slate-300 hover:text-white'
  }`

export default function Layout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded focus:bg-gold-400 focus:px-3 focus:py-2 focus:text-night-950">
        Saltar al contenido
      </a>
      <header className="sticky top-0 z-30 border-b border-night-700/70 bg-night-950/85 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2">
          <NavLink to="/" className="flex min-h-11 items-center gap-2 text-gold-400" aria-label="Master Roll, inicio">
            <D20 className="size-8" />
            <span className="font-display text-lg font-bold tracking-wider text-slate-50">Master Roll</span>
          </NavLink>
          <nav aria-label="Principal" className="order-last -mx-1 flex w-full gap-1 overflow-x-auto sm:order-none sm:w-auto">
            <NavLink to="/" end className={navClass}>Inicio</NavLink>
            <NavLink to="/personajes" className={navClass}>Personajes</NavLink>
            <NavLink to="/campanas" className={navClass}>Campañas</NavLink>
            <NavLink to="/compendio" className={navClass}>Compendio</NavLink>
            {user?.has_admin_access && <NavLink to="/administracion" className={navClass}>Administración</NavLink>}
          </nav>
          <div className="ml-auto flex items-center gap-3">
            <span className="hidden text-sm text-slate-400 md:inline">{user?.username}</span>
            {user?.has_admin_access ? <Badge tone="ember">Admin</Badge> : user?.has_master_access ? <Badge tone="gold">Máster</Badge> : <Badge tone="arcane">Jugador</Badge>}
            <button
              type="button"
              className="btn-ghost"
              onClick={async () => {
                await logout()
                navigate('/entrar')
              }}
            >
              Salir
            </button>
          </div>
        </div>
      </header>
      <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:py-10">
        <Outlet />
      </main>
      <footer className="border-t border-night-800 py-6 text-center text-xs text-slate-500">
        Master Roll · proyecto de aprendizaje full-stack · Django REST Framework + React ·{' '}
        <a className="underline hover:text-gold-300" href={`${API_ORIGIN}/api/v1/docs/`}>Documentación de la API</a>
      </footer>
    </div>
  )
}
