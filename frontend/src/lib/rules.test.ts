import { describe, expect, it } from 'vitest'
import type { Job, Race, Stat } from '../api/types'
import { maxHp, pointsLeft, previewStats } from './rules'

const stat = (id: number, code: string): Stat => ({ id, code, name: code, description: '', is_active: true, order: id })
const stats = [stat(1, 'strength'), stat(2, 'endurance')]
const mod = (s: number, value: number) => ({ stat: s, stat_code: '', stat_name: '', value })
const dwarf = { id: 1, name: 'Enano', modifiers: [mod(2, 3), mod(1, 1)] } as Race
const warrior = { id: 1, name: 'Guerrero', modifiers: [mod(1, 3), mod(2, 2)] } as Job

describe('previewStats', () => {
  it('adds race, job and allocated points like the backend', () => {
    const [strength, endurance] = previewStats(stats, dwarf, warrior, { 1: 5, 2: 4 })
    expect(strength).toMatchObject({ race: 1, job: 3, allocated: 5, total: 9 })
    expect(endurance.total).toBe(9)
  })

  it('works before race and job are chosen', () => {
    expect(previewStats(stats, undefined, undefined, {}).map((l) => l.total)).toEqual([0, 0])
  })
})

describe('maxHp', () => {
  it('is ten times the final endurance', () => {
    expect(maxHp([{ code: 'endurance', total: 9 }])).toBe(90)
  })
  it('never goes below the minimum', () => {
    expect(maxHp([{ code: 'endurance', total: -2 }])).toBe(10)
    expect(maxHp([])).toBe(10)
  })
})

describe('pointsLeft', () => {
  it('subtracts every allocated point from the starting ten', () => {
    expect(pointsLeft({ 1: 3, 2: 4 })).toBe(3)
    expect(pointsLeft({}, 20)).toBe(20)
  })
})
