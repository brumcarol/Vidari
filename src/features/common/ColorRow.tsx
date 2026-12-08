import type { ReactNode } from 'react'
import { Checkbox } from '@/design-system/components'
import { cn } from '@/lib/cn'
import { Poster } from '../watch/parts'
import { EditPencil } from './EditPencil'

/**
 * A linha da Lista “Coloridas”, igual em todas as páginas (prévia aprovada em 08/12):
 * bloquinho cheio na cor da coisa; na frente o quadradinho (se dá para marcar), a capa (se tem capa) ou uma bolinha;
 * o nome, as etiquetas embaixo (a primeira em branco) e o lápis no fim.
 */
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
}) {
  const shown = chips.filter((c) => c !== null && c !== undefined && c !== false && c !== '')
  return (
    <div role="listitem" className={cn('c-row', done && 'is-done', className)} style={{ '--c': color } as React.CSSProperties}>
      {onToggle ? (
        <span className="iv-check-light">
          <Checkbox checked={!!done} onChange={onToggle} label={`Concluir: ${title}`} />
        </span>
      ) : cover !== undefined ? (
        <Poster src={cover} title={title} className={cn('poster-xs c-row-cover', square && 'is-square')} />
      ) : (
        <i className="c-row-dot" aria-hidden />
      )}
      <span className="c-row-txt">
        <button type="button" className="c-row-title" onClick={onOpen}>
          {title}
        </button>
        {shown.length > 0 && (
          <span className="c-row-chips">
            {shown.map((c, i) =>
              typeof c === 'string' || typeof c === 'number' ? (
                <span key={`${i}-${c}`} className={cn('c-row-chip', i === 0 && 'is-main')}>
                  {c}
                </span>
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
export function ColorList({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="c-list" role="list" aria-label={label}>
      {children}
    </div>
  )
}
