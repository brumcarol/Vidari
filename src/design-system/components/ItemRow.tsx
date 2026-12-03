import type { ReactNode } from 'react'
import type { PillarKey } from '@/domain/pillars'
import { pillarVar } from '@/domain/pillars'
import { cn } from '@/lib/cn'

/** Linha de item com a faixa lateral do pilar (identidade) à esquerda. */
export function ItemRow({ pillar, done, children, className }: { pillar?: PillarKey | null; done?: boolean; children: ReactNode; className?: string }) {
  return (
    <div className={cn('item-row', done && 'is-done', className)} style={pillar ? ({ '--p': pillarVar(pillar) } as React.CSSProperties) : undefined}>
      {children}
    </div>
  )
}
