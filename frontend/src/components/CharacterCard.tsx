import { Link } from 'react-router-dom'
import type { Character } from '../api/types'
import { hpBarTone } from '../lib/display'
import { Badge, Meter } from './ui'

export default function CharacterCard({ character }: { character: Character }) {
  const top = [...character.stats].sort((a, b) => b.total - a.total).slice(0, 3)
  return (
    <Link
      to={`/personajes/${character.id}`}
      className="card group block p-5 transition hover:-translate-y-0.5 hover:border-gold-500/50 hover:shadow-gold-500/10"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-lg group-hover:text-gold-300">{character.name}</h3>
          <p className="text-sm text-slate-400">
            {character.race_name} · {character.job_name}
          </p>
        </div>
        <Badge tone="gold">Nv. {character.level}</Badge>
      </div>
      <div className="mt-4 space-y-3">
        <Meter label="Vida" value={character.current_hp} max={character.max_hp} tone={hpBarTone(character.current_hp, character.max_hp)} compact />
        <Meter label="Experiencia" value={character.experience} max={character.xp_to_next_level} tone="bg-arcane-400" compact />
      </div>
      <div className="mt-4 flex flex-wrap gap-1.5">
        {top.map((s) => (
          <Badge key={s.code}>
            {s.name} {s.total}
          </Badge>
        ))}
        {character.stat_points_available > 0 && <Badge tone="moss">+{character.stat_points_available} puntos</Badge>}
      </div>
    </Link>
  )
}
