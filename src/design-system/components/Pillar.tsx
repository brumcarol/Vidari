import { PILLARS, pillarVar, type PillarKey } from '@/domain/pillars'
import { Icon } from '../icons/Icon'
import { cn } from '@/lib/cn'

/** Etiqueta de PILAR: contorno na cor do pilar + ícone. (Status usa selo preenchido.) */
export function PillarTag({ pillar, className }: { pillar: PillarKey; className?: string }) {
  const def = PILLARS[pillar]
  return (
    <span className={cn('pillar-tag', className)} style={{ '--c': pillarVar(pillar) } as React.CSSProperties}>
      <Icon name={def.icon} className="h-3 w-3" />
      {def.name}
    </span>
  )
}

export function PillarDot({ pillar, className }: { pillar: PillarKey; className?: string }) {
  return (
    <span
      className={cn('inline-block h-2 w-2 shrink-0 rounded-full', className)}
      style={{ background: pillarVar(pillar) }}
      title={PILLARS[pillar].name}
    />
  )
}
