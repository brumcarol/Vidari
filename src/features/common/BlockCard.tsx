import type { CSSProperties, HTMLAttributes, ReactNode } from 'react'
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
      <button type="button" className={cn('bcard-cover', image && 'has-image')} onClick={onOpen} aria-label={`Abrir ${title}`}>
        {image && <Photo src={image} alt="" className="bcard-img" />}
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

/** A grade dos blocos (a mesma das Inspirações). */
export function BlockGrid({ label, children, className, ...rest }: { label: string; children: ReactNode; className?: string } & HTMLAttributes<HTMLUListElement>) {
  return (
    <ul className={cn('inspo-cats bcard-grid', className)} aria-label={label} {...rest}>
      {children}
    </ul>
  )
}
