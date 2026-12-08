import { useEffect } from 'react'
import { AlertTriangle, ArrowUpRight, Check, Info, X } from 'lucide-react'
import type { ToastPayload } from '@shared/types'
import { cn, IconButton } from './ui'

export interface ToastAction {
  label: string
  onClick: () => void
}

export interface ToastItem extends ToastPayload {
  id: number
  action?: ToastAction
}

function Toast({
  toast,
  onDismiss
}: {
  toast: ToastItem
  onDismiss: (id: number) => void
}) {
  const duration = toast.kind === 'error' ? 7000 : 4500

  useEffect(() => {
    const timer = setTimeout(() => onDismiss(toast.id), duration)
    return () => clearTimeout(timer)
  }, [duration, onDismiss, toast.id])

  const Icon = toast.kind === 'error' ? AlertTriangle : toast.kind === 'success' ? Check : Info
  const tone =
    toast.kind === 'error' ? 'text-fault' : toast.kind === 'success' ? 'text-live' : 'text-accent'

  return (
    <div
      role={toast.kind === 'error' ? 'alert' : 'status'}
      className="toast-enter pointer-events-auto flex items-start gap-2.5 rounded-pop border border-rule-strong bg-elevated px-2.5 py-2"
    >
      <Icon size={14} strokeWidth={1.9} className={cn('mt-[2px] shrink-0', tone)} />
      <div className="min-w-0 flex-1">
        <div className="truncate text-[12px] font-medium leading-[1.35] text-fg">
          {toast.message}
        </div>
        {toast.detail ? (
          <div className="mt-0.5 line-clamp-1 text-[11px] leading-[1.4] text-fg-2">
            {toast.detail}
          </div>
        ) : null}
      </div>
      {toast.action ? (
        <button
          type="button"
          onClick={() => {
            toast.action?.onClick()
            onDismiss(toast.id)
          }}
          className="inline-flex h-[24px] shrink-0 items-center gap-1 rounded-ctl border border-accent/40 px-2 text-[11px] font-semibold text-accent transition-colors hover:bg-accent/10"
        >
          {toast.action.label}
          <ArrowUpRight size={10} strokeWidth={2.2} />
        </button>
      ) : null}
      <IconButton
        label="Dismiss notification"
        onClick={() => onDismiss(toast.id)}
        size="sm"
        className="-mr-1 -mt-0.5"
      >
        <X size={11} strokeWidth={1.8} />
      </IconButton>
    </div>
  )
}

export function Toasts({
  toasts,
  bottom,
  onDismiss
}: {
  toasts: ToastItem[]
  bottom: number
  onDismiss: (id: number) => void
}) {
  return (
    <div
      className="pointer-events-none absolute inset-x-[12px] z-30 flex flex-col gap-2"
      style={{ bottom }}
      aria-live="polite"
      aria-atomic="false"
    >
      {toasts.map((toast) => (
        <Toast key={toast.id} toast={toast} onDismiss={onDismiss} />
      ))}
    </div>
  )
}
