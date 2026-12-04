import type { ReactNode } from 'react'
import { type OrnamentName } from '../icons/ornaments'

/** Estado vazio: só o título e o texto (os ornamentos saíram a pedido dela). `ornament` fica aceito para não quebrar quem passa. */
export function EmptyState({ title, children }: { title: string; children?: ReactNode; ornament?: OrnamentName }) {
  return (
    <div className="flex flex-col items-center gap-1.5 px-2 py-4 text-center text-sm text-muted">
      <p className="m-0 font-semibold text-ink">{title}</p>
      {children && <div className="max-w-xs">{children}</div>}
    </div>
  )
}
