import type { HTMLAttributes } from 'react'
import { cn } from '@/lib/cn'
import { useSlidingPill } from './useSlidingPill'

/**
 * Grupo de botões de escolher um só (filtros, abas): a bolinha oval desliza até o escolhido.
 * Os botões precisam ser filhos diretos e marcar o escolhido com aria-pressed, aria-checked ou aria-selected.
 */
export function PillGroup({ active, className, children, ...rest }: HTMLAttributes<HTMLDivElement> & { active: unknown }) {
  const ref = useSlidingPill<HTMLDivElement>(active)
  return (
    <div ref={ref} className={cn('has-pill', className)} {...rest}>
      <span className="seg-pill" aria-hidden />
      {children}
    </div>
  )

}
