import type { ErrorCode } from '@pingpint/shared'
import { useI18n } from '../i18n/context'

/** What went wrong while loading, with a way to try again. */
export function LoadFailure({ code, onRetry }: { code: ErrorCode; onRetry: () => void }) {
  const { t } = useI18n()
  return (
    <div className="alert banner-top" role="alert">
      <span className="mark" aria-hidden="true">
        !
      </span>
      <p>{t.errors[code]}</p>
      <button type="button" className="btn btn-secondary" onClick={onRetry}>
        {t.admin.retry}
      </button>
    </div>
  )
}
