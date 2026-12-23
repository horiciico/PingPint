import { useCallback } from 'react'
import { Link, useSearchParams } from 'react-router'
import { adminApi } from '../admin/api'
import { useLoaded } from '../admin/useLoaded'
import { LoadFailure } from '../components/LoadFailure'
import { Pager } from '../components/Pager'
import { useI18n } from '../i18n/context'

// Design DS-023: docs/design/mocks/DS-023.admin-review-queue.html
export function AdminReview() {
  const { t } = useI18n()
  const [params, setParams] = useSearchParams()
  // The page lives in the address, so Back from a quiz comes to the same page. Anything else is page 1.
  const asked = params.get('page') ?? ''
  const page = /^[1-9]\d{0,8}$/.test(asked) ? Number(asked) : 1
  const load = useCallback(() => adminApi.review(page), [page])
  const { data, loading, failure, retry } = useLoaded(load)

  const date = (iso: string) =>
    new Date(iso).toLocaleDateString(t.dashboard.dateLocale, { day: 'numeric', month: 'short', year: 'numeric' })

  return (
    <>
      <div className="page-head review-head">
        <h1>{t.pages.adminReview}</h1>
        {data && <span className="note-muted">{t.admin.reviewCount(data.total)}</span>}
      </div>
      <p className="lead">{t.admin.reviewLead}</p>

      {failure && <LoadFailure code={failure} onRetry={retry} />}

      {loading && !data && (
        <>
          <p className="sr" role="status">
            {t.admin.reviewLoading}
          </p>
          <div className="card card-raised skeleton user-skeleton" aria-hidden="true" />
        </>
      )}

      {data && data.total === 0 && (
        <div className="empty-state">
          <h2>{t.admin.reviewEmptyTitle}</h2>
          <p>{t.admin.reviewEmptyText}</p>
        </div>
      )}

      {data && data.total > 0 && (
        <>
          <ul className="quiz-rows" aria-busy={loading}>
            {data.quizzes.map((quiz) => (
              <li key={quiz.id} className="card card-raised quiz-row">
                <div>
                  <h3>
                    <Link className={quiz.title ? undefined : 'untitled'} to={`/admin/quizzes/${quiz.id}`}>
                      {quiz.title || t.dashboard.untitled}
                    </Link>
                  </h3>
                  <p className="by">{t.admin.by(quiz.owner.name)}</p>
                  {quiz.words.length > 0 && (
                    <ul className="chips" aria-label={t.admin.reviewWords}>
                      {quiz.words.map((word) => (
                        <li key={word} className="chip">
                          {word}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div className="meta">
                  <span>{t.dashboard.questions(quiz.questionCount)}</span>
                  <span>{t.admin.reviewSaved(date(quiz.updatedAt))}</span>
                </div>
              </li>
            ))}
          </ul>
          <Pager
            page={data.page}
            pages={data.pages}
            busy={loading}
            onPage={(n) => setParams(n === 1 ? {} : { page: String(n) })}
          />
        </>
      )}
    </>
  )
}
