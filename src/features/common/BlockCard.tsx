import { Children, cloneElement, isValidElement, type CSSProperties, type HTMLAttributes, type ReactElement, type ReactNode } from 'react'
import { useOrderDrag } from './MyOrder'
import { DragHandle } from './Reorder'
import { Photo } from '../explore/PhotoField'
import { cn } from '@/lib/cn'

/**
 * O bloco das Inspirações, igual em todas as páginas (prévia aprovada em 09/12):
 * faixa de cima na cor da coisa (ou a foto dela), com a etiqueta pequena e o nome em serifa;
 * embaixo, branco, com as cápsulas e uma linha de informação. O lápis, a estrela e o quadradinho ficam no canto.
 */
export type BlockCapsule = { text: string; color?: string | null }

export function BlockCard({
  color,
  kicker,
  title,
  onOpen,
  actions,
  lead,
  capsules = [],
  meta,
  children,
  image,
  icon,
  done,
  className,
  style,
  as: Tag = 'li',
  itemProps,
  label,
}: {
  /** a cor da coisa (hex ou var(--…)) */
  color: string
  /** a etiqueta pequena em cima do nome (o pilar, o tipo, o status…) */
  kicker?: ReactNode
  title: string
  onOpen: () => void
  /** botões no canto (lápis, estrela, quadradinho de marcar) */
  actions?: ReactNode
  /** antes de tudo (o ⋮⋮ de arrastar) */
  lead?: ReactNode
  /** as cápsulas na cor (ou na cor de cada uma) */
  capsules?: (BlockCapsule | null | false | undefined | '')[]
  /** a linha de informação, pequena */
  meta?: ReactNode
  /** o que mais vai no branco (barrinha, etiquetas para editar…) */
  children?: ReactNode
  /** uma foto no lugar da cor (com a cor por cima, clarinha) */
  image?: string | null
  /** um ícone grande no lugar da foto (ex.: o GIF do hobby) */
  icon?: ReactNode
  done?: boolean
  className?: string
  style?: CSSProperties
  as?: 'li' | 'div' | 'article'
  itemProps?: HTMLAttributes<HTMLElement> & { 'data-reorder-id'?: string }
  label?: string
}) {
  const caps = capsules.filter((c): c is BlockCapsule => !!c && !!c.text)
  const { className: extraClass, ...rest } = itemProps ?? {}
  return (
    <Tag {...rest} aria-label={label} className={cn('card bcard', done && 'is-done', extraClass, className)} style={{ '--p': color, ...style } as CSSProperties}>
      {lead}
      <button type="button" className={cn('bcard-cover', image && 'has-image', icon && 'has-icon')} onClick={onOpen} aria-label={`Abrir ${label && title.endsWith(label) ? label : title}`}>
        {image && <Photo src={image} alt="" className="bcard-img" />}
        {icon && <span className="bcard-icon">{icon}</span>}
        {kicker && <span className="bcard-kicker">{kicker}</span>}
        <span className="bcard-name">{title}</span>
      </button>
      {actions && <span className="bcard-acts">{actions}</span>}
      {(caps.length > 0 || meta || children) && (
        <span className="bcard-body">
          {caps.length > 0 && (
            <span className="inspo-capsules">
              {caps.map((c, i) => (
                <span key={`${i}-${c.text}`} className="inspo-capsule" style={{ '--cc': c.color ?? color } as CSSProperties}>
                  {c.text}
                </span>
              ))}
            </span>
          )}
          {children}
          {meta && <small className="bcard-meta">{meta}</small>}
        </span>
      )}
    </Tag>
  )
}

/**
 * A grade dos blocos (a mesma das Inspirações). Com `reorder`, dentro de uma página com “Minha ordem”, cada bloco
 * ganha o ⋮⋮ sozinho (a chave do bloco é o id da coisa), como na `ColorList` (3.14).
 */
export function BlockGrid({ label, children, className, reorder, ...rest }: { label: string; children: ReactNode; className?: string; reorder?: boolean } & HTMLAttributes<HTMLUListElement>) {
  const cards = Children.toArray(children).filter(isValidElement) as ReactElement<{ title: string; itemProps?: HTMLAttributes<HTMLElement> & { 'data-reorder-id'?: string }; lead?: ReactNode }>[]
  const keys = reorder ? cards.map((c) => String(c.key ?? '').replace(/^\.\$/, '')) : []
  const d = useOrderDrag(keys, !reorder || keys.some((k) => !k))
  return (
    <ul className={cn('inspo-cats bcard-grid', className)} aria-label={label} {...(d ? d.gridProps : {})} {...rest}>
      {d
        ? cards.map((c, i) =>
            cloneElement(c, {
              itemProps: { ...c.props.itemProps, 'data-reorder-id': keys[i], className: cn(c.props.itemProps?.className, d.rowProps(keys[i]!).className) || undefined },
              lead: <DragHandle {...d.handleProps(keys[i]!, c.props.title)} className="drag-handle-auto" />,
            }),
          )
        : children}
    </ul>
  )
}
