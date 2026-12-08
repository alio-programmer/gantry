import { cn } from './ui'

/**
 * A folder path that shortens from the middle: the parent truncates with an
 * ellipsis while the final folder name, the part that identifies the project,
 * always stays whole. (D:\OpenCode Pro...\Bug Board)
 */
export function PathLabel({ path, className }: { path: string; className?: string }) {
  const cut = Math.max(path.lastIndexOf('\\'), path.lastIndexOf('/'))
  const parent = cut > 0 ? path.slice(0, cut) : ''
  const leaf = cut > 0 ? path.slice(cut) : path

  return (
    <div className={cn('flex min-w-0 whitespace-nowrap', className)} title={path}>
      {parent ? <span className="min-w-0 truncate">{parent}</span> : null}
      <span className="max-w-[70%] shrink-0 truncate">{leaf}</span>
    </div>
  )
}
