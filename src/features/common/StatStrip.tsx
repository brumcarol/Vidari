import type { ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { cn } from '@/lib/cn'

export interface StatItem {
  key?: string
  label: string
  value: string | number
  /** 0–100: desenha a barrinha (sem isso, não tem barrinha) */
  pct?: number | null
  /** linha pequena embaixo */
  sub?: ReactNode
  tone?: 'late'
  onClick?: () => void
  pressed?: boolean
  /** com `to`, o contador vira um link para a página dele */
  to?: string
  search?: Record<string, string>
  ariaLabel?: string
}

/**
 * Contadores no estilo escolhido por ela (C): um cartão só, com nome pequeno,
 * o número e uma barrinha de progresso quando faz sentido.
 * Com `onClick`, cada contador vira um botão de filtro (aria-pressed); com `to`, um link.
 */
export function StatStrip({ label, items, buttons }: { label: string; items: StatItem[]; buttons?: boolean }) {
  const body = (it: StatItem) => (
    <>
      <span className="stat-label">{it.label}</span>
      <b className={cn('stat-value', it.tone === 'late' && Number(it.value) > 0 && 'is-late')}>{it.value}</b>
      {it.sub && <span className="stat-sub">{it.sub}</span>}
      {it.pct != null && <i className="stat-bar" aria-hidden style={{ '--w': `${Math.max(0, Math.min(100, Math.round(it.pct)))}%` } as React.CSSProperties} />}
    </>
  )
  if (buttons)
    return (
      <div className="stat-strip" role="group" aria-label={label}>
        {items.map((it) => (
          <button key={it.key ?? it.label} type="button" className={cn('stat-item stat-btn', it.tone === 'late' && 'is-late-tone')} aria-pressed={it.pressed} onClick={it.onClick}>
            {body(it)}
          </button>
        ))}
      </div>
    )
  return (
    <ul className="stat-strip" aria-label={label}>
      {items.map((it) => (
        <li key={it.key ?? it.label} className={cn('stat-item', it.tone === 'late' && 'is-late-tone')}>
          {it.to ? (
            <Link to={it.to} search={it.search} className="stat-link" aria-label={it.ariaLabel}>
              {body(it)}
            </Link>
          ) : (
            body(it)
          )}
        </li>
      ))}
    </ul>
  )
}
