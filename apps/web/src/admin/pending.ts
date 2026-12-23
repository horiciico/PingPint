import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { adminApi } from './api'

/** Reads the number of quizzes waiting for review again; the layout provides it (D-042). */
export const RefreshPendingContext = createContext<(() => void) | null>(null)

/** For a page where an admin decides on a quiz: call the result after the decision, so the menu shows the new number. */
export const useRefreshPending = () => useContext(RefreshPendingContext)!

/**
 * The number of quizzes in review for the menu marker of an admin (D-042). Read when the admin opens the app and on `refresh`,
 * never on a timer. A failed read leaves the marker as it was: the number is a courtesy, not a screen.
 */
export function usePendingReviews(adminId: string | null) {
  const [known, setKnown] = useState<{ adminId: string; count: number } | null>(null)
  const latest = useRef(0)

  const refresh = useCallback(() => {
    if (!adminId) return
    const mine = ++latest.current
    adminApi.stats().then(
      ({ pendingReviews }) => mine === latest.current && setKnown({ adminId, count: pendingReviews }),
      () => {},
    )
  }, [adminId])

  useEffect(refresh, [refresh])

  return { count: known && known.adminId === adminId ? known.count : 0, refresh }
}
