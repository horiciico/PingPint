import { useEffect, useId, useRef, type KeyboardEvent } from 'react'

interface Props {
  title: string
  text: string
  cancel: string
  confirm: string
  onCancel: () => void
  onConfirm: () => void
}

/**
 * Asks before something that cannot be undone (DESIGN.md). It starts on the safe button, keeps
 * the focus inside, closes on Escape and gives the focus back to where it was.
 */
export function ConfirmDialog({ title, text, cancel, confirm, onCancel, onConfirm }: Props) {
  const id = useId()
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const before = document.activeElement as HTMLElement
    box.current!.querySelector('button')!.focus()
    return () => before.focus()
  }, [])

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === 'Escape') return onCancel()
    if (event.key !== 'Tab') return
    const buttons = box.current!.querySelectorAll('button')
    const [first, last] = [buttons[0], buttons[buttons.length - 1]]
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
        <div className="dialog-actions">
          <button type="button" className="btn btn-secondary" onClick={onCancel}>
            {cancel}
          </button>
          <button type="button" className="btn btn-danger" onClick={onConfirm}>
            {confirm}
          </button>
        </div>
      </div>
    </div>
  )
}
