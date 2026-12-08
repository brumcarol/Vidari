import { Checkbox } from '@/design-system/components'
import { Icon } from '@/design-system/icons/Icon'
import { PILLARS, type PillarKey } from '@/domain/pillars'
import { cn } from '@/lib/cn'
import { itemStyle } from '../calendar/shared'
import { EditPencil } from './EditPencil'
import { useOrderDrag } from './MyOrder'
import { DragHandle } from './Reorder'

export interface BlockItem {
  key: string
  title: string
  pillar: PillarKey | null
  /** cor própria (cômodo, gênero); sem ela, a do pilar */
  color?: string | null
  /** o que vai embaixo, junto do pilar (horário, quando) */
  sub?: string | null
  done: boolean
  checkable: boolean
  onToggle?: (done: boolean) => void
  onOpen: () => void
  onEdit?: () => void
}

/**
 * Visão Blocos (prévia aprovada): cada coisa num bloco clarinho na cor dela,
 * com o símbolo do pilar, o quadradinho e o pilar embaixo.
 */
export function ItemBlocks({ items, label, empty = 'Nada por aqui.' }: { items: BlockItem[]; label: string; empty?: string }) {
  const d = useOrderDrag(items.map((it) => it.key))
  if (!items.length) return <p className="m-0 py-6 text-center text-sm text-muted">{empty}</p>
  return (
    <ul className="item-blocks" aria-label={label} {...d?.gridProps}>
      {items.map((it) => (
        <li key={it.key} data-reorder-id={d ? it.key : undefined} className={cn('item-block', it.done && 'is-done', d?.rowProps(it.key).className)} style={itemStyle(it)}>
          <span className="flex items-center gap-2">
            {d && <DragHandle {...d.handleProps(it.key, it.title)} className="drag-handle-auto" />}
            <span className="item-block-ic" aria-hidden="true">
              <Icon name={it.pillar ? PILLARS[it.pillar].icon : 'circle'} className="h-4 w-4" />
            </span>
            <span className="ml-auto flex items-center gap-1.5">
              {it.onEdit && <EditPencil title={it.title} onClick={it.onEdit} />}
              {it.checkable && it.onToggle && <Checkbox checked={it.done} onChange={it.onToggle} label={`Concluir: ${it.title}`} />}
            </span>
          </span>
          <button type="button" className="item-block-title" onClick={it.onOpen}>
            {it.title}
          </button>
          <span className="item-block-sub">{[it.pillar ? PILLARS[it.pillar].name : it.color ? null : 'Sem pilar', it.sub].filter(Boolean).join(' · ')}</span>
        </li>
      ))}
    </ul>
  )
}
