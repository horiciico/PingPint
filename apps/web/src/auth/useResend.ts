import { useState } from 'react'
import { useI18n } from '../i18n/context'
import { api, type ApiError } from './api'
import { useCountdown } from './useCountdown'

/** Seconds between two confirmation emails to the same address (D-027). */
export const RESEND_SECONDS = 30

/**
 * Sends a new email link to `email`: a confirmation link by default (every 30 seconds),
 * or a reset link (`send: api.forgotPassword`, every 60 seconds, D-028).
 */
export function useResend(email: string, { justSent = false, send = api.resend, seconds = RESEND_SECONDS } = {}) {
  const { language } = useI18n()
  const [wait, startWait] = useCountdown(justSent ? seconds : 0)
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'failed'>('idle')

  async function resend() {
    setStatus('sending')
    try {
      await send(email, language)
      setStatus('sent')
      startWait(seconds)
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
