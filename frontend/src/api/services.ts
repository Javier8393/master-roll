/**
 * Typed calls to the API, grouped by resource. Pages use these (or the
 * useApi hook for reads) instead of building URLs and payloads themselves.
 */
import { api } from './client'
import type { AdminUser, Campaign, CampaignEvent, Character, Difficulty, Gender, Page } from './types'

export type Allocations = Record<number, number>

/** `{statId: points}` -> the list the API expects, without zeros. */
export function toAllocationList(allocated: Allocations) {
  return Object.entries(allocated)
    .filter(([, value]) => value > 0)
    .map(([stat, value]) => ({ stat: Number(stat), value }))
}

export interface CharacterInput {
  name: string
  gender: Gender
  age: number
}

export const characters = {
  specialize: (id: number, specialization: number) =>
    api.post<Character>(`/characters/${id}/specialize/`, { specialization }).then((r) => r.data),
  create: (data: CharacterInput & { race: number; job: number; allocated: Allocations }) =>
    api
      .post<Character>('/characters/', {
        name: data.name,
        gender: data.gender,
        age: data.age,
        race: data.race,
        job: data.job,
        allocations: toAllocationList(data.allocated),
      })
      .then((r) => r.data),
  update: (id: number, data: Partial<CharacterInput>) => api.patch<Character>(`/characters/${id}/`, data).then((r) => r.data),
  spendPoints: (id: number, allocated: Allocations) =>
    api.post<Character>(`/characters/${id}/spend-points/`, { allocations: toAllocationList(allocated) }).then((r) => r.data),
  retire: (id: number) => api.delete(`/characters/${id}/`),
}

export interface CampaignInput {
  name: string
  description: string
  difficulty: Difficulty
  max_characters: number
}

export const campaigns = {
  create: (data: CampaignInput) => api.post<Campaign>('/campaigns/', data).then((r) => r.data),
  update: (id: number, data: Partial<CampaignInput>) => api.patch<Campaign>(`/campaigns/${id}/`, data).then((r) => r.data),
  close: (id: number) => api.delete(`/campaigns/${id}/`),
  join: (id: number, character: number) => api.post(`/campaigns/${id}/join/`, { character }),
  leave: (id: number, character: number) => api.post(`/campaigns/${id}/leave/`, { character }),
  removeParticipant: (id: number, character: number) => api.delete(`/campaigns/${id}/characters/${character}/`),
  changeHp: (id: number, character: number, kind: 'damage' | 'heal', amount: number) =>
    api.post(`/campaigns/${id}/characters/${character}/hp/`, { kind, amount }),
  grantExperience: (id: number, character: number, amount: number) =>
    api.post(`/campaigns/${id}/characters/${character}/experience/`, { amount }),
  events: (id: number, page: number) => api.get<Page<CampaignEvent>>(`/campaigns/${id}/events/`, { params: { page } }).then((r) => r.data),
}

export const adminUsers = {
  update: (id: number, data: Partial<Pick<AdminUser, 'is_master' | 'is_admin' | 'is_active'>>) =>
    api.patch<AdminUser>(`/admin/users/${id}/`, data).then((r) => r.data),
}
