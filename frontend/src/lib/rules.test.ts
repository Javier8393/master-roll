import { describe, expect, it } from 'vitest'
import type { Job, Race, Stat } from '../api/types'
import { maxHp, pointsLeft, previewDerived, previewStats } from './rules'

const stat = (id: number, code: string): Stat => ({ id, code, name: code, description: '', is_active: true, order: id })
const stats = [stat(1, 'strength'), stat(2, 'endurance')]
const mod = (s: number, value: number) => ({ stat: s, stat_code: '', stat_name: '', value })
const dwarf = { id: 1, name: 'Enano', modifiers: [mod(2, 3), mod(1, 1)] } as Race
const warrior = { id: 1, name: 'Guerrero', modifiers: [mod(1, 3), mod(2, 2)] } as Job

describe('previewStats', () => {
  it('only adds unlocked starting passives, keeping the points separate', () => {
    const job = { ...warrior, abilities: [
      { kind: 'passive', level: 1, stat: 2, bonus: 2 },
      { kind: 'passive', level: 2, stat: 2, bonus: 3 },
    ] } as Job
    const lines = previewStats(stats, dwarf, job, { 1: 6, 2: 3 })
    expect(lines[1]).toMatchObject({ allocated: 3, passive: 2, total: 10 })
    expect(previewDerived(lines)).toMatchObject({ melee: 25, defense: 10, reduction: 40 })
  })

  it('uses the same limits and rounding as the sheet', () => {
    const values = ['agility', 'dexterity', 'luck', 'endurance'].map((code, i) => stat(i, code))
    const lines = previewStats(values, undefined, undefined, { 0: 10, 1: 9, 2: 5, 3: 3 })
    expect(previewDerived(lines)).toMatchObject({ initiative: 14, defense: 5.5, reduction: 26.83, dodge: 34 })
    expect(previewDerived(previewStats(values, undefined, undefined, { 0: 50 })).dodge).toBe(60)
  })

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
