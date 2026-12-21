import { REASON_MAX, type ErrorCode } from '@pingpint/shared'
import { useCallback, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { adminApi } from '../admin/api'
import { useLoaded } from '../admin/useLoaded'
import type { ApiError } from '../api'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { LoadFailure } from '../components/LoadFailure'
import { useI18n } from '../i18n/context'
import { Icon } from '../Icon'

// Design DS-015 (docs/design/mocks/DS-015.admin-quiz.html) and DS-016 (the delete dialog). The only change an admin makes to a quiz is deleting it with a reason (D-034).
export function AdminQuiz() {
  const { t } = useI18n()
  const { id } = useParams() as { id: string }
  const load = useCallback(() => adminApi.quiz(id), [id])
  const { data, loading, failure, retry } = useLoaded(load)
  const navigate = useNavigate()
  /** The delete dialog: open or not, the reason typed so far, the call running, and what went wrong. */
  const [asking, setAsking] = useState(false)
  const [reason, setReason] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [deleteFailure, setDeleteFailure] = useState<ErrorCode | null>(null)

  function ask() {
    setReason('')
    setDeleteFailure(null)
    setAsking(true)
  }

  async function remove(ownerId: string) {
    setDeleting(true)
    setDeleteFailure(null)
    try {
      await adminApi.deleteQuiz(id, reason.trim())
      // The quiz is gone: back to the owner's list, which says so.
      navigate(`/admin/users/${ownerId}`, { state: { deleted: true } })
    } catch (error) {
      setDeleteFailure((error as ApiError).code)
      setDeleting(false)
    }
  }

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
            <div className="head-top">
              <h1 className={data.quiz.title ? undefined : 'untitled'}>{data.quiz.title || t.dashboard.untitled}</h1>
              <button type="button" className="btn btn-secondary btn-delete" onClick={ask}>
                <Icon name="trash" />
                {t.admin.deleteQuiz}
              </button>
            </div>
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

      {data && asking && (
        <ConfirmDialog
          title={t.admin.deleteTitle(data.quiz.title || t.dashboard.untitled)}
          text={t.admin.deleteText(data.owner.name, data.quiz.questions.length)}
          cancel={t.admin.cancel}
          confirm={t.admin.deleteQuiz}
          busy={deleting ? t.admin.deleting : undefined}
          error={deleteFailure ? t.errors[deleteFailure] : undefined}
          field={{
            label: t.admin.reasonLabel,
            placeholder: t.admin.reasonPlaceholder,
            max: REASON_MAX,
            value: reason,
            counter: t.admin.reasonCount(reason.length, REASON_MAX),
            onChange: setReason,
          }}
          onCancel={() => setAsking(false)}
          onConfirm={() => remove(data.owner.id)}
        />
      )}
    </>
  )
}
