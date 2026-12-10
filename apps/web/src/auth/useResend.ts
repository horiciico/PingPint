import { useState } from 'react'
import { api, type ApiError } from './api'
import { useCountdown } from './useCountdown'

/** Seconds between two confirmation emails to the same address (D-027). */
export const RESEND_SECONDS = 30

/** Sends a new confirmation link to `email`, at most once every 30 seconds. */
export function useResend(email: string, { justSent = false } = {}) {
  const [wait, startWait] = useCountdown(justSent ? RESEND_SECONDS : 0)
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'failed'>('idle')

  async function resend() {
    setStatus('sending')
    try {
      await api.resend(email)
      setStatus('sent')
      startWait(RESEND_SECONDS)
    } catch (caught) {
      const error = caught as ApiError // the only thing the auth API throws
      if (error.status === 429) {
        setStatus('idle')
        startWait(error.retryAfter) // the server always sends retry-after (C-002)
      } else setStatus('failed')
    }
  }

  return { wait, status, resend, busy: status === 'sending' || wait > 0 }
}
