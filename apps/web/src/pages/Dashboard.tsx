import type { ErrorCode, QuizSummary } from '@pingpint/shared'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import type { ApiError } from '../api'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { useI18n } from '../i18n/context'
import { Icon } from '../Icon'
import { quizzes } from '../quizzes/api'

// Design DS-011: docs/design/mocks/DS-011.dashboard.html
export function Dashboard() {
  const { t } = useI18n()
  const navigate = useNavigate()
  const [list, setList] = useState<QuizSummary[] | null>(null)
  /** What went wrong: loading the list (nothing to show), or a new quiz or a delete (the list stays). */
  const [failure, setFailure] = useState<ErrorCode | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [doomed, setDoomed] = useState<QuizSummary | null>(null)
  const [creating, setCreating] = useState(false)

  useEffect(() => {
    quizzes.list().then(setList, (error: ApiError) => setFailure(error.code))
  }, [attempt])

  function retry() {
    setFailure(null)
    setAttempt((n) => n + 1)
  }

  async function create() {
    setFailure(null)
    setCreating(true)
    try {
      const quiz = await quizzes.create()
      await navigate(`/host/quizzes/${quiz.id}`)
    } catch (error) {
      setFailure((error as ApiError).code)
      setCreating(false)
    }
  }

  async function remove(quiz: QuizSummary) {
    setDoomed(null)
    setFailure(null)
    try {
      await quizzes.remove(quiz.id)
      setList((current) => current!.filter(({ id }) => id !== quiz.id))
    } catch (error) {
      setFailure((error as ApiError).code)
    }
  }

  const newQuiz = (
    <button type="button" className="btn btn-primary" onClick={create} disabled={creating}>
      <Icon name="plus" />
      {t.dashboard.newQuiz}
    </button>
  )

  return (
    <>
      <div className="head">
        <h1>{t.pages.host}</h1>
        {newQuiz}
      </div>

      {failure && (
        <div className="alert banner-top" role="alert">
          <span className="mark" aria-hidden="true">
            !
          </span>
          <p>{t.errors[failure]}</p>
          {!list && (
            <button type="button" className="btn btn-secondary" onClick={retry}>
              {t.dashboard.retry}
            </button>
          )}
        </div>
      )}

      {!list && !failure && (
        <>
          <p className="sr" role="status">
            {t.dashboard.loading}
          </p>
          <ul className="quiz-grid" aria-hidden="true">
            {[0, 1, 2].map((n) => (
              <li key={n} className="card card-raised quiz-card skeleton" />
            ))}
          </ul>
        </>
      )}

      {list?.length === 0 && (
        <div className="empty-state">
          <h2>{t.dashboard.emptyTitle}</h2>
          <p>{t.dashboard.emptyText}</p>
          {newQuiz}
        </div>
      )}

      {!!list?.length && (
        <ul className="quiz-grid">
          {list.map((quiz) => (
            <li key={quiz.id} className="card card-raised quiz-card">
              <div>
                <div className="title-row">
                  <h2 className={quiz.title ? undefined : 'untitled'} title={quiz.title || undefined}>
                    {quiz.title || t.dashboard.untitled}
                  </h2>
                  {quiz.review === 'PENDING_REVIEW' && <span className="badge badge-accent">{t.dashboard.underReview}</span>}
                  {quiz.review === 'REJECTED' && <span className="badge badge-danger">{t.dashboard.rejected}</span>}
                </div>
                <p className="note-muted">
                  {`${t.dashboard.questions(quiz._count.questions)} · ${t.dashboard.updated(
                    new Date(quiz.updatedAt).toLocaleDateString(t.dashboard.dateLocale, { day: 'numeric', month: 'short', year: 'numeric' }),
                  )}`}
                </p>
              </div>
              <div className="card-actions">
                <Link className="btn btn-secondary" to={`/host/quizzes/${quiz.id}`}>
                  <Icon name="edit" />
                  {t.dashboard.edit}
                </Link>
                <button type="button" className="btn btn-ghost" onClick={() => setDoomed(quiz)}>
                  <Icon name="trash" />
                  {t.dashboard.delete}
                </button>
                <button type="button" className="btn btn-ghost live" aria-disabled="true" title={t.dashboard.comingSoon}>
                  <Icon name="play" />
                  {t.dashboard.startLive}
                  <span className="soon">{t.dashboard.soon}</span>
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {doomed && (
        <ConfirmDialog
          title={t.dashboard.deleteTitle}
          text={t.dashboard.deleteText(doomed.title || t.dashboard.untitled, doomed._count.questions)}
          cancel={t.dashboard.cancel}
          confirm={t.dashboard.deleteConfirm}
          onCancel={() => setDoomed(null)}
          onConfirm={() => remove(doomed)}
        />
      )}
    </>
  )
}
