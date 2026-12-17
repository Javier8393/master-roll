/**
 * Client-side copy of the game rules (backend/characters/rules.py), used
 * only to preview a character while it is being created. The backend
 * always recalculates and is the source of truth.
 */
import type { Job, Race, Stat } from '../api/types'

export const STARTING_POINTS = 10
export const HP_PER_ENDURANCE = 10
export const MIN_MAX_HP = 10

export interface PreviewLine {
  stat: Stat
  race: number
  job: number
  allocated: number
  total: number
}

export function previewStats(stats: Stat[], race: Race | undefined, job: Job | undefined, allocated: Record<number, number>): PreviewLine[] {
  const fromRace = new Map(race?.modifiers.map((m) => [m.stat, m.value]))
  const fromJob = new Map(job?.modifiers.map((m) => [m.stat, m.value]))
  return stats.map((stat) => {
    const r = fromRace.get(stat.id) ?? 0
    const j = fromJob.get(stat.id) ?? 0
    const a = allocated[stat.id] ?? 0
    return { stat, race: r, job: j, allocated: a, total: r + j + a }
  })
}

export function maxHp(lines: { total: number; code: string }[]): number {
  const endurance = lines.find((l) => l.code === 'endurance')?.total ?? 0
  return Math.max(endurance * HP_PER_ENDURANCE, MIN_MAX_HP)
}

export function pointsLeft(allocated: Record<number, number>, total = STARTING_POINTS): number {
  return total - Object.values(allocated).reduce((sum, v) => sum + v, 0)
}

export function hpTone(current: number, max: number): 'ok' | 'warn' | 'danger' {
  const ratio = max ? current / max : 0
  if (ratio > 0.5) return 'ok'
  if (ratio > 0.2) return 'warn'
  return 'danger'
}
