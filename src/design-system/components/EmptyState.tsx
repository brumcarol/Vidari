import type { ReactNode } from 'react'
import { Sprig } from '../icons/ornaments'

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-1.5 px-2 py-4 text-center text-sm text-muted">
      <Sprig className="h-10 w-24 opacity-70" />
      <p className="font-semibold text-ink">{title}</p>
      {children && <div className="max-w-xs">{children}</div>}
    </div>
  )
}
