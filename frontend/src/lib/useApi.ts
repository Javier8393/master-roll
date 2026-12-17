import { useCallback, useEffect, useState } from 'react'
import { api, isRetryable, parseError } from '../api/client'

interface State<T> {
  key: string | null
  data: T | null
  error: string | null
  /** False for 4xx errors (e.g. not found): retrying would give the same answer. */
  retryable: boolean
}

/**
 * Loads a GET endpoint and exposes loading/error states and reload().
 * While reloading, the previous data stays on screen (no flicker).
 */
export function useApi<T>(url: string | null) {
  const [version, setVersion] = useState(0)
  const [state, setState] = useState<State<T>>({ key: null, data: null, error: null, retryable: false })
  const key = url ? `${url}#${version}` : null

  useEffect(() => {
    if (!url || !key) return
    const controller = new AbortController()
    api
      .get<T>(url, { signal: controller.signal })
      .then((res) => setState({ key, data: res.data, error: null, retryable: false }))
      .catch((err) => {
        if (controller.signal.aborted) return
        const error = parseError(err)
        setState((s) => ({ key, data: s.data, error: error.message, retryable: isRetryable(error) }))
      })
    return () => controller.abort()
  }, [url, key])

  const reload = useCallback(() => setVersion((v) => v + 1), [])
  const setData = useCallback((update: T | ((prev: T | null) => T | null)) => {
    setState((s) => ({ ...s, data: typeof update === 'function' ? (update as (prev: T | null) => T | null)(s.data) : update }))
  }, [])

  const current = state.key === key
  return {
    data: state.data,
    error: current ? state.error : null,
    loading: key !== null && !current,
    /** reload, or undefined when retrying makes no sense (pass it straight to ErrorState). */
    retry: current && state.retryable ? reload : undefined,
    reload,
    setData,
  }
}
