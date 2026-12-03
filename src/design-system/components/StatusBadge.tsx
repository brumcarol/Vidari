import { STATUSES, statusVar, type DisplayStatus } from '@/domain/statuses'
import { Icon } from '../icons/Icon'
import { cn } from '@/lib/cn'

/**
 * Selo de STATUS: sempre preenchido, com ícone e texto.
 * Forma diferente da marca de pilar, para que as duas informações nunca se confundam.
 */
export function StatusBadge({ status, className }: { status: DisplayStatus; className?: string }) {
  const def = STATUSES[status]
  return (
    <span
      className={cn('status-badge', def.emphasis === 'solid' && 'is-solid', className)}
      style={{ '--c': statusVar(status) } as React.CSSProperties}
    >
      <Icon name={def.icon} className="h-3.5 w-3.5" />
      {def.label}
    </span>
  )
}
