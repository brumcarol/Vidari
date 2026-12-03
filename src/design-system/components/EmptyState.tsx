import type { ReactNode } from 'react'
import { ORNAMENTS, type OrnamentName } from '../icons/ornaments'

/** Estado vazio elegante. Cada área escolhe um ornamento próprio da coleção. */
export function EmptyState({ title, children, ornament = 'sprig' }: { title: string; children?: ReactNode; ornament?: OrnamentName }) {
  const Orn = ORNAMENTS[ornament]
  return (
    <div className="flex flex-col items-center gap-1.5 px-2 py-4 text-center text-sm text-muted">
      <Orn className="h-10 w-24 opacity-70" />
      <p className="m-0 font-semibold text-ink">{title}</p>
      {children && <div className="max-w-xs">{children}</div>}
    </div>
  )
}
