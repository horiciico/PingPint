import { normalizeWord, type ErrorCode, type ForbiddenWord } from '@pingpint/shared'
import { useCallback, useId, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { adminApi } from '../admin/api'
import { useLoaded } from '../admin/useLoaded'
import type { ApiError } from '../api'
import { LoadFailure } from '../components/LoadFailure'
import { useI18n } from '../i18n/context'
import { Icon } from '../Icon'

// Design DS-020: docs/design/mocks/DS-020.admin-words.html
export function AdminWords() {
  const { t } = useI18n()
  const errorId = useId()
  const { data, setData, loading, failure, retry } = useLoaded(useCallback(() => adminApi.words(), []))
  const [text, setText] = useState('')
  const [query, setQuery] = useState('')
  const [sending, setSending] = useState(false)
  /** Why the word typed was refused, shown under the box. */
  const [refused, setRefused] = useState<ErrorCode | null>(null)
  /** What went wrong removing a word, and the note after a change that went through. */
  const [removeFailure, setRemoveFailure] = useState<ErrorCode | null>(null)
  const [note, setNote] = useState<'wordAdded' | 'wordRemoved' | null>(null)

  const find = normalizeWord(query)
  const shown = data?.filter(({ word }) => word.includes(find)) ?? []

  function typed(value: string) {
    setText(value)
    setRefused(null)
    setNote(null)
  }

  async function add(event: FormEvent) {
    event.preventDefault()
    if (!text.trim() || sending) return
    setSending(true)
    setRefused(null)
    setRemoveFailure(null)
    setNote(null)
    try {
      const word = await adminApi.addWord(text.trim())
      setData((current) => current && [...current, word].sort((a, b) => (a.word < b.word ? -1 : 1)))
      setText('')
      setNote('wordAdded')
    } catch (error) {
      const failed = error as ApiError
      setRefused(failed.errors.word ?? failed.code)
    }
    setSending(false)
  }

  async function remove({ id }: ForbiddenWord) {
    setRemoveFailure(null)
    setNote(null)
    try {
      await adminApi.removeWord(id)
      setData((current) => current && current.filter((word) => word.id !== id))
      setNote('wordRemoved')
    } catch (error) {
      setRemoveFailure((error as ApiError).code)
    }
  }

  const empty = data?.length === 0

  return (
    <>
      <Link className="back" to="/admin/users">
        <Icon name="back" />
        {t.admin.backToUsers}
      </Link>
      <div className="page-head words-head">
        <h1>{t.admin.wordsTitle}</h1>
        {data && <span className="note-muted">{t.admin.wordsCount(data.length)}</span>}
      </div>
      <p className="lead">{t.admin.wordsLead}</p>

      <form className="add-word" onSubmit={add}>
        <div className="field">
          <label htmlFor="new-word">{t.admin.wordNew}</label>
          <input
            id="new-word"
            className="input"
            value={text}
            maxLength={40}
            autoComplete="off"
            placeholder={t.admin.wordPlaceholder}
            aria-invalid={refused ? true : undefined}
            aria-describedby={refused ? errorId : undefined}
            onChange={(event) => typed(event.target.value)}
          />
          {refused && (
            <span id={errorId} className="field-error" role="alert">
              {t.errors[refused]}
            </span>
          )}
        </div>
        <button type="submit" className="btn btn-primary" disabled={!text.trim() || sending}>
          {t.admin.wordAdd}
        </button>
      </form>

      {note && (
        <div className="alert alert-ok banner-top" role="status">
          <span className="mark" aria-hidden="true">
            <Icon name="check" />
          </span>
          <p>{t.admin[note]}</p>
        </div>
      )}
      {removeFailure && (
        <div className="alert banner-top" role="alert">
          <span className="mark" aria-hidden="true">
            !
          </span>
          <p>{t.errors[removeFailure]}</p>
        </div>
      )}

      {failure && <LoadFailure code={failure} onRetry={retry} />}

      {loading && !data && (
        <>
          <p className="sr" role="status">
            {t.admin.wordsLoading}
          </p>
          <div className="card card-raised skeleton user-skeleton" aria-hidden="true" />
        </>
      )}

      {empty && (
        <div className="empty-state">
          <h2>{t.admin.wordsEmptyTitle}</h2>
          <p>{t.admin.wordsEmptyText}</p>
        </div>
      )}

      {data && !empty && (
        <>
          <div className="find-word field">
            <label htmlFor="find-word">{t.admin.wordSearch}</label>
            <input
              id="find-word"
              type="search"
              className="input"
              value={query}
              autoComplete="off"
              placeholder={t.admin.wordSearchPlaceholder}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
          <p className="note-muted word-counts">{find ? t.admin.wordsFiltered(shown.length, data.length) : t.admin.wordsSorted(data.length)}</p>
          {shown.length === 0 ? (
            <div className="empty-state">
              <h2>{t.admin.wordsNoneTitle(query.trim())}</h2>
              <p>{t.admin.wordsNoneText}</p>
            </div>
          ) : (
            <ul className="words">
              {shown.map((entry) => (
                <li key={entry.id}>
                  <span className="w">{entry.word}</span>
                  <button type="button" className="btn btn-secondary btn-delete" aria-label={t.admin.wordRemoveLabel(entry.word)} onClick={() => remove(entry)}>
                    {t.admin.wordRemove}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </>
  )
}
