import { useI18n } from '../i18n/context'
import { Icon } from '../Icon'

/** Previous and Next for the admin's lists, ten to a page (PATTERN-005). */
export function Pager({ page, pages, busy, onPage }: { page: number; pages: number; busy: boolean; onPage: (page: number) => void }) {
  const { t } = useI18n()
  return (
    <nav className="pager" aria-label={t.admin.pages}>
      <button type="button" className="btn btn-secondary" disabled={busy || page <= 1} onClick={() => onPage(page - 1)}>
        <Icon name="back" />
        {t.admin.previous}
      </button>
      <span className="note-muted">{t.admin.pageOf(page, pages)}</span>
      <button type="button" className="btn btn-secondary" disabled={busy || page >= pages} onClick={() => onPage(page + 1)}>
        {t.admin.next}
        <Icon name="arrow" />
      </button>
    </nav>
  )
}
