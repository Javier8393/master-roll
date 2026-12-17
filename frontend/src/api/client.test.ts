import axios, { AxiosError, type AxiosAdapter, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

/**
 * Tests the token refresh in the Axios interceptor with a fake HTTP adapter
 * (no network, no browser): audit findings MR-01, MR-16 and MR-25.
 */

class MemoryStorage {
  private items = new Map<string, string>()
  getItem(key: string) {
    return this.items.get(key) ?? null
  }
  setItem(key: string, value: string) {
    this.items.set(key, value)
  }
  removeItem(key: string) {
    this.items.delete(key)
  }
}

type Handler = (config: InternalAxiosRequestConfig) => { status: number; data?: unknown } | 'network'

let handler: Handler
const calls: string[] = []

const adapter: AxiosAdapter = async (config) => {
  calls.push(`${config.method?.toUpperCase()} ${config.url} ${config.headers.Authorization ?? ''}`.trim())
  const result = handler(config)
  if (result === 'network') throw new AxiosError('Network Error', 'ERR_NETWORK', config)
  const response: AxiosResponse = { data: result.data ?? {}, status: result.status, statusText: '', headers: {}, config }
  if (result.status >= 400) throw new AxiosError(`Status ${result.status}`, 'ERR_BAD_RESPONSE', config, null, response)
  return response
}

async function load() {
  vi.resetModules()
  const client = await import('./client')
  client.api.defaults.adapter = adapter
  axios.defaults.adapter = adapter
  return client
}

beforeEach(() => {
  calls.length = 0
  vi.stubGlobal('localStorage', new MemoryStorage())
  vi.stubGlobal('window', new EventTarget())
  vi.stubGlobal('navigator', {})
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('refresh on 401', () => {
  it('refreshes an expired access token for /auth/me/ and retries (session survives a reload)', async () => {
    const { api, tokens } = await load()
    tokens.set('expired', 'good-refresh')
    handler = (config) => {
      if (config.url?.endsWith('/auth/refresh/')) return { status: 200, data: { access: 'new-access', refresh: 'new-refresh' } }
      return config.headers.Authorization === 'Bearer new-access' ? { status: 200, data: { username: 'jugadora' } } : { status: 401 }
    }
    const { data } = await api.get('/auth/me/')
    expect(data).toEqual({ username: 'jugadora' })
    expect(tokens.access).toBe('new-access')
    expect(tokens.refresh).toBe('new-refresh')
  })

  it('does not try to refresh a failed login', async () => {
    const { api, tokens } = await load()
    tokens.set('a', 'r')
    handler = () => ({ status: 401, data: { detail: 'Usuario o contraseña incorrectos.' } })
    await expect(api.post('/auth/login/', {})).rejects.toThrow()
    expect(calls).toHaveLength(1)
    expect(tokens.refresh).toBe('r')
  })

  it('clears the tokens and announces the logout when the refresh token is rejected', async () => {
    const { api, tokens } = await load()
    tokens.set('expired', 'blacklisted')
    const onLogout = vi.fn()
    window.addEventListener('mr:logout', onLogout)
    handler = () => ({ status: 401 })
    await expect(api.get('/characters/')).rejects.toMatchObject({ response: { status: 401 } })
    expect(tokens.access).toBeNull()
    expect(tokens.refresh).toBeNull()
    expect(onLogout).toHaveBeenCalledOnce()
  })

  it('keeps the tokens when the refresh fails because the server is unreachable', async () => {
    const { api, tokens } = await load()
    tokens.set('expired', 'good-refresh')
    handler = (config) => (config.url?.endsWith('/auth/refresh/') ? 'network' : { status: 401 })
    await expect(api.get('/auth/me/')).rejects.toMatchObject({ code: 'ERR_NETWORK' })
    expect(tokens.refresh).toBe('good-refresh')
  })

  it('shares one refresh between parallel requests', async () => {
    const { api, tokens } = await load()
    tokens.set('expired', 'good-refresh')
    handler = (config) => {
      if (config.url?.endsWith('/auth/refresh/')) return { status: 200, data: { access: 'new-access', refresh: 'new-refresh' } }
      return config.headers.Authorization === 'Bearer new-access' ? { status: 200 } : { status: 401 }
    }
    await Promise.all([api.get('/characters/'), api.get('/campaigns/'), api.get('/auth/me/')])
    expect(calls.filter((c) => c.includes('/auth/refresh/'))).toHaveLength(1)
  })

  it('uses the tokens of another tab that rotated them meanwhile', async () => {
    const { api, tokens } = await load()
    tokens.set('expired', 'old-refresh')
    handler = (config) => {
      if (config.url?.endsWith('/auth/refresh/')) {
        // The other tab refreshed first: our token is now blacklisted.
        tokens.set('other-tab-access', 'other-tab-refresh')
        return { status: 401 }
      }
      return config.headers.Authorization === 'Bearer other-tab-access' ? { status: 200, data: 'ok' } : { status: 401 }
    }
    const { data } = await api.get('/characters/')
    expect(data).toBe('ok')
    expect(tokens.refresh).toBe('other-tab-refresh')
  })
})

describe('parseError', () => {
  it('reads the API error format', async () => {
    const { parseError, isRetryable } = await load()
    const config = { headers: {} } as InternalAxiosRequestConfig
    const response = { status: 400, data: { detail: 'Revisa los campos marcados.', fields: { age: ['Edad no válida.'] } } } as AxiosResponse
    const error = parseError(new AxiosError('x', 'ERR_BAD_REQUEST', config, null, response))
    expect(error).toEqual({ message: 'Revisa los campos marcados.', fields: { age: 'Edad no válida.' }, status: 400 })
    expect(isRetryable(error)).toBe(false)
    expect(isRetryable(parseError(new AxiosError('x', 'ERR_NETWORK', config)))).toBe(true)
  })
})
