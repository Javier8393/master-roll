import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { parseError } from '../api/client'
import { campaigns, type CampaignInput } from '../api/services'
import type { CampaignDetail as Detail, CampaignEvent, Character, Participant } from '../api/types'
import { useAuth } from '../auth/AuthContext'
import { Badge, EmptyState, ErrorState, Field, Meter, Spinner } from '../components/ui'
import { DIFFICULTY, hpBarTone } from '../lib/display'
import { useAction } from '../lib/useAction'
import { useApi } from '../lib/useApi'

const EVENT_ICON: Record<CampaignEvent['kind'], string> = { joined: '➕', left: '➖', damage: '🗡️', heal: '✨', experience: '⭐', level_up: '🏆' }

type Run = (action: () => Promise<unknown>, ok: string) => void

export default function CampaignDetail() {
  const { id } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const campaign = useApi<Detail>(`/campaigns/${id}/`)
  const mine = useApi<Character[]>('/characters/')
  const { message, setMessage, run: runAction } = useAction()
  const [editing, setEditing] = useState(false)

  if (campaign.loading && !campaign.data) return <Spinner />
  if (campaign.error || !campaign.data) return <ErrorState message={campaign.error ?? 'No encontrada'} onRetry={campaign.retry} />
  const c = campaign.data
  const players = new Map(c.participants.map((p) => [p.owner_id, p.owner]))
  const members = new Map(players).set(c.master_id, c.master_name)
  function memberName(id: number) {
    const alias = members.get(id)
    const shared = [...members.values()].filter((name) => name === alias).length > 1
    return `${alias}${shared ? ` #${id}` : ''}${id === user?.id ? ' (tú)' : ''}`
  }
  const participantIds = new Set(c.participants.map((p) => p.id))
  const myInside = (mine.data ?? []).filter((ch) => participantIds.has(ch.id))
  const myOutside = (mine.data ?? []).filter((ch) => !participantIds.has(ch.id))

  const run: Run = async (action, ok) => {
    if (await runAction(action, ok)) {
      campaign.reload()
      mine.reload()
    }
  }

  async function close() {
    if (!window.confirm(`¿Cerrar «${c.name}»? Dejará de aparecer en la lista de campañas.`)) return
    if (await runAction(() => campaigns.close(c.id), null)) navigate('/campanas')
  }

  return (
    <>
      <header aria-label="Mesa de campaña" className="campaign-header sticky top-0 z-20 mb-5 rounded-2xl border border-brand-500/45 shadow-xl shadow-black/40">
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6">
          <p className="flex items-center gap-2 text-xs font-bold tracking-widest text-brand-300 uppercase">
            <svg aria-hidden="true" className="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
              <path d="M5 22V2m0 2h15l-4 5 4 5H5" />
            </svg>
            En campaña
          </p>
          <Link to="/campanas" className="inline-flex min-h-11 items-center gap-2 text-xs font-medium text-slate-300 hover:text-brand-300 sm:text-sm">
            <span aria-hidden="true">←</span> Todas las campañas
          </Link>
        </div>
        <h1 className="px-4 pb-3 text-xl [overflow-wrap:anywhere] sm:px-6 sm:pb-4 sm:text-3xl">{c.name}</h1>
        <dl className="flex flex-col gap-2 rounded-b-2xl border-t border-brand-400/20 bg-night-900 px-4 py-3 text-sm sm:flex-row sm:gap-5 sm:px-6">
          <div className="flex items-baseline gap-2 sm:max-w-2/5 sm:border-r sm:border-night-600 sm:pr-5">
            <dt className="font-semibold text-master">Máster</dt>
            <dd className="[overflow-wrap:anywhere]">{memberName(c.master_id)}</dd>
          </div>
          <div className="flex min-w-0 flex-1 items-baseline gap-2">
            <dt className="shrink-0 font-semibold text-player">Jugadores ({players.size})</dt>
            <dd className="min-w-0">
              {players.size ? (
                <ul className="flex flex-wrap gap-x-2 gap-y-1">
                  {[...players.keys()].map((id) => (
                    <li key={id} className="[overflow-wrap:anywhere] not-first:before:mr-2 not-first:before:text-slate-400 not-first:before:content-['·']">{memberName(id)}</li>
                  ))}
                </ul>
              ) : <span className="text-slate-400">Sin jugadores todavía</span>}
            </dd>
          </div>
        </dl>
      </header>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Badge tone={DIFFICULTY[c.difficulty].tone}>{DIFFICULTY[c.difficulty].label}</Badge>
        <Badge>{c.participants.length}/{c.max_characters} plazas</Badge>
        {c.can_manage && (
          <div className="flex flex-wrap gap-2 sm:ml-auto">
            <button type="button" className="btn-ghost" aria-expanded={editing} onClick={() => setEditing((v) => !v)}>{editing ? 'Cancelar edición' : 'Editar campaña'}</button>
            <button type="button" className="btn-ghost text-ember-500" onClick={close}>Cerrar campaña</button>
          </div>
        )}
      </div>
      {editing && (
        <CampaignSettings
          campaign={c}
          onSaved={(name) => {
            setEditing(false)
            setMessage({ text: `Campaña «${name}» actualizada.`, ok: true })
            campaign.reload()
          }}
        />
      )}
      {c.description && <p className="mb-6 max-w-3xl text-slate-300 [overflow-wrap:anywhere]">{c.description}</p>}
      <div aria-live="polite">
        {message && (
          <p className={`mb-6 rounded-xl border px-4 py-3 text-sm ${message.ok ? 'border-moss-500/40 text-moss-500' : 'border-ember-500/40 text-ember-500'}`}>{message.text}</p>
        )}
      </div>

      <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <section aria-labelledby="party">
          <h2 id="party" className="mb-4 text-2xl">Personajes de la campaña</h2>
          {c.participants.length === 0 && <EmptyState title="Todavía no hay personajes">Sé el primero en unirte.</EmptyState>}
          <ul className="grid gap-4 sm:grid-cols-2">
            {c.participants.map((p) => (
              <li key={p.id} className="card p-4 [overflow-wrap:anywhere]">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-100">{p.name}</p>
                    <p className="text-sm text-slate-400">{p.race_name} · {p.specialization_name ?? p.job_name}</p>
                    <p className="mt-1 text-sm"><span className="font-medium text-player">Jugador</span> · {memberName(p.owner_id)}</p>
                  </div>
                  <span className="shrink-0"><Badge tone="brand">Nv. {p.level}</Badge></span>
                </div>
                <div className="mt-3 space-y-2">
                  <Meter label="Vida" value={p.current_hp} max={p.max_hp} tone={hpBarTone(p.current_hp, p.max_hp)} compact />
                  {p.xp_to_next_level ? <Meter label="Experiencia" value={p.experience} max={p.xp_to_next_level} tone="bg-arcane-400" compact />
                    : <Badge tone="brand">Nivel máximo</Badge>}
                </div>
                {p.current_hp === 0 && <p className="mt-2 text-xs font-semibold text-ember-500">Inconsciente</p>}
                {c.can_manage && <MasterControls campaignId={c.id} participant={p} run={run} />}
              </li>
            ))}
          </ul>
        </section>

        <aside className="space-y-6 [overflow-wrap:anywhere]">
          <section className="card p-5" aria-labelledby="join">
            <h2 id="join" className="text-lg">Tus personajes aquí</h2>
            {mine.loading && <Spinner />}
            {myInside.map((ch) => (
              <div key={ch.id} className="mt-3 flex items-center justify-between gap-2">
                <Link to={`/personajes/${ch.id}`} className="text-brand-300 underline">{ch.name}</Link>
                <button type="button" className="btn-ghost" onClick={() => run(() => campaigns.leave(c.id, ch.id), `${ch.name} abandona la campaña.`)}>Abandonar</button>
              </div>
            ))}
            {myOutside.length > 0 && c.participants.length < c.max_characters && (
              // The key resets the selection when the list changes (e.g. after joining).
              <JoinForm key={myOutside.map((o) => o.id).join()} options={myOutside} onJoin={(chId, name) => run(() => campaigns.join(c.id, chId), `${name} se une a la campaña.`)} />
            )}
            {mine.data?.length === 0 && <p className="mt-2 text-sm text-slate-400"><Link className="text-brand-300 underline" to="/personajes/nuevo">Crea un personaje</Link> para unirte.</p>}
            {c.participants.length >= c.max_characters && myOutside.length > 0 && <p className="mt-2 text-sm text-slate-400">La campaña está completa.</p>}
          </section>

          <CampaignLog key={`${c.id}-${c.events_total}`} campaignId={c.id} first={c.events} total={c.events_total} />
        </aside>
      </div>
    </>
  )
}

function JoinForm({ options, onJoin }: { options: Character[]; onJoin: (id: number, name: string) => void }) {
  const [selected, setSelected] = useState(options[0]?.id)
  return (
    <form
      className="mt-4 flex gap-2"
      onSubmit={(e) => {
        e.preventDefault()
        const ch = options.find((o) => o.id === selected)
        if (ch) onJoin(ch.id, ch.name)
      }}
    >
      <label htmlFor="join-select" className="sr-only">Personaje</label>
      <select id="join-select" className="input min-w-0" value={selected} onChange={(e) => setSelected(Number(e.target.value))}>
        {options.map((o) => <option key={o.id} value={o.id}>{o.name} (Nv. {o.level})</option>)}
      </select>
      <button className="btn-primary shrink-0">Unirse</button>
    </form>
  )
}

function CampaignSettings({ campaign, onSaved }: { campaign: Detail; onSaved: (name: string) => void }) {
  const [form, setForm] = useState<CampaignInput>({
    name: campaign.name,
    description: campaign.description,
    difficulty: campaign.difficulty,
    max_characters: campaign.max_characters,
  })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setErrors({})
    try {
      const saved = await campaigns.update(campaign.id, form)
      onSaved(saved.name)
    } catch (err) {
      const { message, fields } = parseError(err)
      setErrors({ ...fields, form: message })
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="card mb-8 grid gap-4 p-5 sm:grid-cols-2" noValidate aria-label="Editar campaña">
      <div className="sm:col-span-2">
        <Field id="e-name" label="Nombre" error={errors.name}>
          <input id="e-name" className="input" maxLength={80} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </Field>
      </div>
      <div className="sm:col-span-2">
        <Field id="e-desc" label="Descripción" error={errors.description}>
          <textarea id="e-desc" className="input min-h-24 py-2" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </Field>
      </div>
      <Field id="e-diff" label="Dificultad">
        <select id="e-diff" className="input" value={form.difficulty} onChange={(e) => setForm({ ...form, difficulty: e.target.value as CampaignInput['difficulty'] })}>
          {Object.entries(DIFFICULTY).map(([value, d]) => <option key={value} value={value}>{d.label}</option>)}
        </select>
      </Field>
      <Field id="e-max" label="Plazas" error={errors.max_characters}>
        <input id="e-max" type="number" min={Math.max(1, campaign.participants.length)} max={12} className="input" value={form.max_characters} onChange={(e) => setForm({ ...form, max_characters: Number(e.target.value) })} />
      </Field>
      {errors.form && <p role="alert" className="text-sm text-ember-500 sm:col-span-2">{errors.form}</p>}
      <div className="sm:col-span-2">
        <button className="btn-primary" disabled={busy}>{busy ? 'Guardando…' : 'Guardar cambios'}</button>
      </div>
    </form>
  )
}

function CampaignLog({ campaignId, first, total }: { campaignId: number; first: CampaignEvent[]; total: number }) {
  const [older, setOlder] = useState<CampaignEvent[]>([])
  const [page, setPage] = useState(1)
  const [error, setError] = useState<string | null>(null)
  const events = [...first, ...older]

  async function loadMore() {
    setError(null)
    try {
      const next = await campaigns.events(campaignId, page + 1)
      setOlder((prev) => [...prev, ...next.results])
      setPage((p) => p + 1)
    } catch (err) {
      setError(parseError(err).message)
    }
  }

  return (
    <section className="card p-5" aria-labelledby="log">
      <h2 id="log" className="text-lg">Diario de campaña</h2>
      {events.length === 0 ? (
        <p className="mt-2 text-sm text-slate-400">Sin actividad todavía.</p>
      ) : (
        <ol className="mt-3 space-y-2.5 text-sm">
          {events.map((e) => (
            <li key={e.id} className="flex gap-2">
              <span aria-hidden="true">{EVENT_ICON[e.kind]}</span>
              <span>
                <span className="text-slate-200">{e.message}</span>
                <time className="block text-xs text-slate-400" dateTime={e.created_at}>
                  {new Date(e.created_at).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' })}
                </time>
              </span>
            </li>
          ))}
        </ol>
      )}
      {error && <p role="alert" className="mt-3 text-sm text-ember-500">{error}</p>}
      {events.length < total && (
        <button type="button" className="btn-ghost mt-4 w-full" onClick={loadMore}>
          Ver entradas anteriores ({total - events.length})
        </button>
      )}
    </section>
  )
}

function MasterControls({ campaignId, participant, run }: { campaignId: number; participant: Participant; run: Run }) {
  const [amount, setAmount] = useState('10')
  const n = Number(amount)
  const valid = Number.isInteger(n) && n > 0
  const inputId = `amount-${participant.id}`
  const remove = () => {
    if (window.confirm(`¿Retirar a ${participant.name} de la campaña?`)) {
      run(() => campaigns.removeParticipant(campaignId, participant.id), `${participant.name} ya no está en la campaña.`)
    }
  }
  return (
    <div className="mt-4 border-t border-night-700 pt-3">
      <label htmlFor={inputId} className="text-xs text-slate-400">Cantidad para {participant.name}</label>
      <div className="mt-1 flex flex-wrap gap-2">
        <input id={inputId} className="input w-20" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ''))} />
        <button type="button" className="btn-ghost text-ember-500" disabled={!valid} onClick={() => run(() => campaigns.changeHp(campaignId, participant.id, 'damage', n), `Daño aplicado a ${participant.name}.`)}>Daño</button>
        <button type="button" className="btn-ghost text-moss-500" disabled={!valid} onClick={() => run(() => campaigns.changeHp(campaignId, participant.id, 'heal', n), `${participant.name} recupera vida.`)}>Curar</button>
        <button type="button" className="btn-ghost text-arcane-400" disabled={!valid || !participant.xp_to_next_level} onClick={() => run(() => campaigns.grantExperience(campaignId, participant.id, n), `Experiencia actualizada para ${participant.name}.`)}>XP</button>
        <button type="button" className="btn-ghost text-slate-400" onClick={remove} aria-label={`Retirar a ${participant.name} de la campaña`}>Retirar</button>
      </div>
    </div>
  )
}
