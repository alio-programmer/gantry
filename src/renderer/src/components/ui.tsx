import {
  forwardRef,
  type ButtonHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes
} from 'react'
import { ChevronDown, ChevronLeft, Loader2 } from 'lucide-react'
import clsx, { type ClassValue } from 'clsx'

export function cn(...values: ClassValue[]): string {
  return clsx(values)
}

export function Spinner({ className, size = 13 }: { className?: string; size?: number }) {
  return <Loader2 size={size} className={cn('animate-spin', className)} aria-hidden="true" />
}

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string
  tone?: 'default' | 'danger' | 'accent'
  size?: 'sm' | 'md'
  outlined?: boolean
}

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  {
    label,
    tone = 'default',
    size = 'md',
    outlined = false,
    className,
    children,
    title,
    ...props
  },
  ref
) {
  return (
    <button
      ref={ref}
      type="button"
      aria-label={label}
      title={title ?? label}
      className={cn(
        'app-no-drag inline-flex shrink-0 items-center justify-center rounded-ctl border transition-colors duration-100',
        size === 'md' ? 'h-[28px] w-[28px]' : 'h-[24px] w-[24px]',
        outlined ? 'border-rule-strong' : 'border-transparent',
        tone === 'danger'
          ? 'text-fg-2 hover:border-fault/45 hover:bg-fault/10 hover:text-fault'
          : tone === 'accent'
            ? 'text-accent hover:bg-accent/10'
            : 'text-fg-2 hover:bg-wash hover:text-fg',
        'disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-fg-2',
        className
      )}
      {...props}
    >
      {children}
    </button>
  )
})

export function GhostButton({
  className,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={cn(
        'app-no-drag inline-flex h-[30px] items-center justify-center gap-1.5 rounded-ctl border border-transparent px-2.5 text-[12px] font-medium text-fg-2 transition-colors hover:bg-wash hover:text-fg disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-fg-2',
        className
      )}
      {...props}
    >
      {children}
    </button>
  )
}

export function PrimaryButton({
  className,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={cn(
        'app-no-drag btn-primary inline-flex h-[32px] items-center justify-center gap-1.5 rounded-ctl px-3.5 text-[12px] font-semibold',
        className
      )}
      {...props}
    >
      {children}
    </button>
  )
}

export function SwitchVisual({ checked, className }: { checked: boolean; className?: string }) {
  return <span aria-hidden="true" data-on={checked} className={cn('switch', className)} />
}

export function ToggleRow({
  label,
  description,
  checked,
  onChange,
  disabled,
  note
}: {
  label: string
  description: string
  checked: boolean
  onChange: (checked: boolean) => void
  disabled?: boolean
  note?: string
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="flex w-full items-start justify-between gap-4 py-3 text-left transition-opacity disabled:opacity-45"
    >
      <div className="min-w-0">
        <div className="text-[12.5px] font-medium leading-5 text-fg">{label}</div>
        <div className="mt-0.5 text-[11px] leading-[1.5] text-fg-2">{description}</div>
        {note ? <div className="mt-1 text-[10.5px] text-fg-3">{note}</div> : null}
      </div>
      <SwitchVisual checked={checked} className="mt-0.5" />
    </button>
  )
}

export function SectionLabel({ children }: { children: ReactNode }) {
  return <div className="t-micro text-fg-3">{children}</div>
}

export function Kbd({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex h-[20px] min-w-[20px] items-center justify-center rounded-ctl border border-rule-strong bg-well px-1.5 font-display text-[11px] font-semibold tracking-[0.06em] text-fg-2">
      {children}
    </span>
  )
}

export function Field({
  label,
  htmlFor,
  error,
  hint,
  children,
  className
}: {
  label: string
  htmlFor?: string
  error?: string | null
  hint?: string | null
  children: ReactNode
  className?: string
}) {
  return (
    <div className={cn('min-w-0', className)}>
      <label htmlFor={htmlFor} className="t-micro mb-1.5 block text-fg-2">
        {label}
      </label>
      {children}
      {error ? <div className="mt-1.5 text-[11px] leading-[1.45] text-fault">{error}</div> : null}
      {!error && hint ? (
        <div className="mt-1.5 text-[11px] leading-[1.45] text-fg-3">{hint}</div>
      ) : null}
    </div>
  )
}

export function Select({
  className,
  children,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className="relative">
      <select className={cn('field', className)} {...props}>
        {children}
      </select>
      <ChevronDown
        size={12}
        className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-fg-3"
        aria-hidden="true"
      />
    </div>
  )
}

export function SheetHeader({
  title,
  onBack,
  right,
  subtitle
}: {
  title: string
  onBack: () => void
  right?: ReactNode
  subtitle?: string
}) {
  return (
    <div className="app-drag flex h-[54px] shrink-0 items-center gap-2 border-b border-rule px-2.5">
      <IconButton label="Go back" onClick={onBack} className="app-no-drag">
        <ChevronLeft size={16} strokeWidth={1.8} />
      </IconButton>
      <div className="min-w-0">
        <div className="t-title truncate text-fg">{title}</div>
        {subtitle ? <div className="t-micro mt-1 truncate text-fg-3">{subtitle}</div> : null}
      </div>
      <div className="ml-auto flex items-center gap-1">{right}</div>
    </div>
  )
}
