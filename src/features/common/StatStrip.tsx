import type { CSSProperties, ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { Icon } from '@/design-system/icons/Icon'
import { cn } from '@/lib/cn'
import { DragHandle, useDragReorder } from './Reorder'
import { useHoldOrder } from './useHoldOrder'
import { useCounterStyle, type CounterStyle } from './counterStyles'

export interface StatItem {
  key?: string
  label: string
  value: string | number
  /** 0–100: quanto já foi feito (barra, meia-lua, bolinhas) */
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
  /** símbolo e cor da página (sem eles, usa a cor principal) */
  icon?: string
  color?: string
  /** os últimos 7 dias, do mais antigo para hoje (jeito "Com a semana") */
  week?: number[]
  /** feitas e total (jeito "Bolinhas") */
  done?: number
  total?: number
}

const ARC = Math.PI * 40

/** O que cada jeito desenha além do nome e do número. */
function Extras({ it, style }: { it: StatItem; style: CounterStyle }) {
  const pct = it.pct == null ? null : Math.max(0, Math.min(100, Math.round(it.pct)))
  if (style === 'barra' && pct != null) return <i className="stat-bar" aria-hidden style={{ '--w': `${pct}%` } as CSSProperties} />
  if (style === 'semana' && it.week?.length) {
    const max = Math.max(1, ...it.week)
    return (
      <span className="stat-week" aria-hidden>
        {it.week.map((v, i) => (
          <i key={i} className={cn(i === it.week!.length - 1 && 'is-today')} style={{ height: `${Math.max(12, (v / max) * 100)}%` }} />
        ))}
      </span>
    )
  }
  if (style === 'bolinhas' && it.total) {
    const total = Math.min(10, it.total)
    const done = Math.min(total, Math.round(it.done != null ? (it.done / it.total) * total : ((pct ?? 0) / 100) * total))
    return (
      <span className="stat-dots" aria-hidden>
        {Array.from({ length: total }, (_, i) => (
          <i key={i} className={cn(i < done && 'is-full')} />
        ))}
      </span>
    )
  }
  if (style === 'meialua')
    return (
      <svg className="stat-arc" viewBox="0 0 100 56" aria-hidden>
        <path d="M10 50a40 40 0 0 1 80 0" />
        <path d="M10 50a40 40 0 0 1 80 0" className="is-fill" strokeDasharray={`${(ARC * (pct ?? 0)) / 100} ${ARC}`} />
      </svg>
    )
  if (style === 'anel') {
    const c = 2 * Math.PI * 15
    return (
      <svg className="stat-ring" viewBox="0 0 36 36" aria-hidden>
        <circle cx="18" cy="18" r="15" />
        <circle cx="18" cy="18" r="15" className="is-fill" strokeDasharray={`${(c * (pct ?? 0)) / 100} ${c}`} transform="rotate(-90 18 18)" />
      </svg>
    )
  }
  if (style === 'barrinha') return <i className="stat-thin" aria-hidden style={{ '--w': `${pct ?? 0}%` } as CSSProperties} />
  if (style === 'linha' && it.week && it.week.length > 1) {
    const max = Math.max(1, ...it.week)
    const pts = it.week.map((v, i) => `${(i / (it.week!.length - 1)) * 66 + 2},${26 - (v / max) * 22}`).join(' ')
    return (
      <svg className="stat-spark" viewBox="0 0 70 30" aria-hidden>
        <polyline points={pts} />
      </svg>
    )
  }
  if (style === 'lista') return <span className="stat-leader" aria-hidden />
  return null
}

/**
 * Os contadores do topo das páginas, no jeito que ela escolheu (Personalizar › Números; vale para o app todo).
 * Com `onClick`, cada contador vira um botão de filtro (aria-pressed); com `to`, um link.
 * `look` força um jeito (as miniaturas do Personalizar).
 */
export function StatStrip({ label, items, buttons, look, onOrder, onHold }: { label: string; items: StatItem[]; buttons?: boolean; look?: CounterStyle; /** editando: segurar o ⋮⋮ e arrastar muda a ordem */ onHold?: (ids: string[]) => void; onOrder?: (keys: string[]) => void }) {
  const saved = useCounterStyle().style
  const style = look ?? saved
  const keys = items.map((it) => it.key ?? it.label)
  const reorder = useDragReorder(null, keys.map((id, position) => ({ id, position })), {
    onMove: (id, to) => {
      const next = keys.filter((k) => k !== id)
      next.splice(Math.max(0, Math.min(next.length, to)), 0, id)
      onOrder?.(next)
    },
  })
  const hold = useHoldOrder(keys, onOrder ? undefined : onHold)
  const shown = onHold ? hold.order.flatMap((k) => items.filter((it) => (it.key ?? it.label) === k)) : items
  const body = (it: StatItem) => (
    <>
      {it.icon && (
        <span className="stat-ic" aria-hidden>
          <Icon name={it.icon} />
        </span>
      )}
      <span className="stat-label">{it.label}</span>
      <b className={cn('stat-value', it.tone === 'late' && Number(it.value) > 0 && 'is-late')}>{it.value}</b>
      {it.sub && <span className="stat-sub">{it.sub}</span>}
      <Extras it={it} style={style} />
    </>
  )
  const css = (it: StatItem) => (it.color ? ({ '--stat-c': it.color } as CSSProperties) : undefined)
  const cls = cn('stat-strip', `st-${style}`)
  if (buttons)
    return (
      <div className={cls} role="group" aria-label={label}>
        {items.map((it) => (
          <button key={it.key ?? it.label} type="button" className={cn('stat-item stat-btn', it.tone === 'late' && 'is-late-tone')} style={css(it)} aria-pressed={it.pressed} onClick={it.onClick}>
            {body(it)}
          </button>
        ))}
      </div>
    )
  return (
    <ul ref={hold.box} className={cn(cls, onOrder && 'is-ordering', onHold && !onOrder && 'is-holdable', hold.dragging && 'is-moving')} aria-label={label} {...(onOrder ? reorder.gridProps : {})}>
      {shown.map((it) => (
        <li key={it.key ?? it.label} {...(onHold && !onOrder ? { 'data-hold-id': it.key ?? it.label, onPointerDown: hold.onPointerDown(it.key ?? it.label), onClickCapture: hold.onClickCapture, onDragStart: (e) => e.preventDefault() } : {})} data-reorder-id={onOrder ? (it.key ?? it.label) : undefined} className={cn('stat-item', it.tone === 'late' && 'is-late-tone', hold.dragging === (it.key ?? it.label) && 'is-held', onOrder && reorder.rowProps(it.key ?? it.label).className)} style={css(it)}>
          {onOrder && <DragHandle {...reorder.handleProps(it.key ?? it.label, it.label)} className="stat-grip" />}
          {it.to && !onOrder ? (
            <Link to={it.to} search={it.search} className="stat-link" aria-label={it.ariaLabel}>
              {body(it)}
            </Link>
          ) : (
            <span className="stat-link">{body(it)}</span>
          )}
        </li>
      ))}
    </ul>
  )
}
