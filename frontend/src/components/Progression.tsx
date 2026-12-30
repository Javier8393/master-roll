import type { Ability, Derived, Specialization } from '../api/types'
import { Badge } from './ui'

const number = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 2 })

export function DerivedStats({ values }: { values: Derived }) {
  const stats = [
    ['Cuerpo a cuerpo', values.melee], ['A distancia', values.ranged], ['Magia', values.magic],
    ['Iniciativa', `${values.initiative >= 0 ? '+' : ''}${values.initiative}`],
    ['Esquiva', `${values.dodge} %`], ['Defensa', number.format(values.defense)],
    ['Reducción de daño', `${number.format(values.reduction)} %`],
  ]
  return (
    <section className="border-t border-night-700 pt-4" aria-label="Estadísticas derivadas">
      <h3 className="text-base">Combate</h3>
      <p className="mt-1 mb-3 text-xs text-slate-400">Daño base e iniciativa antes de tirar el dado.</p>
      <dl className="space-y-1.5 text-sm">
        {stats.map(([label, value]) => (
          <div className="flex justify-between gap-2" key={label}>
            <dt className="text-slate-300">{label}</dt>
            <dd className="font-mono text-brand-300">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

const labels = { active: 'Activa', passive: 'Pasiva', ultimate: 'Definitiva' }
const tones = { active: 'arcane', passive: 'moss', ultimate: 'gold' } as const

export function AbilityList({ abilities }: { abilities: Ability[] }) {
  return (
    <ol className="divide-y divide-night-700 text-sm">
      {abilities.map((skill) => {
        const locked = skill.unlocked === false
        const details = [skill.target, skill.duration, skill.uses && `${skill.uses} por sesión`].filter(Boolean)
        return (
          <li key={skill.id} className="py-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className={locked ? 'text-slate-400' : 'text-brand-300'}>{skill.race ? 'Racial' : `Nv. ${skill.level}`}</span>
              <strong className="break-words font-semibold">{skill.name}</strong>
              <Badge tone={tones[skill.kind]}>{labels[skill.kind]}</Badge>
              {locked && <Badge>Bloqueada</Badge>}
            </div>
            <p className="mt-1 text-slate-300">{skill.description}</p>
            {skill.stat && <p className="mt-1 font-medium text-arcane-400">
              {skill.bonus > 0 ? '+' : ''}{skill.bonus} {skill.stat_name}
              {skill.unlocked && ' · Aplicada'}
            </p>}
            {details.length > 0 && <p className="mt-1 text-xs text-slate-400">{details.join(' · ')}</p>}
          </li>
        )
      })}
    </ol>
  )
}

export function Paths({ branches, choose, busy }: {
  branches: Specialization[]
  choose?: (branch: Specialization) => void
  busy?: boolean
}) {
  if (!branches.length) return null
  return (
    <div className="mt-3 grid items-start gap-3 md:grid-cols-2">
      {branches.map((branch) => (
        <div className="rounded-xl border border-night-600 bg-night-950/60 p-4" key={branch.id}>
          <h3 className="text-lg text-brand-300">{branch.name}</h3>
          <p className="mt-1 text-sm text-slate-300">{branch.description}</p>
          <details className="mt-2">
            <summary className="cursor-pointer py-2 text-sm text-arcane-400">Ver habilidades de {branch.name}</summary>
            <AbilityList abilities={branch.abilities} />
          </details>
          {choose && (
            <button type="button" className="btn-primary mt-2 w-full" disabled={busy} onClick={() => choose(branch)}>
              Elegir {branch.name}
            </button>
          )}
        </div>
      ))}
    </div>
  )
}
