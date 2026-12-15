import { useEffect, useRef, useState, type ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { fmtBRL, fmtShort } from '@/domain/finance'

/**
 * Gráficos das Finanças (SVG feito aqui, sem biblioteca): barras por mês, linhas de evolução e rosca de categorias.
 * Regras (dataviz): um eixo só, marcas finas, cores categóricas validadas em ordem fixa (--fin-s1…s3), legenda quando há
 * 2+ séries, dica ao passar o dedo/mouse e a tabela com os mesmos números (botão "Ver em tabela").
 */
export interface Series {
  key: string
  label: string
  /** a cor da série (var(--fin-s1)…) */
  color: string
  values: number[]
}

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [w, setW] = useState(600)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(() => setW(el.clientWidth || 600))
    ro.observe(el)
    setW(el.clientWidth || 600)
    return () => ro.disconnect()
  }, [])
  return [ref, w] as const
}

/** Escala com 3 ou 4 marcas "redondas" do eixo. */
function ticksOf(min: number, max: number, zero = true) {
  const pad = zero ? 0 : Math.max(0.5, (max - min) * 0.15)
  const lo = zero ? Math.min(0, min) : min - pad
  const hi = zero ? Math.max(0, max) : max + pad
  const span = hi - lo || 1
  const raw = span / 3
  const pow = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= raw) ?? raw
  const start = Math.floor(lo / step) * step
  const out: number[] = []
  for (let v = start; v <= hi + step * 0.001 && out.length < 8; v += step) out.push(Math.round(v * 100) / 100)
  if (out[out.length - 1]! < hi) out.push(out[out.length - 1]! + step)
  return out
}

/** Legenda (2+ séries): a bolinha da cor e o nome, em texto comum. */
export function Legend({ series }: { series: { key: string; label: string; color: string; dashed?: boolean }[] }) {
  if (series.length < 2) return null
  return (
    <ul className="fin-legend" aria-label="Legenda">
      {series.map((s) => (
        <li key={s.key}>
          <i className={cn(s.dashed && 'is-dashed')} style={{ background: s.color }} aria-hidden />
          {s.label}
        </li>
      ))}
    </ul>
  )
}

/** A moldura do gráfico: título, legenda, o desenho e "Ver em tabela". */
export function ChartBox({ title, sub, legend, table, children, empty, fmt = fmtBRL }: { title: string; sub?: ReactNode; legend?: ReactNode; table: { head: string[]; rows: (string | number)[][] }; children: ReactNode; empty?: string | null; /** como escrever os números da tabela (padrão: reais) */ fmt?: (n: number) => string }) {
  const [asTable, setAsTable] = useState(false)
  return (
    <section className="fin-chart" aria-label={title}>
      <header className="fin-chart-head">
        <div className="min-w-0">
          <h3>{title}</h3>
          {sub && <p>{sub}</p>}
        </div>
        {!empty && (
          <button type="button" className="fin-chart-toggle" aria-pressed={asTable} onClick={() => setAsTable(!asTable)}>
            {asTable ? 'Ver gráfico' : 'Ver em tabela'}
          </button>
        )}
      </header>
      {empty ? (
        <p className="fin-chart-empty">{empty}</p>
      ) : asTable ? (
        <div className="fin-table-wrap">
          <table className="fin-table">
            <thead>
              <tr>
                {table.head.map((h) => (
                  <th key={h} scope="col">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.rows.map((r, i) => (
                <tr key={i}>
                  {r.map((c, j) => (
                    <td key={j} className={typeof c === 'number' ? 'is-num' : undefined}>
                      {typeof c === 'number' ? fmt(c) : c}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <>
          {legend}
          {children}
        </>
      )}
    </section>
  )
}

const H = 210
const PAD = { top: 12, right: 12, bottom: 26, left: 58 }

/** Barras lado a lado por mês (1 a 3 séries), com a dica do mês ao passar. */
export function BarsChart({ labels, series, height = H, fmt = fmtBRL, tick = fmtShort }: { labels: string[]; series: Series[]; height?: number; fmt?: (n: number) => string; tick?: (n: number) => string }) {
  const [ref, w] = useWidth<HTMLDivElement>()
  const [hover, setHover] = useState<number | null>(null)
  const all = series.flatMap((s) => s.values)
  const ticks = ticksOf(Math.min(0, ...all), Math.max(1, ...all))
  const lo = ticks[0]!
  const hi = ticks[ticks.length - 1]!
  const iw = Math.max(10, w - PAD.left - PAD.right)
  const ih = height - PAD.top - PAD.bottom
  const y = (v: number) => PAD.top + ih - ((v - lo) / (hi - lo || 1)) * ih
  const band = iw / Math.max(1, labels.length)
  const gap = 2
  const bw = Math.max(3, Math.min(18, (band * 0.7 - gap * (series.length - 1)) / series.length))
  const groupW = bw * series.length + gap * (series.length - 1)
  const every = Math.ceil(labels.length / Math.max(1, Math.floor(iw / 46)))
  return (
    <div ref={ref} className="fin-plot" onMouseLeave={() => setHover(null)}>
      <svg width={w} height={height} role="img" aria-label={`Gráfico de barras: ${series.map((s) => s.label).join(', ')}`}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={w - PAD.right} y1={y(t)} y2={y(t)} className={t === 0 ? 'fin-axis' : 'fin-grid'} />
            <text x={PAD.left - 8} y={y(t)} className="fin-tick" textAnchor="end" dominantBaseline="middle">
              {tick(t)}
            </text>
          </g>
        ))}
        {labels.map((l, i) => {
          const x0 = PAD.left + band * i + (band - groupW) / 2
          return (
            <g key={l + i}>
              {hover === i && <rect x={PAD.left + band * i} y={PAD.top} width={band} height={ih} className="fin-hoverband" />}
              {series.map((s, k) => {
                const v = s.values[i] ?? 0
                const top = Math.min(y(v), y(0))
                const hgt = Math.abs(y(v) - y(0))
                const r = Math.min(4, bw / 2, hgt)
                const x = x0 + k * (bw + gap)
                // ponta arredondada só do lado longe da linha do zero
                const d = v >= 0 ? `M${x},${top + hgt} V${top + r} q0,-${r} ${r},-${r} h${bw - 2 * r} q${r},0 ${r},${r} V${top + hgt} Z` : `M${x},${top} V${top + hgt - r} q0,${r} ${r},${r} h${bw - 2 * r} q${r},0 ${r},-${r} V${top} Z`
                return hgt > 0.5 ? <path key={s.key} d={d} fill={s.color} /> : null
              })}
              {(labels.length - 1 - i) % every === 0 && (
                <text x={PAD.left + band * i + band / 2} y={height - 8} className="fin-tick" textAnchor="middle">
                  {l}
                </text>
              )}
              <rect x={PAD.left + band * i} y={PAD.top} width={band} height={ih + PAD.bottom} fill="transparent" onMouseEnter={() => setHover(i)} onClick={() => setHover(i)} />
            </g>
          )
        })}
      </svg>
      {hover != null && <Tip x={PAD.left + band * hover + band / 2} w={w} title={labels[hover]!} rows={series.map((s) => ({ color: s.color, label: s.label, value: s.values[hover] ?? 0 }))} fmt={fmt} />}
    </div>
  )
}

/** Linhas de evolução (um ponto por mês), com a linha vertical e a dica ao passar. */
export function LinesChart({ labels, series, height = H, fmt = fmtBRL, tick = fmtShort, zero = true }: { labels: string[]; series: (Series & { dashed?: boolean })[]; height?: number; fmt?: (n: number) => string; tick?: (n: number) => string; /** o eixo começa no zero (padrão); sem, fica perto dos valores (peso, medidas) */ zero?: boolean }) {
  const [ref, w] = useWidth<HTMLDivElement>()
  const [hover, setHover] = useState<number | null>(null)
  const all = series.flatMap((s) => s.values)
  const ticks = zero ? ticksOf(Math.min(0, ...all), Math.max(1, ...all)) : ticksOf(Math.min(...all), Math.max(...all), false)
  const lo = ticks[0]!
  const hi = ticks[ticks.length - 1]!
  const iw = Math.max(10, w - PAD.left - PAD.right)
  const ih = height - PAD.top - PAD.bottom
  const y = (v: number) => PAD.top + ih - ((v - lo) / (hi - lo || 1)) * ih
  const x = (i: number) => PAD.left + (labels.length <= 1 ? iw / 2 : (i / (labels.length - 1)) * iw)
  const every = Math.ceil(labels.length / Math.max(1, Math.floor(iw / 46)))
  const pick = (clientX: number, el: Element) => {
    const r = el.getBoundingClientRect()
    const rel = clientX - r.left - PAD.left
    const i = labels.length <= 1 ? 0 : Math.round((rel / iw) * (labels.length - 1))
    setHover(Math.max(0, Math.min(labels.length - 1, i)))
  }
  return (
    <div ref={ref} className="fin-plot" onMouseLeave={() => setHover(null)}>
      <svg width={w} height={height} role="img" aria-label={`Gráfico de linhas: ${series.map((s) => s.label).join(', ')}`} onMouseMove={(e) => pick(e.clientX, e.currentTarget)} onClick={(e) => pick(e.clientX, e.currentTarget)}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={w - PAD.right} y1={y(t)} y2={y(t)} className={t === 0 ? 'fin-axis' : 'fin-grid'} />
            <text x={PAD.left - 8} y={y(t)} className="fin-tick" textAnchor="end" dominantBaseline="middle">
              {tick(t)}
            </text>
          </g>
        ))}
        {labels.map((l, i) =>
          (labels.length - 1 - i) % every === 0 ? (
            <text key={l + i} x={x(i)} y={height - 8} className="fin-tick" textAnchor="middle">
              {l}
            </text>
          ) : null,
        )}
        {hover != null && <line x1={x(hover)} x2={x(hover)} y1={PAD.top} y2={PAD.top + ih} className="fin-crosshair" />}
        {series.map((s) => (
          <g key={s.key}>
            <polyline points={s.values.map((v, i) => `${x(i)},${y(v)}`).join(' ')} fill="none" stroke={s.color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" strokeDasharray={s.dashed ? '5 4' : undefined} />
            {(labels.length <= 13 || hover != null) &&
              s.values.map((v, i) => (labels.length <= 13 || i === hover ? <circle key={i} cx={x(i)} cy={y(v)} r={i === hover ? 4.5 : 3} fill={s.color} className="fin-dot" /> : null))}
          </g>
        ))}
      </svg>
      {hover != null && <Tip x={x(hover)} w={w} title={labels[hover]!} rows={series.map((s) => ({ color: s.color, label: s.label, value: s.values[hover] ?? 0 }))} fmt={fmt} />}
    </div>
  )
}

function Tip({ x, w, title, rows, fmt = fmtBRL }: { x: number; w: number; title: string; rows: { color: string; label: string; value: number }[]; fmt?: (n: number) => string }) {
  const left = Math.max(4, Math.min(w - 190, x - 95))
  return (
    <div className="fin-tip" style={{ left }} role="status">
      <b>{title}</b>
      {rows.map((r) => (
        <span key={r.label}>
          <i style={{ background: r.color }} aria-hidden />
          {r.label}
          <em>{fmt(r.value)}</em>
        </span>
      ))}
    </div>
  )
}

/** Rosca das categorias, com a lista ao lado (nome, valor e %). A cor é a da própria categoria. */
export function DonutList({ items, total }: { items: { key: string; label: string; color: string; value: number; sub?: string }[]; total: number }) {
  const [hover, setHover] = useState<string | null>(null)
  const R = 54
  const C = 2 * Math.PI * R
  let acc = 0
  return (
    <div className="fin-donut">
      <svg viewBox="0 0 140 140" className="fin-donut-svg" role="img" aria-label="Divisão por categoria">
        <circle cx="70" cy="70" r={R} className="fin-donut-track" />
        {items.map((it) => {
          const frac = total ? it.value / total : 0
          const len = Math.max(0, frac * C - (items.length > 1 ? 2 : 0))
          const el = (
            <circle key={it.key} cx="70" cy="70" r={R} fill="none" stroke={it.color} strokeWidth={hover === it.key ? 18 : 14} strokeDasharray={`${len} ${C}`} strokeDashoffset={-acc * C} transform="rotate(-90 70 70)" onMouseEnter={() => setHover(it.key)} onMouseLeave={() => setHover(null)} />
          )
          acc += frac
          return el
        })}
        <text x="70" y="66" textAnchor="middle" className="fin-donut-total">
          {fmtShort(total)}
        </text>
        <text x="70" y="84" textAnchor="middle" className="fin-tick">
          no total
        </text>
      </svg>
      <ul className="fin-donut-list">
        {items.map((it) => (
          <li key={it.key} className={cn(hover === it.key && 'is-hover')} onMouseEnter={() => setHover(it.key)} onMouseLeave={() => setHover(null)}>
            <i style={{ background: it.color }} aria-hidden />
            <span className="min-w-0 flex-1 truncate">
              {it.label}
              {it.sub && <small> · {it.sub}</small>}
            </span>
            <b>{fmtBRL(it.value)}</b>
            <em>{total ? Math.round((it.value / total) * 100) : 0}%</em>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Barra de progresso (limites, meta da reserva). */
export function Meter({ pct, level, label }: { pct: number; level?: 'ok' | 'perto' | 'acima'; label: string }) {
  return (
    <div className={cn('fin-meter', level && `is-${level}`)} role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(Math.min(100, pct))}>
      <i style={{ width: `${Math.max(0, Math.min(100, pct))}%` }} />
    </div>
  )
}
