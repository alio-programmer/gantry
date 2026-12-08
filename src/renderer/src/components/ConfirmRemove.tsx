import { useEffect, useRef } from 'react'
import type { Project } from '@shared/types'
import { Spinner } from './ui'

export function ConfirmRemove({
  project,
  removing,
  onCancel,
  onConfirm
}: {
  project: Project
  removing: boolean
  onCancel: () => void
  onConfirm: () => void
}) {
  const cancelRef = useRef<HTMLButtonElement>(null)
  const dialogRef = useRef<HTMLDivElement>(null)
  const onCancelRef = useRef(onCancel)
  onCancelRef.current = onCancel

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    cancelRef.current?.focus()
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        onCancelRef.current()
        return
      }
      if (event.key !== 'Tab') return
      const focusable = [
        ...(dialogRef.current?.querySelectorAll<HTMLButtonElement>('button:not([disabled])') ?? [])
      ]
      if (!focusable.length) return
      event.preventDefault()
      const index = focusable.indexOf(document.activeElement as HTMLButtonElement)
      const next = event.shiftKey
        ? (index - 1 + focusable.length) % focusable.length
        : (index + 1) % focusable.length
      focusable[next]?.focus()
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => {
      window.removeEventListener('keydown', onKeyDown, true)
      if (previous && document.contains(previous)) previous.focus()
    }
  }, [])

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--scrim)] p-5">
      <div
        ref={dialogRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="remove-title"
        aria-describedby="remove-copy"
        className="w-full max-w-[318px] rounded-pop border border-rule-strong bg-elevated p-4"
      >
        <div id="remove-title" className="t-title text-fg">
          Remove {project.name}?
        </div>
        <div id="remove-copy" className="mt-2 text-[12px] leading-[1.55] text-fg-2">
          This takes the project off the board and stops it if it is running. The project folder
          and its files are untouched.
        </div>
        <div className="mt-4 flex items-center justify-end gap-1.5">
          <button
            ref={cancelRef}
            type="button"
            onClick={onCancel}
            disabled={removing}
            className="inline-flex h-[30px] items-center rounded-ctl px-3 text-[12px] font-medium text-fg-2 transition-colors hover:bg-wash hover:text-fg disabled:opacity-40"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={removing}
            className="btn-danger inline-flex h-[30px] items-center gap-1.5 rounded-ctl px-3 text-[12px] font-semibold disabled:opacity-50"
          >
            {removing ? <Spinner size={12} /> : null}
            Remove
          </button>
        </div>
      </div>
    </div>
  )
}
