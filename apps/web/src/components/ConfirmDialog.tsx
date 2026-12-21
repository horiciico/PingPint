import { useEffect, useId, useRef, type KeyboardEvent, type ReactNode } from 'react'

/** A required reason, typed in the dialog (DS-016). */
interface Field {
  label: string
  placeholder: string
  max: number
  value: string
  /** "12 / 255", already written in the language on screen. */
  counter: string
  onChange: (value: string) => void
}

interface Props {
  title: string
  text: string
  cancel: string
  confirm: string
  onCancel: () => void
  onConfirm: () => void
  /** Asks for a reason: the confirm button stays off until there is one. */
  field?: Field
  /** Choices shown above the reason (a group of radio buttons). */
  children?: ReactNode
  /** What went wrong the last time, shown in the dialog. */
  error?: string
  /** The confirm label while the work runs: the buttons lock and Escape does nothing. */
  busy?: string
}

/**
 * Asks before something that cannot be undone (DESIGN.md). It starts on the safe button (or the
 * reason box), keeps the focus inside, closes on Escape and gives the focus back to where it was.
 */
export function ConfirmDialog({ title, text, cancel, confirm, onCancel, onConfirm, field, error, busy, children }: Props) {
  const id = useId()
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const before = document.activeElement as HTMLElement
    box.current!.querySelector<HTMLElement>('textarea, button')!.focus()
    return () => before.focus()
  }, [])

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === 'Escape') return busy ? undefined : onCancel()
    if (event.key !== 'Tab') return
    const items = box.current!.querySelectorAll<HTMLElement>('textarea, button:not(:disabled), input[type=radio]:checked:not(:disabled)')
    const [first, last] = [items[0], items[items.length - 1]]
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first.focus()
    }
  }

  return (
    <div className="modal" onKeyDown={onKeyDown}>
      <div ref={box} className="card card-raised dialog" role="dialog" aria-modal="true" aria-labelledby={id}>
        <h2 id={id}>{title}</h2>
        <p>{text}</p>
        {children}
        {field && (
          <div className="field">
            <label htmlFor={`${id}-reason`}>{field.label}</label>
            <textarea
              id={`${id}-reason`}
              className="input reason"
              value={field.value}
              maxLength={field.max}
              placeholder={field.placeholder}
              readOnly={Boolean(busy)}
              onChange={(event) => field.onChange(event.target.value)}
            />
            <div className={`count${field.value.length >= field.max ? ' max' : ''}`} aria-live="polite">
              {field.counter}
            </div>
          </div>
        )}
        {error && (
          <div className="alert" role="alert">
            <span className="mark" aria-hidden="true">
              !
            </span>
            <p>{error}</p>
          </div>
        )}
        <div className="dialog-actions">
          <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={Boolean(busy)}>
            {cancel}
          </button>
          <button
            type="button"
            className="btn btn-danger"
            onClick={onConfirm}
            disabled={Boolean(busy) || (field !== undefined && !field.value.trim())}
          >
            {busy ?? confirm}
          </button>
        </div>
      </div>
    </div>
  )
}
