import type { Job, Race, Stat } from '../api/types'
import { ErrorState, PageHeader, Spinner } from '../components/ui'
import { useApi } from '../lib/useApi'

export default function Compendium() {
  const stats = useApi<Stat[]>('/stats/?active=1')
  const races = useApi<Race[]>('/races/?active=1')
  const jobs = useApi<Job[]>('/jobs/?active=1')
  if (stats.loading || races.loading || jobs.loading) return <Spinner />
  const error = stats.error ?? races.error ?? jobs.error
  if (error) return <ErrorState message={error} onRetry={stats.retry ?? races.retry ?? jobs.retry ? () => { stats.reload(); races.reload(); jobs.reload() } : undefined} />

  return (
    <>
      <PageHeader eyebrow="Reglas del juego" title="Compendio" />
      <p className="-mt-4 mb-8 max-w-3xl text-slate-400">
        Estadística final = raza + oficio + puntos asignados. La vida máxima es Resistencia × 10. Se empieza con 10 puntos y cada nivel da 5 más; subir del nivel N al N+1 cuesta N × 100 XP.
      </p>
      <section className="mb-10" aria-labelledby="stats">
        <h2 id="stats" className="mb-4 text-2xl">Estadísticas</h2>
        <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {stats.data?.map((s) => (
            <div key={s.id} className="card p-4">
              <dt className="font-semibold text-gold-300">{s.name}</dt>
              <dd className="mt-1 text-sm text-slate-400">{s.description}</dd>
            </div>
          ))}
        </dl>
      </section>
      {[
        { title: 'Razas', items: (races.data ?? []).map((r) => ({ ...r, ability: r.racial_skill })) },
        { title: 'Oficios', items: (jobs.data ?? []).map((j) => ({ ...j, ability: j.job_skill })) },
      ].map((group) => (
        <section key={group.title} className="mb-10" aria-labelledby={group.title}>
          <h2 id={group.title} className="mb-4 text-2xl">{group.title}</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {group.items.map((item) => (
              <article key={item.id} className="card p-5">
                <h3 className="text-lg">{item.name}</h3>
                <p className="mt-1 text-sm text-slate-400">{item.description}</p>
                {item.ability && <p className="mt-2 text-sm text-arcane-400">Habilidad: {item.ability}</p>}
                <ul className="mt-3 flex flex-wrap gap-1.5">
                  {item.modifiers.map((m) => (
                    <li key={m.stat} className={`rounded-md bg-night-950/60 px-2 py-0.5 font-mono text-xs ${m.value < 0 ? 'text-ember-500' : 'text-moss-500'}`}>
                      {m.stat_name} {m.value > 0 ? '+' : ''}{m.value}
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </section>
      ))}
    </>
  )
}
