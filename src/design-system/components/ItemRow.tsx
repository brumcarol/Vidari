import type { ReactNode } from 'react'
import type { PillarKey } from '@/domain/pillars'
import { pillarVar } from '@/domain/pillars'
import { cn } from '@/lib/cn'

/** Linha de item com a faixa lateral do pilar (identidade) à esquerda. `color` (ex.: a cor do cômodo) tem preferência sobre o pilar. */
/** `reorderId`: a linha pode mudar de lugar pelo ⋮⋮ (ver features/common/Reorder). */
export function ItemRow({ pillar, color, done, children, className, reorderId }: { pillar?: PillarKey | null; color?: string | null; done?: boolean; children: ReactNode; className?: string; reorderId?: string }) {
  return (
    <div data-reorder-id={reorderId} className={cn('item-row', done && 'is-done', className)} style={color ? ({ '--p': color, ...(pillar ? { '--pc': pillarVar(pillar) } : {}) } as React.CSSProperties) : pillar ? ({ '--p': pillarVar(pillar) } as React.CSSProperties) : undefined}>
      {children}
    </div>
  )
}
