import { useMemo, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { api, parseError } from '../api/client'
import type { Character, Gender, Job, Race, Stat } from '../api/types'
import StatAllocator from '../components/StatAllocator'
import { ErrorState, Field, PageHeader, Spinner } from '../components/ui'
import { maxHp, pointsLeft, previewStats, STARTING_POINTS } from '../lib/rules'
import { useApi } from '../lib/useApi'

const STEPS = ['Identidad', 'Raza', 'Oficio', 'Puntos'] as const

export default function CharacterNew() {
  const navigate = useNavigate()
  const stats = useApi<Stat[]>('/stats/')
  const races = useApi<Race[]>('/races/')
  const jobs = useApi<Job[]>('/jobs/')
  const [step, setStep] = useState(0)
  const [identity, setIdentity] = useState({ name: '', gender: 'female' as Gender, age: '' })
  const [raceId, setRaceId] = useState<number | null>(null)
  const [jobId, setJobId] = useState<number | null>(null)
  const [allocated, setAllocated] = useState<Record<number, number>>({})
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const race = races.data?.find((r) => r.id === raceId)
  const job = jobs.data?.find((j) => j.id === jobId)
  const lines = useMemo(() => previewStats(stats.data ?? [], race, job, allocated), [stats.data, race, job, allocated])
  const hp = maxHp(lines.map((l) => ({ code: l.stat.code, total: l.total })))
  const left = pointsLeft(allocated)

  if (stats.loading || races.loading || jobs.loading) return <Spinner />
  const loadError = stats.error ?? races.error ?? jobs.error
  if (loadError) return <ErrorState message={loadError} onRetry={() => { stats.reload(); races.reload(); jobs.reload() }} />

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
      const { data } = await api.post<Character>('/characters/', {
        name: identity.name.trim(),
        gender: identity.gender,
        age: Number(identity.age),
        race: raceId,
        job: jobId,
        allocations: Object.entries(allocated).filter(([, v]) => v > 0).map(([stat, value]) => ({ stat: Number(stat), value })),
      })
      navigate(`/personajes/${data.id}`, { state: { created: true } })
    } catch (err) {
      const { message, fields } = parseError(err)
      setSubmitError(message)
      setErrors(fields)
      if (fields.name || fields.age) setStep(0)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <PageHeader eyebrow="Nuevo personaje" title={identity.name.trim() || 'Crear personaje'} back={{ to: '/personajes', label: 'Personajes' }} />
      <ol className="mb-8 grid grid-cols-4 gap-2" aria-label="Pasos">
        {STEPS.map((label, i) => (
          <li key={label} aria-current={i === step ? 'step' : undefined} className={`border-t-2 pt-2 text-xs sm:text-sm ${i <= step ? 'border-gold-400 text-gold-300' : 'border-night-700 text-slate-500'}`}>
            <span className="font-mono">{i + 1}.</span> {label}
          </li>
        ))}
      </ol>

      <form onSubmit={submit} className="grid gap-6 lg:grid-cols-[1fr_20rem]" noValidate>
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
          {step === 1 && <Picker legend="Elige una raza" items={races.data ?? []} selected={raceId} onSelect={setRaceId} skill="racial_skill" error={errors.race} />}
          {step === 2 && <Picker legend="Elige un oficio" items={jobs.data ?? []} selected={jobId} onSelect={setJobId} skill="job_skill" error={errors.job} />}
          {step === 3 && (
            <fieldset>
              <legend className="text-xl font-display">Reparte {STARTING_POINTS} puntos</legend>
              <p className="mt-1 mb-4 text-sm text-slate-400">
                Te quedan <strong className="text-gold-300" aria-live="polite">{left}</strong>. Los puntos son permanentes; al subir de nivel ganarás 5 más.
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
        </aside>
      </form>
    </>
  )
}

function Picker<T extends Race | Job>({ legend, items, selected, onSelect, skill, error }: {
  legend: string
  items: T[]
  selected: number | null
  onSelect: (id: number) => void
  skill: 'racial_skill' | 'job_skill'
  error?: string
}) {
  return (
    <fieldset>
      <legend className="mb-4 text-xl font-display">{legend}</legend>
      {error && <p role="alert" className="mb-3 text-sm text-ember-500">{error}</p>}
      <div className="grid gap-3 sm:grid-cols-2">
        {items.map((item) => {
          const checked = item.id === selected
          const ability = (item as unknown as Record<string, string>)[skill]
          return (
            <label key={item.id} className={`cursor-pointer rounded-xl border p-4 transition has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-gold-400 ${checked ? 'border-gold-400 bg-gold-400/10' : 'border-night-600 hover:border-night-600 hover:bg-night-800'}`}>
              <input type="radio" name={legend} className="sr-only" checked={checked} onChange={() => onSelect(item.id)} />
              <span className="flex items-center justify-between font-semibold text-slate-100">
                {item.name}
                {checked && <span className="text-gold-300" aria-hidden="true">✓</span>}
              </span>
              <span className="mt-1 block text-sm text-slate-400">{item.description}</span>
              {ability && <span className="mt-2 block text-xs text-arcane-400">Habilidad: {ability}</span>}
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
