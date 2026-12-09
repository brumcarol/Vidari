import { Checkbox } from '@/design-system/components'
import { PILLARS, pillarVar, type PillarKey } from '@/domain/pillars'
import { EditPencil } from './EditPencil'
import { useOrderDrag } from './MyOrder'
import { DragHandle } from './Reorder'
import { BlockCard, BlockGrid } from './BlockCard'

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
 * Visão Blocos: o bloco das Inspirações (prévia aprovada em 09/12): a faixa na cor da coisa com o pilar e o nome,
 * o lápis e o quadradinho no canto; embaixo, o quando.
 */
export function ItemBlocks({ items, label, empty = 'Nada por aqui.' }: { items: BlockItem[]; label: string; empty?: string }) {
  const d = useOrderDrag(items.map((it) => it.key))
  if (!items.length) return <p className="m-0 py-6 text-center text-sm text-muted">{empty}</p>
  return (
    <BlockGrid label={label} {...d?.gridProps}>
      {items.map((it) => (
        <BlockCard
          key={it.key}
          color={it.color ?? (it.pillar ? pillarVar(it.pillar) : 'var(--v-no-pillar, var(--v-brand))')}
          kicker={it.pillar ? PILLARS[it.pillar].name : it.color ? null : 'Sem pilar'}
          title={it.title}
          onOpen={it.onOpen}
          done={it.done}
          meta={it.sub}
          itemProps={{ 'data-reorder-id': d ? it.key : undefined, className: d?.rowProps(it.key).className }}
          lead={d && <DragHandle {...d.handleProps(it.key, it.title)} className="drag-handle-auto" />}
          actions={
            (it.onEdit || (it.checkable && it.onToggle)) && (
              <>
                {it.onEdit && <EditPencil title={it.title} onClick={it.onEdit} />}
                {it.checkable && it.onToggle && <Checkbox checked={it.done} onChange={it.onToggle} label={`Concluir: ${it.title}`} />}
              </>
            )
          }
        />
      ))}
    </BlockGrid>
  )
}
