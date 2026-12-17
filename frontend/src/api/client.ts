import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios'

/**
 * Axios instance for the Django API.
 *
 * Tokens: the access token lives 15 minutes and the refresh token 7 days
 * (backend SIMPLE_JWT). Both are kept in localStorage so the session
 * survives a reload. Trade-off documented in docs/decisiones-tecnicas.md:
 * an httpOnly cookie would be safer against XSS but needs CSRF handling.
 */
const ACCESS = 'mr.access'
const REFRESH = 'mr.refresh'

/** Backend origin; empty when the frontend and the API share an origin (Vite proxy). */
export const API_ORIGIN: string = import.meta.env.VITE_API_URL ?? ''

export const tokens = {
  get access() {
    return localStorage.getItem(ACCESS)
  },
  get refresh() {
    return localStorage.getItem(REFRESH)
  },
  set(access: string, refresh?: string) {
    localStorage.setItem(ACCESS, access)
    if (refresh) localStorage.setItem(REFRESH, refresh)
  },
  clear() {
    localStorage.removeItem(ACCESS)
    localStorage.removeItem(REFRESH)
  },
}

export const api = axios.create({
  baseURL: `${API_ORIGIN}/api/v1`,
  timeout: 15000,
})

api.interceptors.request.use((config) => {
  if (tokens.access) config.headers.Authorization = `Bearer ${tokens.access}`
  return config
})

/** Endpoints whose 401 means "wrong credentials", not "expired access token". */
const NO_REFRESH = ['/auth/login/', '/auth/register/', '/auth/refresh/']

/** Thrown when the refresh token is rejected: the session is really over. */
export class SessionExpiredError extends Error {}

let refreshing: Promise<string> | null = null

async function requestNewAccess(): Promise<string> {
  const used = tokens.refresh
  if (!used) throw new SessionExpiredError()
  try {
    const { data } = await axios.post<{ access: string; refresh?: string }>(`${api.defaults.baseURL}/auth/refresh/`, { refresh: used })
    tokens.set(data.access, data.refresh)
    return data.access
  } catch (err) {
    // Another tab may have rotated the refresh token meanwhile: use its tokens.
    if (tokens.refresh && tokens.refresh !== used && tokens.access) return tokens.access
    // Only a rejection of the token ends the session. A network error or a
    // 5xx keeps the tokens, so the user is not logged out by an outage.
    const status = axios.isAxiosError(err) ? err.response?.status : undefined
    if (status === 400 || status === 401) {
      tokens.clear()
      throw new SessionExpiredError()
    }
    throw err
  }
}

/**
 * Gets a new access token. Shared by parallel requests in this tab and, when
 * the browser supports Web Locks, serialised across tabs (refresh tokens
 * rotate, so two tabs refreshing with the same token would log one out).
 */
export function refreshAccess(): Promise<string> {
  const started = tokens.refresh
  const run = async () => {
    // Inside the lock: if another tab already rotated the tokens, reuse them.
    if (tokens.refresh && tokens.refresh !== started && tokens.access) return tokens.access
    return requestNewAccess()
  }
  refreshing ??= (typeof navigator !== 'undefined' && navigator.locks ? navigator.locks.request('mr.refresh', run) : run()).finally(() => {
    refreshing = null
  })
  return refreshing
}

// On a 401, refresh once (shared between parallel requests) and retry.
api.interceptors.response.use(undefined, async (error: AxiosError) => {
  const original = error.config as (InternalAxiosRequestConfig & { _retried?: boolean }) | undefined
  const url = original?.url ?? ''
  if (error.response?.status !== 401 || !original || original._retried || NO_REFRESH.some((path) => url.includes(path))) {
    throw error
  }
  original._retried = true
  let access: string
  try {
    access = await refreshAccess()
  } catch (refreshError) {
    if (refreshError instanceof SessionExpiredError) {
      window.dispatchEvent(new Event('mr:logout'))
      throw error
    }
    throw refreshError
  }
  original.headers.Authorization = `Bearer ${access}`
  return api(original)
})

export interface ParsedError {
  message: string
  fields: Record<string, string>
  /** HTTP status, or null when the server could not be reached. */
  status: number | null
}

/**
 * Turns an API error into a readable message and field errors.
 * The backend always answers `{detail, fields?}` (config/exceptions.py).
 */
export function parseError(error: unknown): ParsedError {
  const fields: Record<string, string> = {}
  if (!axios.isAxiosError(error)) return { message: 'Ha ocurrido un error inesperado.', fields, status: null }
  if (!error.response) return { message: 'No se puede conectar con el servidor. ¿Está arrancado el backend?', fields, status: null }
  const { status } = error.response
  const data = error.response.data as { detail?: unknown; fields?: Record<string, unknown> } | undefined
  if (data && typeof data === 'object' && data.fields && typeof data.fields === 'object') {
    for (const [key, value] of Object.entries(data.fields)) {
      fields[key] = Array.isArray(value) ? String(value[0]) : String(value)
    }
  }
  const detail = data && typeof data === 'object' && typeof data.detail === 'string' ? data.detail : null
  return { message: detail ?? `Error ${status}`, fields, status }
}

/** Errors worth retrying: network problems and server errors, not 4xx. */
export function isRetryable(error: ParsedError): boolean {
  return error.status === null || error.status >= 500
}
