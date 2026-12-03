import type { ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { cn } from '@/lib/cn'
import { StarGlyph } from '../icons/ornaments'

export interface CardAction {
  label: string
  to: string
  search?: Record<string, string>
}

interface CardProps {
  title?: ReactNode
  /** link para a página de origem; o título também leva para lá */
  action?: CardAction
  /** controles extras no cabeçalho (ex.: filtros) */
  tools?: ReactNode
  children: ReactNode
  className?: string
  /** cor de acento opcional (ex.: cor de um pilar) */
  accent?: string
}

export function Card({ title, action, tools, children, className, accent }: CardProps) {
  return (
    <section className={cn('card', className)} style={accent ? ({ '--card-accent': accent } as React.CSSProperties) : undefined}>
      {title && (
        <header className="card-head flex-wrap">
          <StarGlyph className="h-2.5 w-2.5 shrink-0" />
          <h2 className="card-title">
            {action ? (
              <Link to={action.to} search={action.search} className="text-inherit no-underline hover:text-ink hover:underline">
                {title}
              </Link>
            ) : (
              title
            )}
          </h2>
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
