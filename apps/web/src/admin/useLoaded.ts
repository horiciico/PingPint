import type { ErrorCode } from '@pingpint/shared'
import { useEffect, useState } from 'react'
import type { ApiError } from '../api'

/**
 * Loads what an admin screen shows. Pass a `load` that changes only when what to load changes (useCallback).
 * The last answer stays in `data` while the next one loads or fails; `retry` asks again.
 */
export function useLoaded<T>(load: () => Promise<T>) {
  const [attempt, setAttempt] = useState(0)
  const [data, setData] = useState<T | null>(null)
  /** How the latest request ended, and which request that was. */
  const [outcome, setOutcome] = useState<{ load: () => Promise<T>; attempt: number; failure: ErrorCode | null } | null>(null)
  const done = outcome?.load === load && outcome.attempt === attempt

  useEffect(() => {
    let current = true
    load().then(
      (answer) => {
        if (!current) return
        setData(answer)
        setOutcome({ load, attempt, failure: null })
      },
      (error: ApiError) => current && setOutcome({ load, attempt, failure: error.code }),
    )
    return () => {
      current = false
    }
  }, [load, attempt])

  return {
    data,
    setData,
    loading: !done,
    failure: done ? outcome.failure : null,
    retry: () => setAttempt((n) => n + 1),
  }
}
