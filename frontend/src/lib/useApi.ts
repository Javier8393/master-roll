import { useCallback, useEffect, useState } from 'react'
import { api, parseError } from '../api/client'

interface State<T> {
  key: string | null
  data: T | null
  error: string | null
}

/**
 * Loads a GET endpoint and exposes loading/error states and reload().
 * While reloading, the previous data stays on screen (no flicker).
 */
export function useApi<T>(url: string | null) {
  const [version, setVersion] = useState(0)
  const [state, setState] = useState<State<T>>({ key: null, data: null, error: null })
  const key = url ? `${url}#${version}` : null

  useEffect(() => {
    if (!url || !key) return
    const controller = new AbortController()
    api
      .get<T>(url, { signal: controller.signal })
      .then((res) => setState({ key, data: res.data, error: null }))
      .catch((err) => {
        if (!controller.signal.aborted) setState((s) => ({ key, data: s.data, error: parseError(err).message }))
      })
    return () => controller.abort()
  }, [url, key])

  const reload = useCallback(() => setVersion((v) => v + 1), [])
  const setData = useCallback((update: T | ((prev: T | null) => T | null)) => {
    setState((s) => ({ ...s, data: typeof update === 'function' ? (update as (prev: T | null) => T | null)(s.data) : update }))
  }, [])

  return { data: state.data, error: state.key === key ? state.error : null, loading: key !== null && state.key !== key, reload, setData }
}
