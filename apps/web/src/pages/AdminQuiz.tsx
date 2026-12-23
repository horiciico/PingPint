import { REASON_MAX, type ErrorCode, type Quiz } from '@pingpint/shared'
import { useCallback, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { adminApi } from '../admin/api'
import { useRefreshPending } from '../admin/pending'
import { useLoaded } from '../admin/useLoaded'
import type { ApiError } from '../api'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { LoadFailure } from '../components/LoadFailure'
import { useI18n } from '../i18n/context'
import { Icon } from '../Icon'

// Design DS-015 (docs/design/mocks/DS-015.admin-quiz.html), DS-016 (the delete dialog) and DS-024 (deciding on a quiz in review, D-039).
// An admin never edits a quiz (D-034): the changes are deleting it with a reason, and approving or rejecting it when it waits for review.
export function AdminQuiz() {
  const { t } = useI18n()
  const { id } = useParams() as { id: string }
  const load = useCallback(() => adminApi.quiz(id), [id])
  const { data, setData, loading, failure, retry } = useLoaded(load)
  const navigate = useNavigate()
  const refreshPending = useRefreshPending()
  /** The delete dialog: open or not, the reason typed so far, the call running, and what went wrong. */
  const [asking, setAsking] = useState(false)
  const [reason, setReason] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [deleteFailure, setDeleteFailure] = useState<ErrorCode | null>(null)

  /** What the admin just did here (D-039): decided on the quiz, or found that another admin already had. */
  const [decided, setDecided] = useState<'approved' | 'rejected' | 'conflict' | null>(null)
  const [approving, setApproving] = useState(false)
  const [approveFailure, setApproveFailure] = useState<ErrorCode | null>(null)
  /** The reject dialog: open or not, the reason typed so far, the call running, and what went wrong. */
  const [rejecting, setRejecting] = useState(false)
  const [rejectReason, setRejectReason] = useState('')
  const [sendingReject, setSendingReject] = useState(false)
  const [rejectFailure, setRejectFailure] = useState<ErrorCode | null>(null)

  /** The answer of a decision, or the news that someone else decided first, in which case the quiz is read again. */
  function afterDecision(outcome: 'approved' | 'rejected', quiz: Quiz) {
    refreshPending()
    setData((current) => current && { ...current, quiz })
    setDecided(outcome)
  }
  function decidedElsewhere() {
    refreshPending()
    setDecided('conflict')
    retry()
  }

  async function approve() {
    setApproving(true)
    setApproveFailure(null)
    try {
      afterDecision('approved', await adminApi.decide(id, 'APPROVED'))
    } catch (error) {
      if ((error as ApiError).code === 'quiz_not_pending') decidedElsewhere()
      else setApproveFailure((error as ApiError).code)
    }
    setApproving(false)
  }

  function askReject() {
    setRejectReason('')
    setRejectFailure(null)
    setRejecting(true)
  }

  async function reject() {
    setSendingReject(true)
    setRejectFailure(null)
    try {
      afterDecision('rejected', await adminApi.decide(id, 'REJECTED', rejectReason.trim()))
      setRejecting(false)
    } catch (error) {
      if ((error as ApiError).code === 'quiz_not_pending') {
        setRejecting(false)
        decidedElsewhere()
      } else setRejectFailure((error as ApiError).code)
    }
    setSendingReject(false)
  }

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
      <Link className="back" to={data ? `/admin/users/${data.owner.id}` : '/admin/users'}>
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
              {data.quiz.review === 'PENDING_REVIEW' && <span className="badge badge-accent">{t.admin.statusWaiting}</span>}
              {data.quiz.review === 'REJECTED' && <span className="badge badge-danger">{t.admin.statusRejected}</span>}
              {decided === 'approved' && <span className="badge badge-ok">{t.admin.statusApproved}</span>}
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

          {data.quiz.review === 'REJECTED' && data.quiz.reviewReason && (
            <p className="why-rejected">
              <b>{t.admin.rejectedReason}</b> {data.quiz.reviewReason}
            </p>
          )}

          {decided === 'approved' && (
            <div className="alert alert-ok decided" role="status">
              <span className="mark" aria-hidden="true">
                <Icon name="check" />
              </span>
              <p>{t.admin.approved}</p>
            </div>
          )}
          {decided === 'rejected' && (
            <div className="alert decided" role="status">
              <span className="mark" aria-hidden="true">
                <Icon name="check" />
              </span>
              <p>{t.admin.rejected(data.owner.name)}</p>
            </div>
          )}
          {decided === 'conflict' && (
            <div className="alert alert-warn decided" role="alert">
              <span className="mark" aria-hidden="true">
                !
              </span>
              <p>{t.admin.alreadyDecided}</p>
            </div>
          )}

          {data.quiz.review === 'PENDING_REVIEW' && (
            <section className="card panel-review" aria-labelledby="review-title">
              <div>
                <h2 id="review-title">{t.admin.decideTitle}</h2>
                <p>{t.admin.decideWords}</p>
                <ul className="chips">
                  {data.words.map((word) => (
                    <li key={word} className="chip">
                      {word}
                    </li>
                  ))}
                </ul>
                {approveFailure && (
                  <div className="alert banner-top" role="alert">
                    <span className="mark" aria-hidden="true">
                      !
                    </span>
                    <p>{t.errors[approveFailure]}</p>
                  </div>
                )}
              </div>
              <div className="review-actions">
                <button type="button" className="btn btn-primary" onClick={approve} disabled={approving}>
                  <Icon name="check" />
                  {approving ? t.admin.approving : t.admin.approve}
                </button>
                <button type="button" className="btn btn-secondary btn-delete" onClick={askReject} disabled={approving}>
                  {t.admin.reject}
                </button>
              </div>
            </section>
          )}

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

      {data && rejecting && (
        <ConfirmDialog
          title={t.admin.rejectTitle(data.quiz.title || t.dashboard.untitled)}
          text={t.admin.rejectText(data.owner.name)}
          cancel={t.admin.cancel}
          confirm={t.admin.rejectConfirm}
          busy={sendingReject ? t.admin.rejecting : undefined}
          error={rejectFailure ? t.errors[rejectFailure] : undefined}
          field={{
            label: t.admin.reasonLabel,
            placeholder: t.admin.rejectPlaceholder,
            max: REASON_MAX,
            value: rejectReason,
            counter: t.admin.reasonCount(rejectReason.length, REASON_MAX),
            onChange: setRejectReason,
          }}
          onCancel={() => setRejecting(false)}
          onConfirm={reject}
        />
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
