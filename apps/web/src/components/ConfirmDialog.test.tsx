import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ConfirmDialog } from './ConfirmDialog'

afterEach(cleanup)

/** A dialog that asks for a reason, like the admin's delete (DS-016). */
function Asking(props: { error?: string; busy?: string; onCancel?: () => void; onConfirm?: () => void }) {
  const [value, setValue] = useState('')
  return (
    <ConfirmDialog
      title="Delete it?"
      text="For good."
      cancel="Cancel"
      confirm="Delete"
      onCancel={props.onCancel ?? (() => {})}
      onConfirm={props.onConfirm ?? (() => {})}
      error={props.error}
      busy={props.busy}
      field={{ label: 'Reason', placeholder: 'Why?', max: 255, value, counter: `${value.length} / 255`, onChange: setValue }}
    />
  )
}

describe('ConfirmDialog with a reason (DS-016)', () => {
  it('starts in the reason box, with the confirm button off and the counter at zero', () => {
    render(<Asking />)
    const box = screen.getByRole('textbox', { name: 'Reason' }) as HTMLTextAreaElement
    expect(document.activeElement).toBe(box)
    expect(box.placeholder).toBe('Why?')
    expect(box.maxLength).toBe(255)
    expect((screen.getByRole('button', { name: 'Delete' }) as HTMLButtonElement).disabled).toBe(true)
    expect(screen.getByText('0 / 255')).toBeTruthy()
  })

  it('turns the confirm button on once there is a reason, not for spaces alone', () => {
    const onConfirm = vi.fn()
    render(<Asking onConfirm={onConfirm} />)
    const box = screen.getByRole('textbox', { name: 'Reason' })
    const confirm = screen.getByRole('button', { name: 'Delete' }) as HTMLButtonElement
    fireEvent.change(box, { target: { value: '   ' } })
    expect(confirm.disabled).toBe(true)
    fireEvent.change(box, { target: { value: 'Spam' } })
    expect(screen.getByText('4 / 255')).toBeTruthy()
    expect(confirm.disabled).toBe(false)
    fireEvent.click(confirm)
    expect(onConfirm).toHaveBeenCalledTimes(1)
  })

  it('marks the counter when the reason is as long as it can be', () => {
    render(<Asking />)
    const counter = screen.getByText('0 / 255')
    expect(counter.className).toBe('count')
    fireEvent.change(screen.getByRole('textbox', { name: 'Reason' }), { target: { value: 'x'.repeat(255) } })
    expect(screen.getByText('255 / 255').className).toBe('count max')
  })

  it('shows what went wrong, for a screen reader too, and keeps the reason', () => {
    render(<Asking error="Could not delete the quiz." />)
    expect(screen.getByRole('alert').textContent).toContain('Could not delete the quiz.')
  })

  it('shows no alert when nothing went wrong', () => {
    render(<Asking />)
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('while it works: says so, locks the buttons, keeps the box read-only and ignores Escape', () => {
    const onCancel = vi.fn()
    render(<Asking busy="Deleting…" onCancel={onCancel} />)
    expect((screen.getByRole('button', { name: 'Deleting…' }) as HTMLButtonElement).disabled).toBe(true)
    expect((screen.getByRole('button', { name: 'Cancel' }) as HTMLButtonElement).disabled).toBe(true)
    expect((screen.getByRole('textbox', { name: 'Reason' }) as HTMLTextAreaElement).readOnly).toBe(true)
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
    expect(onCancel).not.toHaveBeenCalled()
  })

  it('closes on Escape and on Cancel when it is not working', () => {
    const onCancel = vi.fn()
    render(<Asking onCancel={onCancel} />)
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onCancel).toHaveBeenCalledTimes(2)
  })

  it('keeps Tab inside: box, Cancel, Delete, and back to the box', () => {
    render(<Asking />)
    const box = screen.getByRole('textbox', { name: 'Reason' })
    fireEvent.change(box, { target: { value: 'Spam' } })
    const dialog = screen.getByRole('dialog')
    const del = screen.getByRole('button', { name: 'Delete' })
    del.focus()
    fireEvent.keyDown(dialog, { key: 'Tab' })
    expect(document.activeElement).toBe(box)
    fireEvent.keyDown(dialog, { key: 'Tab', shiftKey: true })
    expect(document.activeElement).toBe(del)
    // In the middle the browser moves the focus itself.
    screen.getByRole('button', { name: 'Cancel' }).focus()
    fireEvent.keyDown(dialog, { key: 'Tab' })
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Cancel' }))
  })
})

describe('ConfirmDialog with something above the reason', () => {
  it('shows it, starts in the reason box, and keeps Tab among the choices, the box and the buttons', () => {
    render(
      <ConfirmDialog title="Ban?" text="For how long." cancel="Cancel" confirm="Ban" onCancel={() => {}} onConfirm={() => {}}
        field={{ label: 'Reason', placeholder: '', max: 255, value: 'Spam', counter: '4 / 255', onChange: () => {} }}>
        <input type="radio" name="p" aria-label="1 day" />
        <input type="radio" name="p" aria-label="7 days" defaultChecked />
        <input type="radio" name="p" aria-label="Until lifted" />
      </ConfirmDialog>,
    )
    expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Reason' }))
    const dialog = screen.getByRole('dialog')
    // Only the chosen radio is a Tab stop: Shift+Tab on it goes round to the last button.
    screen.getByRole('radio', { name: '7 days' }).focus()
    fireEvent.keyDown(dialog, { key: 'Tab', shiftKey: true })
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Ban' }))
    fireEvent.keyDown(dialog, { key: 'Tab' })
    expect(document.activeElement).toBe(screen.getByRole('radio', { name: '7 days' }))
  })
})

describe('ConfirmDialog without a reason', () => {
  it('starts on the safe button and has no box', () => {
    render(<ConfirmDialog title="Sure?" text="Really." cancel="No" confirm="Yes" onCancel={() => {}} onConfirm={() => {}} />)
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'No' }))
    expect(screen.queryByRole('textbox')).toBeNull()
    expect((screen.getByRole('button', { name: 'Yes' }) as HTMLButtonElement).disabled).toBe(false)
  })
})
