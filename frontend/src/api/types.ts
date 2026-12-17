export interface User {
  id: number
  username: string
  email: string
  is_master: boolean
  is_admin: boolean
  has_master_access: boolean
  has_admin_access: boolean
}

export interface Stat {
  id: number
  name: string
  code: string
  description: string
  is_active: boolean
  order: number
}

export interface Modifier {
  stat: number
  stat_code: string
  stat_name: string
  value: number
}

export interface Race {
  id: number
  name: string
  description: string
  racial_skill: string
  playable: boolean
  is_active: boolean
  modifiers: Modifier[]
}

export interface Job {
  id: number
  name: string
  description: string
  job_skill: string
  is_active: boolean
  modifiers: Modifier[]
}

export interface StatLine {
  stat: number
  code: string
  name: string
  race: number
  job: number
  allocated: number
  total: number
}

export type Gender = 'male' | 'female'

export interface Character {
  id: number
  name: string
  gender: Gender
  age: number
  level: number
  experience: number
  xp_to_next_level: number
  current_hp: number
  max_hp: number
  race: number
  race_name: string
  job: number
  job_name: string
  owner: string
  stats: StatLine[]
  stat_points_available: number
  campaigns: { id: number; name: string }[]
  created_at: string
  updated_at: string
}

export type Difficulty = 'easy' | 'normal' | 'hard' | 'deadly'

export interface Campaign {
  id: number
  name: string
  description: string
  difficulty: Difficulty
  max_characters: number
  master_name: string
  participants_count: number
  /** The user is this campaign's master. */
  is_master: boolean
  /** The user can edit the campaign and use the master panel (its master or an admin). */
  can_manage: boolean
  is_active: boolean
  created_at: string
}

export interface Participant {
  id: number
  name: string
  owner: string
  race_name: string
  job_name: string
  level: number
  experience: number
  xp_to_next_level: number
  current_hp: number
  max_hp: number
}

export interface CampaignEvent {
  id: number
  kind: 'joined' | 'left' | 'damage' | 'heal' | 'experience' | 'level_up'
  message: string
  created_at: string
  character: number | null
}

export interface CampaignDetail extends Campaign {
  participants: Participant[]
  /** Latest entries of the log; older ones come from the events endpoint. */
  events: CampaignEvent[]
  events_total: number
}

/** Paginated list (DRF PageNumberPagination). */
export interface Page<T> {
  count: number
  next: string | null
  previous: string | null
  results: T[]
}

export interface DemoAccount {
  username: string
  password: string
  label: string
  description: string
}

export interface AdminUser {
  id: number
  username: string
  email: string
  is_master: boolean
  is_admin: boolean
  is_active: boolean
  date_joined: string
}
