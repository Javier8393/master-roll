import { Link } from 'react-router-dom'
import type { Campaign, Character } from '../api/types'
import { useAuth } from '../auth/AuthContext'
import CharacterCard from '../components/CharacterCard'
import { Badge, EmptyState, ErrorState, Spinner } from '../components/ui'
import { DIFFICULTY } from '../lib/display'
import { useApi } from '../lib/useApi'

export default function Dashboard() {
  const { user } = useAuth()
  const characters = useApi<Character[]>('/characters/')
  const campaigns = useApi<Campaign[]>('/campaigns/?mine=1')

  const totalLevels = characters.data?.reduce((sum, c) => sum + c.level, 0) ?? 0
  const pending = characters.data?.filter((c) => c.stat_points_available > 0).length ?? 0

  return (
    <>
      <section className="mb-10">
        <p className="eyebrow">Bienvenido de nuevo</p>
        <h1 className="mt-1 break-words text-3xl sm:text-4xl">Hola, {user?.alias}</h1>
        <dl className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ['Personajes', characters.data?.length ?? '–'],
            ['Niveles sumados', characters.data ? totalLevels : '–'],
            ['Campañas', campaigns.data?.length ?? '–'],
            ['Con puntos por gastar', characters.data ? pending : '–'],
          ].map(([label, value]) => (
            <div key={label} className="card p-4">
              <dt className="text-xs text-slate-400">{label}</dt>
              <dd className="mt-1 font-display text-3xl text-slate-50">{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="mb-12">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-2xl">Tus personajes</h2>
          <Link to="/personajes/nuevo" className="btn-primary">+ Nuevo personaje</Link>
        </div>
        {characters.loading && <Spinner />}
        {characters.error && <ErrorState message={characters.error} onRetry={characters.retry} />}
        {characters.data?.length === 0 && (
          <EmptyState title="Aún no tienes personajes" action={<Link to="/personajes/nuevo" className="btn-primary">Crear el primero</Link>}>
            Elige raza y oficio, reparte 10 puntos y empieza a jugar.
          </EmptyState>
        )}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {characters.data?.map((c) => <CharacterCard key={c.id} character={c} />)}
        </div>
      </section>

      <section>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-2xl">Tus campañas</h2>
          <Link to="/campanas" className="btn-ghost">Ver todas</Link>
        </div>
        {campaigns.loading && <Spinner />}
        {campaigns.error && <ErrorState message={campaigns.error} onRetry={campaigns.retry} />}
        {campaigns.data?.length === 0 && <EmptyState title="No participas en ninguna campaña">Busca una en Campañas y únete con uno de tus personajes.</EmptyState>}
        <ul className="grid gap-3 sm:grid-cols-2">
          {campaigns.data?.map((c) => (
            <li key={c.id}>
              <Link to={`/campanas/${c.id}`} className="card flex items-center justify-between gap-3 p-4 hover:border-brand-500/50">
                <span className="min-w-0 break-words">
                  <span className="block font-semibold text-slate-100">{c.name}</span>
                  <span className="text-sm text-slate-400">
                    {c.is_master ? 'Eres el máster' : `Máster: ${c.master_name}`} · {c.participants_count} personajes
                  </span>
                </span>
                <Badge tone={DIFFICULTY[c.difficulty].tone}>{DIFFICULTY[c.difficulty].label}</Badge>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  )
}
