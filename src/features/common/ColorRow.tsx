import { Children, cloneElement, isValidElement, type ReactElement, type ReactNode } from 'react'
import { Checkbox } from '@/design-system/components'
import { cn } from '@/lib/cn'
import { Poster } from '../watch/parts'
import { EditPencil } from './EditPencil'
import { useOrderDrag } from './MyOrder'
import { DragHandle } from './Reorder'
import { Capsule, CapsuleColors } from './Capsule'

/**
 * A linha da Lista “Coloridas”, igual em todas as páginas (opção A, aprovada em 09/12):
 * linha branca com a cor da coisa num quadradinho na frente (a inicial do nome), na capa ou no quadradinho de marcar;
 * o nome, as respostas embaixo em cápsulas coloridas (tocar escolhe a cor ou edita) e o lápis no fim.
 */
type RowProps = Parameters<typeof ColorRow>[0]

export function ColorRow({
  color,
  title,
  onOpen,
  done,
  onToggle,
  cover,
  square,
  chips = [],
  extra,
  onEdit,
  className,
  handle,
  reorderId,
}: {
  color: string
  title: string
  onOpen: () => void
  done?: boolean
  onToggle?: (v: boolean) => void
  /** a capa (filme, livro, álbum…); `null` = tem capa mas está vazia */
  cover?: string | null
  square?: boolean
  /** etiquetas: texto, ou um botão que edita (cápsula editável) */
  chips?: ReactNode[]
  /** botões a mais antes do lápis (ex.: Escrever, ▶) */
  extra?: ReactNode
  onEdit?: () => void
  className?: string
  /** o ⋮⋮ de arrastar (Minha ordem) */
  handle?: ReactNode
  reorderId?: string
}) {
  const shown = chips.filter((c) => c !== null && c !== undefined && c !== false && c !== '')
  return (
    <div role="listitem" data-reorder-id={reorderId} className={cn('c-row', done && 'is-done', className)} style={{ '--c': color } as React.CSSProperties}>
      {handle}
      {onToggle ? (
        <span className="c-row-check">
          <Checkbox checked={!!done} onChange={onToggle} label={`Concluir: ${title}`} />
        </span>
      ) : cover !== undefined ? (
        <Poster src={cover} title={title} className={cn('poster-xs c-row-cover', square && 'is-square')} />
      ) : (
        <i className="c-row-dot" aria-hidden>
          {title.trim().charAt(0).toLocaleUpperCase('pt-BR')}
        </i>
      )}
      <span className="c-row-txt">
        <button type="button" className="c-row-title" onClick={onOpen}>
          {title}
        </button>
        {shown.length > 0 && (
          <span className="c-row-chips">
            {shown.map((c, i) =>
              typeof c === 'string' || typeof c === 'number' ? (
                <Capsule key={`${i}-${c}`} text={String(c)} onEdit={onEdit} className="c-row-cap" />
              ) : (
                <span key={i} className={cn('c-row-edit', i === 0 && 'is-main')}>
                  {c}
                </span>
              ),
            )}
          </span>
        )}
      </span>
      {extra}
      {onEdit && <EditPencil title={title} onClick={onEdit} />}
    </div>
  )
}

/** A lista de linhas coloridas (com o espaço certo entre elas). */
export function ColorList({ label, children, reorder }: { label: string; children: ReactNode; reorder?: boolean }) {
  // dentro de uma página com “Minha ordem”, as linhas ganham o ⋮⋮ sozinhas (a chave de cada linha é o id da coisa)
  const rows = Children.toArray(children).filter(isValidElement) as ReactElement<RowProps>[]
  const auto = reorder === undefined
  const keys = auto ? rows.map((r) => String(r.key ?? '').replace(/^\.\$/, '')) : []
  const d = useOrderDrag(keys, !auto || keys.some((k) => !k))
  return (
    <CapsuleColors>
    <div className="c-list" role="list" aria-label={label} data-reorder-list={reorder || d ? '' : undefined}>
      {d
        ? rows.map((r, i) =>
            cloneElement(r, {
              reorderId: keys[i],
              className: cn(r.props.className, d.rowProps(keys[i]!).className) || undefined,
              handle: <DragHandle {...d.handleProps(keys[i]!, r.props.title)} className="drag-handle-auto c-row-grip" />,
            }),
          )
        : children}
    </div>
    </CapsuleColors>
  )
}
