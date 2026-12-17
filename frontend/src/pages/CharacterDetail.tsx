import { useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { api, parseError } from '../api/client'
import type { Character } from '../api/types'
import { useAuth } from '../auth/AuthContext'
import StatAllocator from '../components/StatAllocator'
import { Badge, ErrorState, Meter, PageHeader, Spinner } from '../components/ui'
import { maxHp } from '../lib/rules'
import { hpBarTone } from '../lib/display'
import { useApi } from '../lib/useApi'

export default function CharacterDetail() {
  const { id } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const { data: character, error, loading, reload, setData } = useApi<Character>(`/characters/${id}/`)
  const [extra, setExtra] = useState<Record<number, number>>({})
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(
    (location.state as { created?: boolean } | null)?.created ? { text: 'Personaje creado.', ok: true } : null,
  )

  const spending = Object.values(extra).reduce((a, b) => a + b, 0)
  const lines = useMemo(
    () =>
      (character?.stats ?? []).map((s) => ({
        stat: { id: s.stat, name: s.name, code: s.code, description: '', is_active: true, order: 0 },
        race: s.race,
        job: s.job,
        allocated: s.allocated + (extra[s.stat] ?? 0),
        total: s.total + (extra[s.stat] ?? 0),
      })),
    [character, extra],
  )

  if (loading) return <Spinner />
  if (error || !character) return <ErrorState message={error ?? 'No encontrado'} onRetry={reload} />

  const isOwner = character.owner === user?.username
  const left = character.stat_points_available - spending
  const previewMax = maxHp(lines.map((l) => ({ code: l.stat.code, total: l.total })))

  async function spend() {
    setBusy(true)
    setMessage(null)
    try {
      const { data } = await api.post<Character>(`/characters/${character!.id}/spend-points/`, {
        allocations: Object.entries(extra).filter(([, v]) => v > 0).map(([stat, value]) => ({ stat: Number(stat), value })),
      })
      setData(data)
      setExtra({})
      setMessage({ text: 'Puntos asignados.', ok: true })
    } catch (err) {
      setMessage({ text: parseError(err).message, ok: false })
    } finally {
      setBusy(false)
    }
  }

  async function retire() {
    if (!window.confirm(`¿Retirar a ${character!.name}? Saldrá de todas sus campañas.`)) return
    try {
      await api.delete(`/characters/${character!.id}/`)
      navigate('/personajes')
    } catch (err) {
      setMessage({ text: parseError(err).message, ok: false })
    }
  }

  return (
    <>
      <PageHeader eyebrow={`${character.race_name} · ${character.job_name}`} title={character.name} back={{ to: '/personajes', label: 'Personajes' }}>
        {isOwner && <button type="button" className="btn-ghost" onClick={retire}>Retirar personaje</button>}
      </PageHeader>
      {message && (
        <p role="status" className={`mb-6 rounded-xl border px-4 py-3 text-sm ${message.ok ? 'border-moss-500/40 text-moss-500' : 'border-ember-500/40 text-ember-500'}`}>
          {message.text}
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-[20rem_1fr]">
        <section className="card space-y-5 p-5" aria-label="Resumen">
          <div className="flex items-center justify-between">
            <span className="font-display text-5xl text-gold-300">{character.level}</span>
            <Badge tone="gold">Nivel</Badge>
          </div>
          <Meter label="Vida" value={character.current_hp} max={character.max_hp} tone={hpBarTone(character.current_hp, character.max_hp)} />
          <Meter label="Experiencia para el siguiente nivel" value={character.experience} max={character.xp_to_next_level} tone="bg-arcane-400" />
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <div><dt className="text-slate-400">Género</dt><dd>{character.gender === 'female' ? 'Femenino' : 'Masculino'}</dd></div>
            <div><dt className="text-slate-400">Edad</dt><dd>{character.age} años</dd></div>
            <div><dt className="text-slate-400">Jugador</dt><dd>{character.owner}</dd></div>
            <div><dt className="text-slate-400">Creado</dt><dd>{new Date(character.created_at).toLocaleDateString('es-ES')}</dd></div>
          </dl>
          <div>
            <h2 className="mb-2 text-base">Campañas</h2>
            {character.campaigns.length === 0 ? (
              <p className="text-sm text-slate-400">No participa en ninguna. <Link className="text-gold-300 underline" to="/campanas">Buscar campaña</Link></p>
            ) : (
              <ul className="space-y-1">
                {character.campaigns.map((c) => (
                  <li key={c.id}><Link className="inline-flex min-h-11 items-center text-gold-300 underline" to={`/campanas/${c.id}`}>{c.name}</Link></li>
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
                  {busy ? 'Guardando…' : `Asignar ${spending || ''} puntos`}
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
                      raza {s.race >= 0 ? '+' : ''}{s.race} · oficio {s.job >= 0 ? '+' : ''}{s.job} · puntos +{s.allocated} = <strong className="text-base text-gold-300">{s.total}</strong>
                    </span>
                  </div>
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-night-700" aria-hidden="true">
                    <div className="h-full rounded-full bg-gradient-to-r from-gold-500 to-gold-300" style={{ width: `${Math.min(100, Math.max(0, s.total) * 6)}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  )
}
