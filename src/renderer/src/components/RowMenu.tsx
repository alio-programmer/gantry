import { useEffect, useRef } from 'react'
import {
  FolderOpen,
  Pencil,
  ScrollText,
  Trash2,
  ArrowUpRight
} from 'lucide-react'
import type { Project, Runtime } from '@shared/types'
import { cn } from './ui'

export interface RowMenuState {
  project: Project
  x: number
  y: number
}

export function rowMenuPosition(anchor: DOMRect): { x: number; y: number } {
  const width = 186
  const height = 204
  const margin = 8
  let x = anchor.right - width
  x = Math.min(Math.max(x, margin), window.innerWidth - width - margin)
  let y = anchor.bottom + 5
  if (y + height > window.innerHeight - margin) {
    y = Math.max(margin, anchor.top - height - 5)
  }
  return { x, y }
}

export function RowMenu({
  state,
  runtime,
  onClose,
  onOpen,
  onLogs,
  onEdit,
  onReveal,
  onRemove
}: {
  state: RowMenuState
  runtime?: Runtime
  onClose: () => void
  onOpen: () => void
  onLogs: () => void
  onEdit: () => void
  onReveal: () => void
  onRemove: () => void
}) {
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    const first = menuRef.current?.querySelector<HTMLButtonElement>('button[role="menuitem"]')
    first?.focus()
    return () => {
      if (previous && document.contains(previous)) previous.focus()
    }
  }, [])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        onClose()
        return
      }
      const items = [
        ...(menuRef.current?.querySelectorAll<HTMLButtonElement>('button[role="menuitem"]') ?? [])
      ]
      if (!items.length) return
      if (event.key === 'Tab') {
        event.preventDefault()
        const index = items.indexOf(document.activeElement as HTMLButtonElement)
        const next = event.shiftKey
          ? (index - 1 + items.length) % items.length
          : (index + 1) % items.length
        items[next]?.focus()
        return
      }
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
      event.preventDefault()
      const index = items.indexOf(document.activeElement as HTMLButtonElement)
      const next =
        event.key === 'ArrowDown'
          ? (index + 1 + items.length) % items.length
          : (index - 1 + items.length) % items.length
      items[next]?.focus()
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [onClose])

  const canOpen = runtime?.status === 'running' && Boolean(state.project.url)

  const itemClass =
    'flex w-full items-center gap-2.5 rounded-ctl px-2 py-[7px] text-left text-[12px] text-fg transition-colors hover:bg-wash focus:bg-wash-strong focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-[-2px]'

  return (
    <>
      <div className="fixed inset-0 z-40" onMouseDown={onClose} aria-hidden="true" />
      <div
        ref={menuRef}
        role="menu"
        aria-label={`Actions for ${state.project.name}`}
        className="menu-enter fixed z-50 w-[186px] rounded-pop border border-rule-strong bg-elevated p-1"
        style={{ left: state.x, top: state.y }}
      >
        <div className="t-micro truncate px-2 pb-1.5 pt-1 text-fg-3">
          {state.project.name}
        </div>
        {canOpen ? (
          <button role="menuitem" className={itemClass} onClick={onOpen}>
            <ArrowUpRight size={12.5} strokeWidth={1.8} className="text-accent" />
            Open localhost
          </button>
        ) : null}
        <button role="menuitem" className={itemClass} onClick={onLogs}>
          <ScrollText size={12.5} strokeWidth={1.7} className="text-fg-2" />
          View logs
        </button>
        <button role="menuitem" className={itemClass} onClick={onEdit}>
          <Pencil size={12.5} strokeWidth={1.7} className="text-fg-2" />
          Edit project
        </button>
        <button role="menuitem" className={itemClass} onClick={onReveal}>
          <FolderOpen size={12.5} strokeWidth={1.7} className="text-fg-2" />
          Reveal folder
        </button>
        <div className="my-1 h-px bg-rule" />
        <button
          role="menuitem"
          className={cn(itemClass, 'text-fault hover:bg-fault/10 focus:bg-fault/10')}
          onClick={onRemove}
        >
          <Trash2 size={12.5} strokeWidth={1.7} />
          Remove project…
        </button>
      </div>
    </>
  )
}
