import { useMemo, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { parseError } from '../api/client'
import { characters } from '../api/services'
import type { Gender, Job, Race, Stat } from '../api/types'
import { DerivedStats } from '../components/Progression'
import StatAllocator from '../components/StatAllocator'
import { ErrorState, Field, PageHeader, Spinner } from '../components/ui'
import { maxHp, pointsLeft, previewDerived, previewStats, STARTING_POINTS } from '../lib/rules'
import { useApi } from '../lib/useApi'

const STEPS = ['Identidad', 'Raza', 'Oficio', 'Puntos'] as const

/** Step that shows each field, to send the user back to the right place on errors. */
const FIELD_STEP: Record<string, number> = { name: 0, gender: 0, age: 0, race: 1, job: 2, allocations: 3 }

export default function CharacterNew() {
  const navigate = useNavigate()
  // Only active content: admins would otherwise get inactive and non-playable entries too.
  const stats = useApi<Stat[]>('/stats/?active=1')
  const races = useApi<Race[]>('/races/?active=1')
  const jobs = useApi<Job[]>('/jobs/?active=1')
  const playableRaces = useMemo(() => (races.data ?? []).filter((r) => r.playable), [races.data])
  const [step, setStep] = useState(0)
  const [identity, setIdentity] = useState({ name: '', gender: 'female' as Gender, age: '' })
  const [raceId, setRaceId] = useState<number | null>(null)
  const [jobId, setJobId] = useState<number | null>(null)
  const [allocated, setAllocated] = useState<Record<number, number>>({})
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const race = playableRaces.find((r) => r.id === raceId)
  const job = jobs.data?.find((j) => j.id === jobId)
  const lines = useMemo(() => previewStats(stats.data ?? [], race, job, allocated), [stats.data, race, job, allocated])
  const hp = maxHp(lines.map((l) => ({ code: l.stat.code, total: l.total })))
  const left = pointsLeft(allocated)

  if (stats.loading || races.loading || jobs.loading) return <Spinner />
  const loadError = stats.error ?? races.error ?? jobs.error
  if (loadError) return <ErrorState message={loadError} onRetry={stats.retry ?? races.retry ?? jobs.retry ? () => { stats.reload(); races.reload(); jobs.reload() } : undefined} />

  function validateIdentity() {
    const e: Record<string, string> = {}
    if (identity.name.trim().length < 2) e.name = 'Escribe un nombre de al menos 2 caracteres.'
    const age = Number(identity.age)
    if (!Number.isInteger(age) || age < 1 || age > 1000) e.age = 'La edad debe ser un número entre 1 y 1000.'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  function next() {
    if (step === 0 && !validateIdentity()) return
    if (step === 1 && !race) return setErrors({ race: 'Elige una raza.' })
    if (step === 2 && !job) return setErrors({ job: 'Elige un oficio.' })
    setErrors({})
    setStep((s) => s + 1)
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (step < STEPS.length - 1) return next()
    setBusy(true)
    setSubmitError(null)
    try {
      if (raceId === null || jobId === null) return
      const created = await characters.create({
        name: identity.name.trim(),
        gender: identity.gender,
        age: Number(identity.age),
        race: raceId,
        job: jobId,
        allocated,
      })
      navigate(`/personajes/${created.id}`, { state: { created: true } })
    } catch (err) {
      const { message, fields } = parseError(err)
      // Show the first field error on its own step, next to the field.
      const firstStep = Math.min(...Object.keys(fields).map((f) => FIELD_STEP[f] ?? STEPS.length - 1))
      const fieldMessages = Object.values(fields)
      setSubmitError(fieldMessages.length ? fieldMessages.join(' ') : message)
      setErrors(fields)
      if (Number.isFinite(firstStep)) setStep(firstStep)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <PageHeader eyebrow="Nuevo personaje" title={identity.name.trim() || 'Crear personaje'} back={{ to: '/personajes', label: 'Personajes' }} />
      <ol className="mb-8 grid grid-cols-4 gap-2" aria-label="Pasos">
        {STEPS.map((label, i) => (
          <li key={label} aria-current={i === step ? 'step' : undefined} className={`border-t-2 pt-2 text-xs sm:text-sm ${i <= step ? 'border-brand-400 text-brand-300' : 'border-night-700 text-slate-500'}`}>
            <span className="font-mono">{i + 1}.</span> {label}
          </li>
        ))}
      </ol>

      <form onSubmit={submit} className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]" noValidate>
        <div className="card p-5 sm:p-6">
          {step === 0 && (
            <fieldset className="grid gap-4 sm:grid-cols-2">
              <legend className="mb-4 text-xl font-display">¿Quién es?</legend>
              <div className="sm:col-span-2">
                <Field id="name" label="Nombre" error={errors.name}>
                  <input id="name" className="input" maxLength={60} autoFocus aria-invalid={Boolean(errors.name)} value={identity.name} onChange={(e) => setIdentity({ ...identity, name: e.target.value })} />
                </Field>
              </div>
              <Field id="gender" label="Género">
                <select id="gender" className="input" value={identity.gender} onChange={(e) => setIdentity({ ...identity, gender: e.target.value as Gender })}>
                  <option value="female">Femenino</option>
                  <option value="male">Masculino</option>
                </select>
              </Field>
              <Field id="age" label="Edad" error={errors.age}>
                <input id="age" className="input" inputMode="numeric" aria-invalid={Boolean(errors.age)} value={identity.age} onChange={(e) => setIdentity({ ...identity, age: e.target.value.replace(/\D/g, '') })} />
              </Field>
            </fieldset>
          )}
          {step === 1 && <Picker legend="Elige una raza" items={playableRaces} selected={raceId} onSelect={setRaceId} ability={(r) => r.abilities[0]?.name ?? r.racial_skill} error={errors.race} />}
          {step === 2 && <Picker legend="Elige un oficio" items={jobs.data ?? []} selected={jobId} onSelect={setJobId} ability={(j) => j.abilities.find((a) => a.level === 1)?.name ?? j.job_skill} error={errors.job} />}
          {step === 3 && (
            <fieldset>
              <legend className="text-xl font-display">Reparte {STARTING_POINTS} puntos</legend>
              <p className="mt-1 mb-4 text-sm text-slate-400">
                Te quedan <strong className="text-brand-300" aria-live="polite">{left}</strong>. Los puntos son permanentes; al subir de nivel ganarás 5 más.
              </p>
              <StatAllocator lines={lines} extra={allocated} left={left} onChange={(id, v) => setAllocated({ ...allocated, [id]: v })} />
            </fieldset>
          )}

          {submitError && <p role="alert" className="mt-4 text-sm text-ember-500">{submitError}</p>}
          <div className="mt-6 flex justify-between gap-3">
            <button type="button" className="btn-ghost" disabled={step === 0} onClick={() => setStep((s) => s - 1)}>
              Atrás
            </button>
            <button type="submit" className="btn-primary" disabled={busy}>
              {step < STEPS.length - 1 ? 'Siguiente' : busy ? 'Creando…' : left > 0 ? `Crear (quedan ${left} puntos)` : 'Crear personaje'}
            </button>
          </div>
        </div>

        <aside className="card h-fit p-5 lg:sticky lg:top-24" aria-label="Vista previa">
          <p className="eyebrow">Vista previa</p>
          <p className="mt-2 font-display text-xl">{identity.name.trim() || 'Sin nombre'}</p>
          <p className="text-sm text-slate-400">{[race?.name, job?.name].filter(Boolean).join(' · ') || 'Raza y oficio sin elegir'}</p>
          <p className="mt-4 text-sm text-slate-400">Vida máxima</p>
          <p className="font-display text-3xl text-moss-500">{hp} PV</p>
          <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
            {lines.map((l) => (
              <li key={l.stat.id} className="flex justify-between">
                <span className="text-slate-400">{l.stat.name}</span>
                <span className="font-mono text-slate-100">{l.total}</span>
              </li>
            ))}
          </ul>
          {step === 3 && <div className="mt-4"><DerivedStats values={previewDerived(lines)} /></div>}
        </aside>
      </form>
    </>
  )
}

function Picker<T extends Race | Job>({ legend, items, selected, onSelect, ability: getAbility, error }: {
  legend: string
  items: T[]
  selected: number | null
  onSelect: (id: number) => void
  ability: (item: T) => string
  error?: string
}) {
  return (
    <fieldset>
      <legend className="mb-4 text-xl font-display">{legend}</legend>
      {error && <p role="alert" className="mb-3 text-sm text-ember-500">{error}</p>}
      <div className="grid gap-3 sm:grid-cols-2">
        {items.map((item) => {
          const checked = item.id === selected
          const ability = getAbility(item)
          return (
            <label key={item.id} className={`cursor-pointer rounded-xl border p-4 transition has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand-400 ${checked ? 'border-brand-400 bg-brand-400/10' : 'border-night-600 hover:border-night-600 hover:bg-night-800'}`}>
              <input type="radio" name={legend} className="sr-only" checked={checked} onChange={() => onSelect(item.id)} />
              <span className="flex items-center justify-between font-semibold text-slate-100">
                {item.name}
                {checked && <span className="text-brand-300" aria-hidden="true">✓</span>}
              </span>
              <span className="mt-1 block text-sm text-slate-400">{item.description}</span>
              {ability && <span className="mt-2 block text-xs text-arcane-400">Habilidad: {ability}</span>}
              {'specializations' in item && item.specializations.length > 0 && (
                <span className="mt-2 block text-xs text-brand-300">Nv. 5 · {item.specializations.map((b) => b.name).join(' / ')}</span>
              )}
              <span className="mt-3 flex flex-wrap gap-1.5">
                {item.modifiers.map((m) => (
                  <span key={m.stat} className={`rounded-md bg-night-950/60 px-2 py-0.5 font-mono text-xs ${m.value < 0 ? 'text-ember-500' : 'text-moss-500'}`}>
                    {m.stat_name} {m.value > 0 ? '+' : ''}{m.value}
                  </span>
                ))}
              </span>
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}
