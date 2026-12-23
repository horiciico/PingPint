import { useCallback } from 'react'
import { Link, useLocation, useParams, useSearchParams } from 'react-router'
import { adminApi } from '../admin/api'
import { useLoaded } from '../admin/useLoaded'
import { LoadFailure } from '../components/LoadFailure'
import { Pager } from '../components/Pager'
import { useI18n } from '../i18n/context'
import { Icon } from '../Icon'

// Design DS-014: docs/design/mocks/DS-014.admin-user-quizzes.html
export function AdminUserQuizzes() {
  const { t } = useI18n()
  const { id } = useParams() as { id: string }
  const [params, setParams] = useSearchParams()
  /** Set by the quiz page after an admin deleted a quiz there (DS-016). */
  const deleted = (useLocation().state as { deleted?: boolean } | null)?.deleted === true
  // The page lives in the address, so Back from a quiz comes to the same page. Anything else is page 1.
  const asked = params.get('page') ?? ''
  const page = /^[1-9]\d{0,8}$/.test(asked) ? Number(asked) : 1
  const load = useCallback(() => adminApi.userQuizzes(id, page), [id, page])
  const { data, loading, failure, retry } = useLoaded(load)

  const date = (iso: string) =>
    new Date(iso).toLocaleDateString(t.dashboard.dateLocale, { day: 'numeric', month: 'short', year: 'numeric' })

  return (
    <>
      <Link className="back" to="/admin/users">
        <Icon name="back" />
        {t.admin.backToUsers}
      </Link>
      {deleted && (
        <div className="alert alert-ok banner-top" role="status">
          <span className="mark" aria-hidden="true">
            <Icon name="check" />
          </span>
          <p>{t.admin.quizDeleted}</p>
        </div>
      )}
      {data && (
        <div className="page-head">
          <h1>{data.user.name}</h1>
          <span className="note-muted">{data.user.email}</span>
        </div>
      )}
      <div className="sub">
        <h2>{t.admin.quizzes}</h2>
        {data && <span className="note-muted">{t.admin.quizCount(data.total)}</span>}
      </div>

      {failure && <LoadFailure code={failure} onRetry={retry} />}

      {loading && !data && (
        <>
          <p className="sr" role="status">
            {t.admin.loadingQuizzes}
          </p>
          <div className="card card-raised skeleton user-skeleton" aria-hidden="true" />
        </>
      )}

      {data && data.total === 0 && (
        <div className="empty-state">
          <p>{t.admin.noQuizzes}</p>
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
                  {quiz.description && <p>{quiz.description}</p>}
                </div>
                <div className="meta">
                  <span>{t.dashboard.questions(quiz._count.questions)}</span>
                  <span>{t.dashboard.updated(date(quiz.updatedAt))}</span>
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
