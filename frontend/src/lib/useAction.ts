import { useCallback, useState } from 'react'
import { parseError } from '../api/client'

export interface Feedback {
  text: string
  ok: boolean
}

/**
 * Runs a mutation and keeps the busy flag and the success/error message
 * that pages show after it. Returns true when the action succeeded.
 */
export function useAction(initial: Feedback | null = null) {
  const [message, setMessage] = useState<Feedback | null>(initial)
  const [busy, setBusy] = useState(false)

  const run = useCallback(async (action: () => Promise<unknown>, ok: string | null): Promise<boolean> => {
    setBusy(true)
    setMessage(null)
    try {
      await action()
      if (ok) setMessage({ text: ok, ok: true })
      return true
    } catch (err) {
      setMessage({ text: parseError(err).message, ok: false })
      return false
    } finally {
      setBusy(false)
    }
  }, [])

  return { message, setMessage, busy, run }
}
