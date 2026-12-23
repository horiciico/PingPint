import { QUIZ_LIMITS, type ErrorCode, type Quiz } from '@pingpint/shared'
import { useEffect, useState } from 'react'
import { Link, useBlocker, useParams } from 'react-router'
import type { ApiError } from '../api'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { useI18n } from '../i18n/context'
import type { Messages } from '../i18n/en'
import { Icon } from '../Icon'
import { quizzes } from '../quizzes/api'
import { fromQuiz, newQuestion, problemsOf, swap, toBody, type Draft, type DraftQuestion, type Problem } from '../quizzes/draft'
import { useUnsaved } from '../unsaved'

const TIMES = [10, 20, 30, 45, 60]
const POINT_CHOICES = [1000, 2000]

type Loaded = { state: 'loading' } | { state: 'failed'; code: ErrorCode } | { state: 'ready'; quiz: Quiz }

/** The choices, with the question's own value among them when it is not one of the usual. */
const withValue = (choices: number[], value: number) => [...new Set([...choices, value])].sort((a, b) => a - b)

const problemText = (t: Messages['editor'], problem: Problem) =>
  ({
    text: t.noQuestionText,
    few: t.fewAnswers,
    empty: problem.kind === 'empty' ? t.answersEmpty(problem.count) : '',
    correct: t.noCorrect,
  })[problem.kind]

// Design DS-012: docs/design/mocks/DS-012.quiz-editor.html
export function QuizEditor() {
  const { t } = useI18n()
  const { id } = useParams() as { id: string }
  const [loaded, setLoaded] = useState<Loaded>({ state: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    quizzes.get(id).then(
      (quiz) => setLoaded({ state: 'ready', quiz }),
      (error: ApiError) => setLoaded({ state: 'failed', code: error.code }),
    )
  }, [id, attempt])

  if (loaded.state === 'ready') return <Editing key={loaded.quiz.id} quiz={loaded.quiz} />
  return (
    <div className="plain">
      <h1>{t.pages.quiz}</h1>
      {loaded.state === 'loading' ? (
        <p role="status">{t.editor.loading}</p>
      ) : (
        <>
          <div className="alert" role="alert">
            <span className="mark" aria-hidden="true">
              !
            </span>
            <p>{t.errors[loaded.code]}</p>
          </div>
          <div className="actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setLoaded({ state: 'loading' })
                setAttempt((n) => n + 1)
              }}
            >
              {t.editor.retry}
            </button>
            <Link className="btn btn-ghost" to="/host">
              <Icon name="back" />
              {t.editor.back}
            </Link>
          </div>
        </>
      )}
    </div>
  )
}

function Editing({ quiz }: { quiz: Quiz }) {
  const { t } = useI18n()
  const e = t.editor
  const [draft, setDraft] = useState<Draft>(() => fromQuiz(quiz))
  /** What the server holds, as text, to tell whether anything changed. */
  const [held, setHeld] = useState(() => JSON.stringify(toBody(draft)))
  const [selected, setSelected] = useState(0)
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved'>('idle')
  const [failure, setFailure] = useState<ErrorCode | null>(null)
  /** From the first save on, the problems are written out. They only warn: a quiz is saved as it is (D-030). */
  const [warn, setWarn] = useState(false)
  /** The forbidden words the last save found (D-038): the quiz waits for an admin until they are gone. */
  const [flagged, setFlagged] = useState<string[]>([])
  /** Where the quiz stands with the admins (D-039): the reason an admin gave is kept while it waits again. */
  const [standing, setStanding] = useState({ review: quiz.review, reason: quiz.reviewReason })
  const [asking, setAsking] = useState(false)
  const [askFailure, setAskFailure] = useState<ErrorCode | null>(null)

  const dirty = JSON.stringify(toBody(draft)) !== held
  const unsaved = useUnsaved(dirty)
  const blocker = useBlocker(() => unsaved.current)

  useEffect(() => {
    if (!dirty) return
    const ask = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', ask)
    return () => window.removeEventListener('beforeunload', ask)
  }, [dirty])

  async function save() {
    setStatus('saving')
    setFailure(null)
    setFlagged([])
    setWarn(true)
    const body = toBody(draft)
    const sent = JSON.stringify(body)
    try {
      const saved = await quizzes.save(quiz.id, body)
      const fresh = fromQuiz(saved.quiz)
      // A rejected quiz is not "needing review" again: the notice about the admin's reason says it already.
      setFlagged(saved.quiz.review === 'PENDING_REVIEW' ? saved.flaggedWords : [])
      setStanding({ review: saved.quiz.review, reason: saved.quiz.reviewReason })
      setHeld(JSON.stringify(toBody(fresh)))
      // What the server kept (trimmed texts) replaces the draft, unless more was typed meanwhile.
      setDraft((current) => (JSON.stringify(toBody(current)) === sent ? fresh : current))
      setStatus('saved')
    } catch (error) {
      setFailure((error as ApiError).code)
      setStatus('idle')
    }
  }

  async function askAgain() {
    setAsking(true)
    setAskFailure(null)
    try {
      const { quiz: asked } = await quizzes.requestReview(quiz.id)
      setStanding({ review: asked.review, reason: asked.reviewReason })
    } catch (error) {
      setAskFailure((error as ApiError).code)
    }
    setAsking(false)
  }

  const count = draft.questions.length
  const at = Math.min(selected, count - 1)
  const question = draft.questions[at] as DraftQuestion | undefined

  const change = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }))
  const changeQuestion = (patch: Partial<DraftQuestion>) =>
    setDraft((d) => ({ ...d, questions: d.questions.map((q, i) => (i === at ? { ...q, ...patch } : q)) }))
  const changeOptions = (options: DraftQuestion['options']) => changeQuestion({ options })

  function move(delta: number) {
    setDraft((d) => ({ ...d, questions: swap(d.questions, at, at + delta) }))
    setSelected(at + delta)
  }

  const label = status === 'saving' ? e.saving : dirty ? e.unsaved : status === 'saved' ? e.saved : ''
  const problems = question ? problemsOf(question) : []

  return (
    <>
      <div className="editbar">
        <Link className="btn btn-ghost" to="/host">
          <Icon name="back" />
          {e.back}
        </Link>
        <div className="meta">
          <h1>{t.pages.quiz}</h1>
          <input
            className="input title"
            aria-label={e.title}
            placeholder={t.dashboard.untitled}
            maxLength={QUIZ_LIMITS.title}
            value={draft.title}
            onChange={(event) => change({ title: event.target.value })}
          />
          <input
            className="input desc"
            aria-label={e.description}
            placeholder={e.description}
            maxLength={QUIZ_LIMITS.description}
            value={draft.description}
            onChange={(event) => change({ description: event.target.value })}
          />
          {warn && !draft.title.trim() && <p className="note-warn">{e.noTitle}</p>}
        </div>
        <div className="save">
          <span className={dirty ? 'state state-dirty' : 'state'} role="status">
            {label}
          </span>
          <button type="button" className="btn btn-primary" onClick={save} disabled={status === 'saving'}>
            {e.save}
          </button>
        </div>
      </div>

      {failure && (
        <div className="alert banner-top" role="alert">
          <span className="mark" aria-hidden="true">
            !
          </span>
          <p>{t.errors[failure]}</p>
        </div>
      )}

      {standing.review === 'REJECTED' && (
        <div className="alert review review-rejected" role="status">
          <span className="mark" aria-hidden="true">
            !
          </span>
          <div className="alert-body">
            <b>{e.rejectedTitle}</b>
            <blockquote>{standing.reason}</blockquote>
            <p className="why">{e.rejectedWhy}</p>
            <div className="ask">
              <button type="button" className="btn btn-secondary" onClick={askAgain} disabled={asking}>
                {asking ? e.requesting : e.requestReview}
              </button>
              {askFailure && (
                <span className="err" role="alert">
                  {t.errors[askFailure]}
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {standing.review === 'PENDING_REVIEW' && standing.reason !== null && (
        <div className="alert alert-warn review" role="status">
          <span className="mark" aria-hidden="true">
            !
          </span>
          <div className="alert-body">
            <b>{e.requestedTitle}</b>
            <p className="why">{e.requestedText}</p>
          </div>
        </div>
      )}

      {flagged.length > 0 && (
        <div className="alert alert-warn review" role="status">
          <span className="mark" aria-hidden="true">
            !
          </span>
          <div className="alert-body">
            <b>{e.reviewTitle}</b>
            <p>{e.reviewWords}</p>
            <ul className="chips">
              {flagged.map((word) => (
                <li key={word} className="chip">
                  {word}
                </li>
              ))}
            </ul>
            <p className="why">{e.reviewWhy}</p>
          </div>
        </div>
      )}

      <div className="editor-cols">
        <aside className="qlist" aria-label={e.questions}>
          <h2>{e.questions}</h2>
          <ol>
            {draft.questions.map((q, i) => {
              const text = q.text.trim()
              return (
                <li key={q.key} className={i === at ? 'current' : undefined}>
                  <button type="button" className="pick" aria-current={i === at ? 'true' : undefined} onClick={() => setSelected(i)}>
                    <span className="n">{i + 1}</span>
                    <span className={text ? 'preview' : 'preview none'} title={text ? q.text : undefined}>
                      {text ? q.text : e.noText}
                    </span>
                    {problemsOf(q).length > 0 && (
                      <span className="bad" title={e.unfinishedMark}>
                        <span aria-hidden="true">!</span>
                        <span className="sr">{e.unfinishedMark}</span>
                      </span>
                    )}
                  </button>
                  {i === at && (
                    <div className="tools">
                      <button type="button" className="btn btn-ghost btn-icon" aria-label={e.moveUp(i + 1)} disabled={i === 0} onClick={() => move(-1)}>
                        <Icon name="up" />
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-icon"
                        aria-label={e.moveDown(i + 1)}
                        disabled={i === count - 1}
                        onClick={() => move(1)}
                      >
                        <Icon name="down" />
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-icon"
                        aria-label={e.deleteQuestion(i + 1)}
                        onClick={() => change({ questions: draft.questions.filter((_, j) => j !== i) })}
                      >
                        <Icon name="trash" />
                      </button>
                    </div>
                  )}
                </li>
              )
            })}
          </ol>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={count >= QUIZ_LIMITS.questions}
            onClick={() => {
              change({ questions: [...draft.questions, newQuestion()] })
              setSelected(count)
            }}
          >
            <Icon name="plus" />
            {e.addQuestion}
          </button>
          {count >= QUIZ_LIMITS.questions && <p className="hint">{e.maxQuestions}</p>}
        </aside>

        {question ? (
          <section className="card card-raised panel" aria-label={e.questionN(at + 1)}>
            {warn && problems.length > 0 && (
              <div className="alert alert-warn" role="status">
                <span className="mark" aria-hidden="true">
                  !
                </span>
                <div className="alert-body">
                  <b>{e.unfinished}</b>
                  <ul>
                    {problems.map((problem) => (
                      <li key={problem.kind}>{problemText(e, problem)}</li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
            <div className="field">
              <label htmlFor="question-text">{e.question}</label>
              <textarea
                id="question-text"
                className="input question-text"
                maxLength={QUIZ_LIMITS.questionText}
                aria-invalid={warn && !question.text.trim() ? true : undefined}
                value={question.text}
                onChange={(event) => changeQuestion({ text: event.target.value })}
              />
            </div>
            <div className="controls">
              <fieldset>
                <legend>{e.timeLimit}</legend>
                <div className="seg">
                  {withValue(TIMES, question.timeLimitSec).map((seconds) => (
                    <button
                      key={seconds}
                      type="button"
                      aria-pressed={seconds === question.timeLimitSec}
                      onClick={() => changeQuestion({ timeLimitSec: seconds })}
                    >
                      {e.secondsShort(seconds)}
                    </button>
                  ))}
                </div>
              </fieldset>
              <fieldset>
                <legend>{e.points}</legend>
                <div className="seg">
                  {withValue(POINT_CHOICES, question.points).map((points) => (
                    <button key={points} type="button" aria-pressed={points === question.points} onClick={() => changeQuestion({ points })}>
                      {points}
                    </button>
                  ))}
                </div>
              </fieldset>
            </div>
            <div role="radiogroup" aria-labelledby="answers-head">
              <p className="answers-head" id="answers-head">
                {e.answers}
              </p>
              <div className="answers-grid">
                {question.options.map((option, i) => (
                  <div key={i} className={option.isCorrect ? 'answer right' : 'answer'}>
                    <input
                      type="radio"
                      className="choice"
                      name={`correct-${question.key}`}
                      aria-label={e.correctN(i + 1)}
                      checked={option.isCorrect}
                      onChange={() => changeOptions(question.options.map((o, j) => ({ ...o, isCorrect: j === i })))}
                    />
                    <input
                      className="input"
                      aria-label={e.answerN(i + 1)}
                      placeholder={e.answerN(i + 1)}
                      maxLength={QUIZ_LIMITS.optionText}
                      aria-invalid={warn && !option.text.trim() ? true : undefined}
                      value={option.text}
                      onChange={(event) => changeOptions(question.options.map((o, j) => (j === i ? { ...o, text: event.target.value } : o)))}
                    />
                    <button
                      type="button"
                      className="btn btn-ghost btn-icon"
                      aria-label={e.removeAnswer(i + 1)}
                      disabled={question.options.length <= 2}
                      onClick={() => changeOptions(question.options.filter((_, j) => j !== i))}
                    >
                      <Icon name="x" />
                    </button>
                  </div>
                ))}
              </div>
              <div className="answers-foot">
                <button
                  type="button"
                  className="btn btn-ghost"
                  disabled={question.options.length >= QUIZ_LIMITS.options}
                  onClick={() => changeOptions([...question.options, { text: '', isCorrect: false }])}
                >
                  <Icon name="plus" />
                  {e.addAnswer}
                </button>
                <span className="hint">{e.answerRange}</span>
              </div>
            </div>
          </section>
        ) : (
          <div className="empty-state">
            <h2>{e.noQuestions}</h2>
            <p>{e.noQuestionsText}</p>
          </div>
        )}
      </div>

      {blocker.state === 'blocked' && (
        <ConfirmDialog
          title={t.unsaved.leaveTitle}
          text={t.unsaved.text}
          cancel={t.unsaved.keep}
          confirm={t.unsaved.leave}
          onCancel={() => blocker.reset()}
          onConfirm={() => blocker.proceed()}
        />
      )}
    </>
  )
}
