import type { ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { cn } from '@/lib/cn'
import { StarGlyph } from '../icons/ornaments'
import { Icon } from '../icons/Icon'

export interface CardAction {
  label: string
  to: string
  search?: Record<string, string>
}

interface CardProps {
  title?: ReactNode
  /** ícone do bloco (nome do catálogo de ícones) */
  icon?: string
  /** link para a página de origem; o título também leva para lá */
  action?: CardAction
  /** controles extras no cabeçalho (ex.: filtros) */
  tools?: ReactNode
  /** um botão pequeno no cabeçalho, ao lado do link (ex.: Editar) */
  headExtra?: ReactNode
  children: ReactNode
  className?: string
  /** cor de acento opcional (ex.: cor de um pilar) */
  accent?: string
  /** nome do bloco para o leitor de tela */
  label?: string
}

export function Card({ title, icon, action, tools, headExtra, children, className, accent, label }: CardProps) {
  return (
    <section aria-label={label} className={cn('card', className)} style={accent ? ({ '--card-accent': accent } as React.CSSProperties) : undefined}>
      {title && (
        <header className="card-head flex-wrap">
          {icon ? (
            <span className="card-icon" aria-hidden="true">
              <Icon name={icon} />
            </span>
          ) : (
            <StarGlyph className="card-star h-2.5 w-2.5 shrink-0" />
          )}
          <h2 className="card-title">
            {action ? (
              <Link to={action.to} search={action.search} className="text-inherit no-underline hover:text-ink hover:underline">
                {title}
              </Link>
            ) : (
              title
            )}
          </h2>
          {headExtra && <span className="card-head-extra">{headExtra}</span>}
          {action && (
            <Link to={action.to} search={action.search} className="card-action">
              {action.label}
            </Link>
          )}
          {tools && <div className="basis-full">{tools}</div>}
        </header>
      )}
      {children}
    </section>
  )
}
