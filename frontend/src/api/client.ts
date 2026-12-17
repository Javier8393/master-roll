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
  baseURL: `${import.meta.env.VITE_API_URL ?? ''}/api/v1`,
  timeout: 15000,
})

api.interceptors.request.use((config) => {
  if (tokens.access) config.headers.Authorization = `Bearer ${tokens.access}`
  return config
})

let refreshing: Promise<string | null> | null = null

async function refreshAccess(): Promise<string | null> {
  const refresh = tokens.refresh
  if (!refresh) return null
  try {
    const { data } = await axios.post(`${api.defaults.baseURL}/auth/refresh/`, { refresh })
    tokens.set(data.access, data.refresh)
    return data.access as string
  } catch {
    tokens.clear()
    return null
  }
}

// On a 401, refresh once (shared between parallel requests) and retry.
api.interceptors.response.use(undefined, async (error: AxiosError) => {
  const original = error.config as (InternalAxiosRequestConfig & { _retried?: boolean }) | undefined
  if (error.response?.status !== 401 || !original || original._retried || original.url?.includes('/auth/')) {
    throw error
  }
  original._retried = true
  refreshing ??= refreshAccess().finally(() => {
    refreshing = null
  })
  const access = await refreshing
  if (!access) {
    window.dispatchEvent(new Event('mr:logout'))
    throw error
  }
  original.headers.Authorization = `Bearer ${access}`
  return api(original)
})

/** Turns a DRF error response into a readable message and field errors. */
export function parseError(error: unknown): { message: string; fields: Record<string, string> } {
  const fields: Record<string, string> = {}
  if (!axios.isAxiosError(error)) return { message: 'Ha ocurrido un error inesperado.', fields }
  if (!error.response) return { message: 'No se puede conectar con el servidor. ¿Está arrancado el backend?', fields }
  const data = error.response.data as Record<string, unknown> | undefined
  if (error.response.status === 429) return { message: 'Demasiados intentos. Espera un minuto.', fields }
  if (data && typeof data === 'object') {
    for (const [key, value] of Object.entries(data)) {
      fields[key] = Array.isArray(value) ? String(value[0]) : typeof value === 'string' ? value : JSON.stringify(value)
    }
  }
  const message = fields.detail ?? fields.non_field_errors ?? (Object.keys(fields).length ? 'Revisa los campos marcados.' : `Error ${error.response.status}`)
  return { message, fields }
}
