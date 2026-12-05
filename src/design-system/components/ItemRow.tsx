import type { ReactNode } from 'react'
import type { PillarKey } from '@/domain/pillars'
import { pillarVar } from '@/domain/pillars'
import { cn } from '@/lib/cn'

/** Linha de item com a faixa lateral do pilar (identidade) à esquerda. `color` (ex.: a cor do cômodo) tem preferência sobre o pilar. */
export function ItemRow({ pillar, color, done, children, className }: { pillar?: PillarKey | null; color?: string | null; done?: boolean; children: ReactNode; className?: string }) {
  return (
    <div className={cn('item-row', done && 'is-done', className)} style={color ? ({ '--p': color, ...(pillar ? { '--pc': pillarVar(pillar) } : {}) } as React.CSSProperties) : pillar ? ({ '--p': pillarVar(pillar) } as React.CSSProperties) : undefined}>
      {children}
    </div>
  )
}
