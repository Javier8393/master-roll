/**
 * Client-side copy of the game rules (backend/characters/rules.py), used
 * only to preview a character while it is being created. The backend
 * always recalculates and is the source of truth.
 */
import type { Derived, Job, Race, Stat } from '../api/types'

export const STARTING_POINTS = 10
export const HP_PER_ENDURANCE = 10
export const MIN_MAX_HP = 10

export interface PreviewLine {
  stat: Stat
  race: number
  job: number
  allocated: number
  passive: number
  total: number
}

export function previewStats(stats: Stat[], race: Race | undefined, job: Job | undefined, allocated: Record<number, number>): PreviewLine[] {
  const fromRace = new Map(race?.modifiers.map((m) => [m.stat, m.value]))
  const fromJob = new Map(job?.modifiers.map((m) => [m.stat, m.value]))
  const skills = [...(race?.abilities ?? []), ...(job?.abilities ?? [])].filter((s) => s.kind === 'passive' && s.level === 1)
  return stats.map((stat) => {
    const r = fromRace.get(stat.id) ?? 0
    const j = fromJob.get(stat.id) ?? 0
    const a = allocated[stat.id] ?? 0
    const passive = skills.reduce((sum, skill) => sum + (skill.stat === stat.id ? skill.bonus : 0), 0)
    return { stat, race: r, job: j, allocated: a, passive, total: r + j + a + passive }
  })
}

export function previewDerived(lines: PreviewLine[]): Derived {
  const values = new Map(lines.map((line) => [line.stat.code, line.total]))
  const stat = (code: string) => values.get(code) ?? 0
  const damage = (code: string) => Math.max(0, 5 + 2 * stat(code))
  const defense = Math.max(0, stat('endurance') + stat('luck') / 2)
  return {
    melee: damage('strength'), ranged: damage('dexterity'), magic: damage('intelligence'),
    initiative: stat('agility') + Math.floor(stat('dexterity') / 2),
    dodge: Math.min(60, Math.max(0, 2 * stat('agility') + stat('dexterity') + stat('luck'))),
    defense, reduction: Math.round(10000 * defense / (15 + defense)) / 100,
  }
}

export function maxHp(lines: { total: number; code: string }[]): number {
  const endurance = lines.find((l) => l.code === 'endurance')?.total ?? 0
  return Math.max(endurance * HP_PER_ENDURANCE, MIN_MAX_HP)
}

export function pointsLeft(allocated: Record<number, number>, total = STARTING_POINTS): number {
  return total - Object.values(allocated).reduce((sum, v) => sum + v, 0)
}
