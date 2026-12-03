import type { ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { cn } from '@/lib/cn'
import { StarGlyph } from '../icons/ornaments'

interface CardProps {
  title?: ReactNode
  action?: { label: string; to: string }
  children: ReactNode
  className?: string
  /** cor de acento opcional (ex.: cor de um pilar) */
  accent?: string
}

export function Card({ title, action, children, className, accent }: CardProps) {
  return (
    <section className={cn('card', className)} style={accent ? ({ '--card-accent': accent } as React.CSSProperties) : undefined}>
      {title && (
        <header className="card-head">
          <StarGlyph className="h-2.5 w-2.5 shrink-0" />
          <h2 className="card-title">{title}</h2>
          {action && (
            <Link to={action.to} className="card-action">
              {action.label}
            </Link>
          )}
        </header>
      )}
      {children}
    </section>
  )
}
