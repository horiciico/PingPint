import { useCallback } from 'react'
import { Link } from 'react-router'
import { adminApi } from '../admin/api'
import { useLoaded } from '../admin/useLoaded'
import { LoadFailure } from '../components/LoadFailure'
import { useI18n } from '../i18n/context'
import { Icon } from '../Icon'

const DAY = 24 * 60 * 60 * 1000

// Design DS-027: docs/design/mocks/DS-027.admin-dashboard.html
export function AdminDashboard() {
  const { t } = useI18n()
  const { data, loading, failure, retry } = useLoaded(useCallback(() => adminApi.stats(), []))

  const newUsers = data?.newUsers
  const most = Math.max(...(newUsers?.perDay ?? [0]))
  /** The weekday each bar stands for: the day its period ends, in the browser's time zone; the last one is Today. */
  const dayLabel = (index: number) =>
    index === 6
      ? t.admin.today
      : new Date(Date.parse(newUsers!.until) - (6 - index) * DAY).toLocaleDateString(t.dashboard.dateLocale, { weekday: 'short' })

  return (
    <>
      <div className="page-head review-head">
        <h1>{t.pages.adminDashboard}</h1>
        <span className="note-muted">{t.admin.dashboardLead}</span>
      </div>

      {failure && <LoadFailure code={failure} onRetry={retry} />}

      {loading && !data && (
        <>
          <p className="sr" role="status">
            {t.admin.dashboardLoading}
          </p>
          <div className="card card-raised skeleton user-skeleton" aria-hidden="true" />
        </>
      )}

      {data && (
        <div className="cards">
          <section className="card card-raised stat" aria-labelledby="stat-review">
            <h2 id="stat-review">{t.pages.adminReview}</h2>
            <span className={data.pendingReviews ? 'num' : 'num nil'}>{data.pendingReviews}</span>
            <p>{data.pendingReviews ? t.admin.waitingQuizzes(data.pendingReviews) : t.admin.nothingWaiting}</p>
            {data.pendingReviews > 0 && (
              <Link className="go" to="/admin/review">
                {t.admin.openQueue}
                <Icon name="arrow" />
              </Link>
            )}
          </section>

          {/* A placeholder until games exist (D-041): replace it with the real count when hosting is built. */}
          <section className="card card-raised stat placeholder" aria-labelledby="stat-live">
            <h2 id="stat-live">
              {t.admin.liveSessions} <span className="badge">{t.dashboard.comingSoon}</span>
            </h2>
            <span className="num">0</span>
            <p>{t.admin.liveSoon}</p>
          </section>

          <section className="card card-raised stat wide" aria-labelledby="stat-users">
            <h2 id="stat-users">{t.admin.newUsers}</h2>
            <span className={newUsers!.total ? 'num' : 'num nil'}>{newUsers!.total}</span>
            <p>{newUsers!.total ? t.admin.newUsersWeek(newUsers!.total) : t.admin.noNewUsers}</p>
            {newUsers!.total > 0 && (
              <>
                <ol className="bars" aria-label={t.admin.newUsersPerDay}>
                  {newUsers!.perDay.map((count, index) => (
                    <li key={index} className={index === 6 ? 'today' : undefined}>
                      <span className="v">{count}</span>
                      <span className={count ? 'col' : 'col zero'} style={count ? { height: `${Math.round((count / most) * 100)}%` } : undefined} />
                      <span className="d">{dayLabel(index)}</span>
                    </li>
                  ))}
                </ol>
                <Link className="go" to="/admin/users">
                  {t.admin.seeAllUsers}
                  <Icon name="arrow" />
                </Link>
              </>
            )}
          </section>
        </div>
      )}
    </>
  )
}
