import type { Job, Race, Stat } from '../api/types'
import { AbilityList, Paths } from '../components/Progression'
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
        Suma raza, oficio, puntos y pasivas para calcular cada atributo. La vida máxima es Resistencia × 10, con un mínimo de 10 PV.
        Empiezas con 10 puntos y ganas 5 por nivel hasta el nivel 10. Cada subida cuesta tu nivel actual × 100 XP.
        A partir del nivel 5 puedes elegir una especialización permanente en tu ficha.
      </p>
      <details className="card mb-8 p-5 text-sm text-slate-300">
        <summary className="cursor-pointer font-semibold text-brand-300">Cómo se calculan las estadísticas de combate</summary>
        <ul className="mt-3 space-y-2">
          <li>Daño base = 5 + 2 × atributo. Usa Fuerza cuerpo a cuerpo, Destreza a distancia e Inteligencia para magia.</li>
          <li>Iniciativa = Agilidad + la mitad de Destreza redondeada hacia abajo. En combate se añadirá un D20.</li>
          <li>Esquiva = 2 × Agilidad + Destreza + Suerte, entre el 0 % y el 60 %.</li>
          <li>Defensa = Resistencia + Suerte / 2. La reducción porcentual es 100 × Defensa / (15 + Defensa).</li>
          <li>Las pasivas con modificador se aplican automáticamente. Los demás efectos y usos se resuelven en mesa.</li>
        </ul>
      </details>
      <section className="mb-10" aria-labelledby="stats">
        <h2 id="stats" className="mb-4 text-2xl">Estadísticas</h2>
        <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {stats.data?.map((s) => (
            <div key={s.id} className="card p-4">
              <dt className="font-semibold text-brand-300">{s.name}</dt>
              <dd className="mt-1 text-sm text-slate-400">{s.description}</dd>
            </div>
          ))}
        </dl>
      </section>
      {[
        { title: 'Razas', items: (races.data ?? []).filter((r) => r.playable).map((r) => ({ ...r, ability: r.racial_skill, specializations: [] })) },
        { title: 'Oficios', items: (jobs.data ?? []).map((j) => ({ ...j, ability: j.job_skill })) },
      ].map((group) => (
        <section key={group.title} className="mb-10" aria-labelledby={group.title}>
          <h2 id={group.title} className="mb-4 text-2xl">{group.title}</h2>
          <div className={group.title === 'Razas' ? 'grid gap-4 sm:grid-cols-2 lg:grid-cols-3' : 'grid gap-4'}>
            {group.items.map((item) => (
              <article key={item.id} className="card p-5">
                <h3 className="text-lg">{item.name}</h3>
                <p className="mt-1 text-sm text-slate-400">{item.description}</p>
                {!item.abilities.length && item.ability && <p className="mt-2 text-sm text-arcane-400">Habilidad: {item.ability}</p>}
                <ul className="mt-3 flex flex-wrap gap-1.5">
                  {item.modifiers.map((m) => (
                    <li key={m.stat} className={`rounded-md bg-night-950/60 px-2 py-0.5 font-mono text-xs ${m.value < 0 ? 'text-ember-500' : 'text-moss-500'}`}>
                      {m.stat_name} {m.value > 0 ? '+' : ''}{m.value}
                    </li>
                  ))}
                </ul>
                <AbilityList abilities={item.abilities} />
                {item.specializations.length > 0 && (
                  <>
                    <p className="eyebrow mt-3">Nivel 5 · Especializaciones</p>
                    <Paths branches={item.specializations} />
                  </>
                )}
              </article>
            ))}
          </div>
        </section>
      ))}
    </>
  )
}
