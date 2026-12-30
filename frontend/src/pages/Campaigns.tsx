import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { parseError } from '../api/client'
import { campaigns, type CampaignInput } from '../api/services'
import type { Campaign, Difficulty } from '../api/types'
import { useAuth } from '../auth/AuthContext'
import { Badge, EmptyState, ErrorState, Field, PageHeader, Spinner } from '../components/ui'
import { DIFFICULTY } from '../lib/display'
import { useApi } from '../lib/useApi'

export default function Campaigns() {
  const { user } = useAuth()
  const { data, error, loading, retry } = useApi<Campaign[]>('/campaigns/')
  const [creating, setCreating] = useState(false)
  const [filter, setFilter] = useState<Difficulty | 'all'>('all')
  const visible = (data ?? []).filter((c) => filter === 'all' || c.difficulty === filter)

  return (
    <>
      <PageHeader eyebrow="Mesas abiertas" title="Campañas">
        {user?.has_master_access && (
          <button type="button" className="btn-primary" aria-expanded={creating} onClick={() => setCreating((v) => !v)}>
            {creating ? 'Cancelar' : '+ Nueva campaña'}
          </button>
        )}
      </PageHeader>
      {creating && <NewCampaign />}
      <div className="mb-6 flex flex-wrap gap-2" role="group" aria-label="Filtrar por dificultad">
        {(['all', 'easy', 'normal', 'hard', 'deadly'] as const).map((d) => (
          <button key={d} type="button" aria-pressed={filter === d} className={`btn-ghost ${filter === d ? 'border-brand-400 text-brand-300' : ''}`} onClick={() => setFilter(d)}>
            {d === 'all' ? 'Todas' : DIFFICULTY[d].label}
          </button>
        ))}
      </div>
      {loading && <Spinner />}
      {error && <ErrorState message={error} onRetry={retry} />}
      {data && visible.length === 0 && <EmptyState title="No hay campañas con este filtro" />}
      <ul className="grid gap-4 md:grid-cols-2">
        {visible.map((c) => (
          <li key={c.id}>
            <Link to={`/campanas/${c.id}`} className="card flex h-full flex-col p-5 transition hover:-translate-y-0.5 hover:border-brand-500/50">
              <div className="flex items-start justify-between gap-3">
                <h2 className="text-xl">{c.name}</h2>
                <Badge tone={DIFFICULTY[c.difficulty].tone}>{DIFFICULTY[c.difficulty].label}</Badge>
              </div>
              <p className="mt-2 line-clamp-3 flex-1 text-sm text-slate-400">{c.description || 'Sin descripción.'}</p>
              <p className="mt-4 break-words text-sm text-slate-300">
                {c.is_master ? <span className="text-brand-300">Eres el máster</span> : <>Máster: {c.master_name}</>} · {c.participants_count}/{c.max_characters} personajes
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </>
  )
}

function NewCampaign() {
  const navigate = useNavigate()
  const [form, setForm] = useState<CampaignInput>({ name: '', description: '', difficulty: 'normal', max_characters: 5 })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setErrors({})
    try {
      const created = await campaigns.create(form)
      navigate(`/campanas/${created.id}`)
    } catch (err) {
      const { message, fields } = parseError(err)
      setErrors({ ...fields, form: message })
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="card mb-8 grid gap-4 p-5 sm:grid-cols-2" noValidate>
      <h2 className="text-xl sm:col-span-2">Nueva campaña</h2>
      <div className="sm:col-span-2">
        <Field id="c-name" label="Nombre" error={errors.name}>
          <input id="c-name" className="input" maxLength={80} required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </Field>
      </div>
      <div className="sm:col-span-2">
        <Field id="c-desc" label="Descripción" error={errors.description}>
          <textarea id="c-desc" className="input min-h-24 py-2" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </Field>
      </div>
      <Field id="c-diff" label="Dificultad">
        <select id="c-diff" className="input" value={form.difficulty} onChange={(e) => setForm({ ...form, difficulty: e.target.value as Difficulty })}>
          {Object.entries(DIFFICULTY).map(([value, d]) => <option key={value} value={value}>{d.label}</option>)}
        </select>
      </Field>
      <Field id="c-max" label="Plazas" error={errors.max_characters}>
        <input id="c-max" type="number" min={1} max={12} className="input" value={form.max_characters} onChange={(e) => setForm({ ...form, max_characters: Number(e.target.value) })} />
      </Field>
      {errors.form && <p role="alert" className="text-sm text-ember-500 sm:col-span-2">{errors.form}</p>}
      <div className="sm:col-span-2">
        <button className="btn-primary" disabled={busy}>{busy ? 'Creando…' : 'Crear campaña'}</button>
      </div>
    </form>
  )
}
