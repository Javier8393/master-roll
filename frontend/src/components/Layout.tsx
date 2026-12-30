import { NavLink, Outlet, useMatch, useNavigate } from 'react-router-dom'
import { API_ORIGIN } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import { D20 } from './ui'

const roles = {
  player: { label: 'Jugador', icon: 'M12 3 21 6v5c0 5-4 8-9 11-5-3-9-6-9-11V6Z M12 7v10 M8 10h8' },
  master: { label: 'Máster', icon: 'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14 M5 9l4 1 M15 10l4-1' },
  admin: { label: 'Admin', icon: 'M2 6l5 4 5-7 5 7 5-4-3 11H5Z M6 21h12' },
}

const navClass = ({ isActive }: { isActive: boolean }) =>
  `inline-flex min-h-11 items-center rounded-lg px-1 text-xs font-medium whitespace-nowrap transition min-[370px]:px-2 sm:px-3 sm:text-sm ${
    isActive ? 'bg-brand-400/15 text-brand-300 ring-1 ring-inset ring-brand-400/30' : 'text-slate-300 hover:bg-night-800 hover:text-white'
  }`

export default function Layout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const inCampaign = useMatch('/campanas/:id')
  const role = user?.has_admin_access ? 'admin' : user?.has_master_access ? 'master' : 'player'

  return (
    <div data-role={role} className="flex min-h-dvh flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded focus:bg-brand-400 focus:px-3 focus:py-2 focus:text-night-950">
        Saltar al contenido
      </a>
      <header className={`${inCampaign ? '' : 'sticky top-0 z-30'} border-b border-brand-400/25 bg-night-950/90 backdrop-blur`}>
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-1 gap-y-1 px-3 py-2 sm:gap-x-4 sm:px-4">
          <NavLink to="/" className="flex min-h-11 items-center gap-2 text-brand-400" aria-label="Master Roll, inicio">
            <D20 className="size-6 min-[360px]:size-8" />
            <span className="font-display text-xs font-bold tracking-wider text-white min-[360px]:text-base sm:text-lg">Master <span className="text-brand-400">Roll</span></span>
          </NavLink>
          <nav aria-label="Principal" className="order-last -mx-1 flex w-full justify-between overflow-x-auto sm:justify-start sm:gap-1 lg:order-none lg:w-auto">
            <NavLink to="/" end className={navClass}>Inicio</NavLink>
            <NavLink to="/personajes" className={navClass}>Personajes</NavLink>
            <NavLink to="/campanas" end className={navClass}>Campañas</NavLink>
            <NavLink to="/compendio" className={navClass}>Compendio</NavLink>
            {user?.has_admin_access && (
              <NavLink to="/administracion" className={navClass} aria-label="Administración">
                Admin<span className="hidden sm:inline">istración</span>
              </NavLink>
            )}
          </nav>
          <div className="ml-auto flex items-center gap-2 sm:gap-3">
            <span className="hidden max-w-32 truncate text-sm text-slate-300 md:inline" title={user?.username}>{user?.alias}</span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-role/50 bg-role/10 px-2.5 py-1 text-xs font-semibold text-role">
              <svg aria-hidden="true" className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d={roles[role].icon} />
              </svg>
              {roles[role].label}
            </span>
            <button
              type="button"
              className="btn-ghost px-3 sm:px-4"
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
      <main id="main" className={`mx-auto w-full max-w-6xl flex-1 px-4 pb-10 ${inCampaign ? 'pt-4 sm:pt-6' : 'pt-8 sm:pt-10'}`}>
        <Outlet />
      </main>
      <footer className="border-t border-night-800 px-4 py-6 text-center text-xs text-slate-400">
        Master Roll · proyecto de aprendizaje full-stack · Django REST Framework + React ·{' '}
        <a className="underline hover:text-brand-300" href={`${API_ORIGIN}/api/v1/docs/`}>Documentación de la API</a>
      </footer>
    </div>
  )
}
