import { createContext, useContext, useEffect, type RefObject } from 'react'

/** Whether the open page holds changes that are not saved. The layout asks before logging out. */
export const UnsavedContext = createContext<RefObject<boolean> | null>(null)

/**
 * Tells the layout that the page has unsaved changes while `dirty` is true.
 * Returns the flag, for a router blocker to read when a navigation starts.
 */
export function useUnsaved(dirty: boolean) {
  const unsavedRef = useContext(UnsavedContext)!
  useEffect(() => {
    unsavedRef.current = dirty
    return () => {
      unsavedRef.current = false
    }
  }, [dirty, unsavedRef])
  return unsavedRef
}
