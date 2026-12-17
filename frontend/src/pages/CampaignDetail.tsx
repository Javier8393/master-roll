import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api, parseError } from '../api/client'
import type { CampaignDetail as Detail, Character, Participant } from '../api/types'
import { Badge, EmptyState, ErrorState, Meter, PageHeader, Spinner } from '../components/ui'
import { DIFFICULTY, hpBarTone } from '../lib/display'
import { useApi } from '../lib/useApi'

const EVENT_ICON: Record<string, string> = { joined: '➕', left: '➖', damage: '🗡️', heal: '✨', experience: '⭐', level_up: '🏆' }

export default function CampaignDetail() {
  const { id } = useParams()
  const campaign = useApi<Detail>(`/campaigns/${id}/`)
  const mine = useApi<Character[]>('/characters/')
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null)

  if (campaign.loading && !campaign.data) return <Spinner />
  if (campaign.error || !campaign.data) return <ErrorState message={campaign.error ?? 'No encontrada'} onRetry={campaign.reload} />
  const c = campaign.data
  const participantIds = new Set(c.participants.map((p) => p.id))
  const myInside = (mine.data ?? []).filter((ch) => participantIds.has(ch.id))
  const myOutside = (mine.data ?? []).filter((ch) => !participantIds.has(ch.id))

  async function run(action: () => Promise<unknown>, ok: string) {
    setMessage(null)
    try {
      await action()
      setMessage({ text: ok, ok: true })
      campaign.reload()
      mine.reload()
    } catch (err) {
      setMessage({ text: parseError(err).message, ok: false })
    }
  }

  return (
    <>
      <PageHeader eyebrow={c.is_master ? 'Tu campaña · panel del máster' : `Máster: ${c.master_name}`} title={c.name} back={{ to: '/campanas', label: 'Campañas' }}>
        <Badge tone={DIFFICULTY[c.difficulty].tone}>{DIFFICULTY[c.difficulty].label}</Badge>
        <Badge>{c.participants.length}/{c.max_characters} plazas</Badge>
      </PageHeader>
      {c.description && <p className="-mt-4 mb-8 max-w-3xl text-slate-300">{c.description}</p>}
      <div aria-live="polite">
        {message && (
          <p className={`mb-6 rounded-xl border px-4 py-3 text-sm ${message.ok ? 'border-moss-500/40 text-moss-500' : 'border-ember-500/40 text-ember-500'}`}>{message.text}</p>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <section aria-labelledby="party">
          <h2 id="party" className="mb-4 text-2xl">Grupo</h2>
          {c.participants.length === 0 && <EmptyState title="Todavía no hay personajes">Sé el primero en unirte.</EmptyState>}
          <ul className="grid gap-4 sm:grid-cols-2">
            {c.participants.map((p) => (
              <li key={p.id} className="card p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-slate-100">{p.name}</p>
                    <p className="text-sm text-slate-400">{p.race_name} · {p.job_name} · <span className="text-slate-500">{p.owner}</span></p>
                  </div>
                  <Badge tone="gold">Nv. {p.level}</Badge>
                </div>
                <div className="mt-3 space-y-2">
                  <Meter label="Vida" value={p.current_hp} max={p.max_hp} tone={hpBarTone(p.current_hp, p.max_hp)} compact />
                  <Meter label="Experiencia" value={p.experience} max={p.xp_to_next_level} tone="bg-arcane-400" compact />
                </div>
                {p.current_hp === 0 && <p className="mt-2 text-xs font-semibold text-ember-500">Inconsciente</p>}
                {c.is_master && <MasterControls campaignId={c.id} participant={p} run={run} />}
              </li>
            ))}
          </ul>
        </section>

        <aside className="space-y-6">
          <section className="card p-5" aria-labelledby="join">
            <h2 id="join" className="text-lg">Tus personajes aquí</h2>
            {mine.loading && <Spinner />}
            {myInside.map((ch) => (
              <div key={ch.id} className="mt-3 flex items-center justify-between gap-2">
                <Link to={`/personajes/${ch.id}`} className="text-gold-300 underline">{ch.name}</Link>
                <button type="button" className="btn-ghost" onClick={() => run(() => api.post(`/campaigns/${c.id}/leave/`, { character: ch.id }), `${ch.name} abandona la campaña.`)}>Abandonar</button>
              </div>
            ))}
            {myOutside.length > 0 && c.participants.length < c.max_characters && (
              <JoinForm options={myOutside} onJoin={(chId, name) => run(() => api.post(`/campaigns/${c.id}/join/`, { character: chId }), `${name} se une a la campaña.`)} />
            )}
            {mine.data?.length === 0 && <p className="mt-2 text-sm text-slate-400"><Link className="text-gold-300 underline" to="/personajes/nuevo">Crea un personaje</Link> para unirte.</p>}
            {c.participants.length >= c.max_characters && myOutside.length > 0 && <p className="mt-2 text-sm text-slate-400">La campaña está completa.</p>}
          </section>

          <section className="card p-5" aria-labelledby="log">
            <h2 id="log" className="text-lg">Diario de campaña</h2>
            {c.events.length === 0 ? (
              <p className="mt-2 text-sm text-slate-400">Sin actividad todavía.</p>
            ) : (
              <ol className="mt-3 space-y-2.5 text-sm">
                {c.events.map((e) => (
                  <li key={e.id} className="flex gap-2">
                    <span aria-hidden="true">{EVENT_ICON[e.kind]}</span>
                    <span>
                      <span className="text-slate-200">{e.message}</span>
                      <time className="block text-xs text-slate-500" dateTime={e.created_at}>
                        {new Date(e.created_at).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' })}
                      </time>
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </section>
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
        const ch = options.find((o) => o.id === Number(selected))
        if (ch) onJoin(ch.id, ch.name)
      }}
    >
      <label htmlFor="join-select" className="sr-only">Personaje</label>
      <select id="join-select" className="input" value={selected} onChange={(e) => setSelected(Number(e.target.value))}>
        {options.map((o) => <option key={o.id} value={o.id}>{o.name} (Nv. {o.level})</option>)}
      </select>
      <button className="btn-primary shrink-0">Unirse</button>
    </form>
  )
}

function MasterControls({ campaignId, participant, run }: { campaignId: number; participant: Participant; run: (a: () => Promise<unknown>, ok: string) => void }) {
  const [amount, setAmount] = useState('10')
  const n = Number(amount)
  const valid = Number.isInteger(n) && n > 0
  const base = `/campaigns/${campaignId}/characters/${participant.id}`
  const inputId = `amount-${participant.id}`
  return (
    <div className="mt-4 border-t border-night-700 pt-3">
      <label htmlFor={inputId} className="text-xs text-slate-400">Cantidad para {participant.name}</label>
      <div className="mt-1 flex flex-wrap gap-2">
        <input id={inputId} className="input w-20" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ''))} />
        <button type="button" className="btn-ghost text-ember-500" disabled={!valid} onClick={() => run(() => api.post(`${base}/hp/`, { kind: 'damage', amount: n }), `Daño aplicado a ${participant.name}.`)}>Daño</button>
        <button type="button" className="btn-ghost text-moss-500" disabled={!valid} onClick={() => run(() => api.post(`${base}/hp/`, { kind: 'heal', amount: n }), `${participant.name} recupera vida.`)}>Curar</button>
        <button type="button" className="btn-ghost text-arcane-400" disabled={!valid} onClick={() => run(() => api.post(`${base}/experience/`, { amount: n }), `${participant.name} gana ${n} XP.`)}>XP</button>
      </div>
    </div>
  )
}
