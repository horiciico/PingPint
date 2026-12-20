import { useCallback } from 'react'
import { Link, useParams } from 'react-router'
import { adminApi } from '../admin/api'
import { useLoaded } from '../admin/useLoaded'
import { LoadFailure } from '../components/LoadFailure'
import { useI18n } from '../i18n/context'
import { Icon } from '../Icon'

// Design DS-015: docs/design/mocks/DS-015.admin-quiz.html. Nothing here changes a quiz (D-034).
export function AdminQuiz() {
  const { t } = useI18n()
  const { id } = useParams() as { id: string }
  const load = useCallback(() => adminApi.quiz(id), [id])
  const { data, loading, failure, retry } = useLoaded(load)

  const date = (iso: string) =>
    new Date(iso).toLocaleDateString(t.dashboard.dateLocale, { day: 'numeric', month: 'short', year: 'numeric' })

  return (
    <>
      <Link className="back" to={data ? `/admin/users/${data.owner.id}` : '/admin'}>
        <Icon name="back" />
        {data ? data.owner.name : t.admin.backToUsers}
      </Link>

      {failure && <LoadFailure code={failure} onRetry={retry} />}

      {loading && !data && (
        <>
          <p className="sr" role="status">
            {t.admin.loadingQuiz}
          </p>
          <div className="card card-raised skeleton user-skeleton" aria-hidden="true" />
        </>
      )}

      {data && (
        <>
          <div className="page-head">
            <h1 className={data.quiz.title ? undefined : 'untitled'}>{data.quiz.title || t.dashboard.untitled}</h1>
            {data.quiz.description && <p className="desc">{data.quiz.description}</p>}
            <div className="facts">
              <span>{t.admin.by(data.owner.name)}</span>
              <span>{t.dashboard.questions(data.quiz.questions.length)}</span>
              <span>{t.admin.created(date(data.quiz.createdAt))}</span>
              <span>{t.dashboard.updated(date(data.quiz.updatedAt))}</span>
            </div>
            <p className="read-only">
              <Icon name="eye" />
              {t.admin.readOnly}
            </p>
          </div>

          {data.quiz.questions.length === 0 ? (
            <p className="note-muted">{t.admin.noQuestions}</p>
          ) : (
            <ol className="question-list">
              {data.quiz.questions.map((question, index) => (
                <li key={question.id} className="card card-raised question-card">
                  <div className="question-top">
                    <span className="note-muted">{t.admin.questionOf(index + 1, data.quiz.questions.length)}</span>
                    <span className="chips">
                      <span className="badge">{t.seconds(question.timeLimitSec)}</span>
                      <span className="badge">{t.admin.points(question.points)}</span>
                    </span>
                  </div>
                  <h3 className={question.text ? undefined : 'untitled'}>{question.text || t.admin.noQuestionText}</h3>
                  {question.options.length === 0 ? (
                    <p className="note-muted">{t.admin.noAnswers}</p>
                  ) : (
                    <ul className="answer-list">
                      {question.options.map((option) => (
                        <li key={option.id} className={option.isCorrect ? 'correct' : undefined}>
                          <span className="txt">{option.text}</span>
                          {option.isCorrect && (
                            <span className="tick">
                              <Icon name="check" />
                              {t.admin.correct}
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ol>
          )}
        </>
      )}
    </>
  )
}
