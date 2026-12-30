import { useMemo, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { parseError } from '../api/client'
import { characters } from '../api/services'
import type { Character, Gender, Specialization } from '../api/types'
import { useAuth } from '../auth/AuthContext'
import { AbilityList, DerivedStats, Paths } from '../components/Progression'
import StatAllocator from '../components/StatAllocator'
import { Badge, ErrorState, Field, Meter, PageHeader, Spinner } from '../components/ui'
import { maxHp, previewDerived } from '../lib/rules'
import { hpBarTone } from '../lib/display'
import { useAction } from '../lib/useAction'
import { useApi } from '../lib/useApi'

export default function CharacterDetail() {
  const { id } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const { data: character, error, loading, retry, setData } = useApi<Character>(`/characters/${id}/`)
  const [extra, setExtra] = useState<Record<number, number>>({})
  const [editing, setEditing] = useState(false)
  const { message, setMessage, busy, run } = useAction(
    (location.state as { created?: boolean } | null)?.created ? { text: 'Personaje creado.', ok: true } : null,
  )

  const spending = Object.values(extra).reduce((a, b) => a + b, 0)
  const lines = useMemo(
    () =>
      (character?.stats ?? []).map((s) => ({
        stat: { id: s.stat, name: s.name, code: s.code, description: '', is_active: true, order: 0 },
        race: s.race,
        job: s.job,
        passive: s.passive,
        allocated: s.allocated + (extra[s.stat] ?? 0),
        total: s.total + (extra[s.stat] ?? 0),
      })),
    [character, extra],
  )

  if (loading) return <Spinner />
  if (error || !character) return <ErrorState message={error ?? 'No encontrado'} onRetry={retry} />

  const isOwner = character.owner_id === user?.id
  const left = character.stat_points_available - spending
  const previewMax = maxHp(lines.map((l) => ({ code: l.stat.code, total: l.total })))

  const current = character

  function choose(branch: Specialization) {
    if (!window.confirm(`¿Elegir ${branch.name} para ${current.name}? La elección es permanente.`)) return
    run(async () => {
      setData(await characters.specialize(current.id, branch.id))
    }, `Especialización elegida · ${branch.name}`)
  }

  function spend() {
    run(async () => {
      setData(await characters.spendPoints(current.id, extra))
      setExtra({})
    }, 'Puntos asignados.')
  }

  async function retire() {
    if (!window.confirm(`¿Retirar a ${current.name}? Saldrá de todas sus campañas.`)) return
    if (await run(() => characters.retire(current.id), null)) navigate('/personajes')
  }

  return (
    <>
      <PageHeader eyebrow={[character.race_name, character.job_name, character.specialization_name].filter(Boolean).join(' · ')} title={character.name} back={{ to: '/personajes', label: 'Personajes' }}>
        {isOwner && (
          <>
            <button type="button" className="btn-ghost" aria-expanded={editing} onClick={() => setEditing((v) => !v)}>{editing ? 'Cancelar edición' : 'Editar datos'}</button>
            <button type="button" className="btn-ghost" onClick={retire}>Retirar personaje</button>
          </>
        )}
      </PageHeader>
      {editing && (
        <IdentityForm
          character={character}
          onSaved={(saved) => {
            setData(saved)
            setEditing(false)
            setMessage({ text: 'Datos guardados.', ok: true })
          }}
        />
      )}
      {message && (
        <p role="status" className={`mb-6 rounded-xl border px-4 py-3 text-sm ${message.ok ? 'border-moss-500/40 text-moss-500' : 'border-ember-500/40 text-ember-500'}`}>
          {message.text}
        </p>
      )}

      {character.specializations.length > 0 && character.level >= 5 && isOwner && (
        <section className="card mb-6 border-brand-500/50 p-5">
          <p className="eyebrow">{character.job_name} · Nivel 5</p>
          <h2 className="mt-1 text-xl">Elige tu especialización</h2>
          <p className="mt-2 text-sm text-slate-300">La elección es permanente. Puedes decidir más adelante y aprenderás todas las habilidades que correspondan a tu nivel.</p>
          <Paths branches={character.specializations} choose={choose} busy={busy} />
        </section>
      )}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[20rem_minmax(0,1fr)]">
        <section className="card space-y-5 p-5" aria-label="Resumen">
          <div className="flex items-center justify-between">
            <span className="font-display text-5xl text-brand-300">{character.level}</span>
            <Badge tone="brand">Nivel</Badge>
          </div>
          <Meter label="Vida" value={character.current_hp} max={character.max_hp} tone={hpBarTone(character.current_hp, character.max_hp)} />
          {character.xp_to_next_level ? <Meter label="Experiencia para el siguiente nivel" value={character.experience} max={character.xp_to_next_level} tone="bg-arcane-400" />
            : <Badge tone="brand">Nivel máximo</Badge>}
          <DerivedStats values={spending ? previewDerived(lines) : character.derived} />
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <div><dt className="text-slate-400">Género</dt><dd>{character.gender === 'female' ? 'Femenino' : 'Masculino'}</dd></div>
            <div><dt className="text-slate-400">Edad</dt><dd>{character.age} años</dd></div>
            <div><dt className="text-slate-400">Jugador</dt><dd className="break-words">{character.owner}</dd></div>
            <div><dt className="text-slate-400">Creado</dt><dd>{new Date(character.created_at).toLocaleDateString('es-ES')}</dd></div>
          </dl>
          <div>
            <h2 className="mb-2 text-base">Campañas</h2>
            {character.campaigns.length === 0 ? (
              <p className="text-sm text-slate-400">No participa en ninguna. <Link className="text-brand-300 underline" to="/campanas">Buscar campaña</Link></p>
            ) : (
              <ul className="space-y-1">
                {character.campaigns.map((c) => (
                  <li key={c.id}><Link className="inline-flex min-h-11 items-center text-brand-300 underline" to={`/campanas/${c.id}`}>{c.name}</Link></li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <section className="card p-5" aria-labelledby="stats-title">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 id="stats-title" className="text-xl">Estadísticas</h2>
            {isOwner && character.stat_points_available > 0 && <Badge tone="moss">{left} puntos por gastar</Badge>}
          </div>
          {isOwner && character.stat_points_available > 0 ? (
            <>
              <StatAllocator lines={lines} extra={extra} left={left} onChange={(sid, v) => setExtra({ ...extra, [sid]: v })} />
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-slate-400">Vida máxima con estos puntos: <strong className="text-moss-500">{previewMax} PV</strong></p>
                <button type="button" className="btn-primary" disabled={spending === 0 || busy} onClick={spend}>
                  {busy ? 'Guardando…' : spending === 1 ? 'Asignar 1 punto' : `Asignar ${spending || ''} puntos`}
                </button>
              </div>
            </>
          ) : (
            <ul className="space-y-3">
              {character.stats.map((s) => (
                <li key={s.code}>
                  <div className="flex justify-between text-sm">
                    <span>{s.name}</span>
                    <span className="font-mono text-xs text-slate-400">
                      raza {s.race >= 0 ? '+' : ''}{s.race} · oficio {s.job >= 0 ? '+' : ''}{s.job} · puntos +{s.allocated}
                      {s.passive !== 0 && ` · pasivas ${s.passive > 0 ? '+' : ''}${s.passive}`} = <strong className="text-base text-brand-300">{s.total}</strong>
                    </span>
                  </div>
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-night-700" aria-hidden="true">
                    <div className="h-full rounded-full bg-gradient-to-r from-brand-500 to-brand-300" style={{ width: `${Math.min(100, Math.max(0, s.total) * 6)}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
      <section className="card mt-6 p-5">
        <h2 className="text-xl">Habilidades y progresión</h2>
        <p className="mt-2 text-sm text-slate-400">Las bonificaciones de atributo se aplican en la ficha. El máster resuelve los demás efectos en mesa.</p>
        <AbilityList abilities={character.abilities} />
        {character.specializations.length > 0 && (character.level < 5 || !isOwner) && (
          <>
            <h3 className="mt-4 text-lg">Especializaciones desde el nivel 5</h3>
            <Paths branches={character.specializations} />
          </>
        )}
      </section>
    </>
  )
}

function IdentityForm({ character, onSaved }: { character: Character; onSaved: (c: Character) => void }) {
  const [form, setForm] = useState({ name: character.name, gender: character.gender, age: String(character.age) })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setErrors({})
    try {
      onSaved(await characters.update(character.id, { name: form.name.trim(), gender: form.gender, age: Number(form.age) }))
    } catch (err) {
      const { message, fields } = parseError(err)
      setErrors({ ...fields, form: message })
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="card mb-6 grid gap-4 p-5 sm:grid-cols-3" noValidate aria-label="Editar datos del personaje">
      <Field id="edit-name" label="Nombre" error={errors.name}>
        <input id="edit-name" className="input" maxLength={60} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
      </Field>
      <Field id="edit-gender" label="Género" error={errors.gender}>
        <select id="edit-gender" className="input" value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value as Gender })}>
          <option value="female">Femenino</option>
          <option value="male">Masculino</option>
        </select>
      </Field>
      <Field id="edit-age" label="Edad" error={errors.age}>
        <input id="edit-age" className="input" inputMode="numeric" value={form.age} onChange={(e) => setForm({ ...form, age: e.target.value.replace(/\D/g, '') })} />
      </Field>
      {errors.form && <p role="alert" className="text-sm text-ember-500 sm:col-span-3">{errors.form}</p>}
      <div className="sm:col-span-3">
        <button className="btn-primary" disabled={busy}>{busy ? 'Guardando…' : 'Guardar'}</button>
      </div>
    </form>
  )
}
