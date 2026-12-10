import { useEffect, useState } from 'react'

/** Seconds left of a wait, counting down once a second; `start(n)` begins a new wait. */
export function useCountdown(initial = 0): [left: number, start: (seconds: number) => void] {
  const [left, setLeft] = useState(initial)
  useEffect(() => {
    if (!left) return
    const timer = setTimeout(() => setLeft(left - 1), 1000)
    return () => clearTimeout(timer)
  }, [left])
  return [left, setLeft]
}
