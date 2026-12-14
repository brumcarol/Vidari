import { useState, type ReactNode } from 'react'
import { ChevronDown, ChevronLeft, ChevronRight, Repeat } from 'lucide-react'
import { cn } from '@/lib/cn'
import { addDaysISO, todayISO } from '@/lib/format'
import type { FinRecurrence } from '@/domain/entities'
import { addMonthsYM, daysInMonth, describeFrequency, firstDay, fmtBRL, fmtShort, monthLabel, monthName, monthShort, sum, weekStartSunday, ymOf, type YM } from '@/domain/finance'
import { Money, MonthNav } from './ui'
import { BarsChart, ChartBox, Legend, LinesChart, type Series } from './charts'

/** Data no jeito do Brasil: 14/12/2026 (ou 14/12 quando é deste ano). */
export function brDate(iso: string | null | undefined, short = false) {
  if (!iso) return '—'
  const [y, m, d] = iso.split('-')
  return short && y === todayISO().slice(0, 4) ? `${d}/${m}` : `${d}/${m}/${y}`
}
const WEEK = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']
export const weekdayName = (iso: string) => WEEK[new Date(`${iso}T12:00:00`).getDay()]!
/** "Hoje", "Ontem" ou "terça, 08/12". */
export function dayTitle(iso: string) {
  const today = todayISO()
  if (iso === today) return 'Hoje'
  if (iso === addDaysISO(today, -1)) return 'Ontem'
  if (iso === addDaysISO(today, 1)) return 'Amanhã'
  return `${weekdayName(iso)}, ${brDate(iso, true)}`
}

/** As cores das séries dos gráficos, em ordem fixa (validadas para daltonismo). */
export const S1 = 'var(--fin-s1)'
export const S2 = 'var(--fin-s2)'
export const S3 = 'var(--fin-s3)'

/** Uma linha que mostra que a coisa se repete. */
export function RepeatTag({ rec }: { rec: FinRecurrence | null | undefined }) {
  if (!rec) return null
  return (
    <span className="fin-repeat" title={`Repete: ${describeFrequency(rec)}`}>
      <Repeat aria-hidden />
      <span className="sr-only">Repete: </span>
      {describeFrequency(rec)}
    </span>
  )
}

/** Um bloco que abre e fecha (o dia dos gastos, o ano do histórico…). */
export function Fold({ head, children, defaultOpen = false, className }: { head: ReactNode; children: ReactNode; defaultOpen?: boolean; className?: string }) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <section className={cn('fin-fold', open && 'is-open', className)}>
      <button type="button" className="fin-fold-head" aria-expanded={open} onClick={() => setOpen(!open)}>
        <ChevronDown aria-hidden className="fin-fold-chev" />
        {head}
      </button>
      {open && <div className="fin-fold-body">{children}</div>}
    </section>
  )
}

/** Uma linha de registro: o que, detalhes, valor e ações. */
export function FinRow({ color, title, meta, value, side, onOpen, muted }: { color?: string; title: ReactNode; meta?: ReactNode; value: ReactNode; side?: ReactNode; onOpen?: () => void; muted?: boolean }) {
  return (
    <li className={cn('fin-row', muted && 'is-muted')} style={color ? ({ '--c': color } as React.CSSProperties) : undefined}>
      {side}
      <button type="button" className="fin-row-main" onClick={onOpen} disabled={!onOpen}>
        <span className="fin-row-title">{title}</span>
        {meta && <span className="fin-row-meta">{meta}</span>}
      </button>
      <span className="fin-row-value">{value}</span>
    </li>
  )
}

/** Calendário do mês (semana começando no domingo), com o total de cada dia. Tocar num dia mostra o que caiu nele. */
export interface DayEntry {
  key: string
  date: string
  amount: number
  label: string
  color: string
  tone?: 'ok' | 'wait' | 'late'
  onOpen: () => void
}
export function FinMonthGrid({ ym, onYm, entries, empty }: { ym: YM; onYm: (ym: YM) => void; entries: DayEntry[]; empty: string }) {
  const today = todayISO()
  const [day, setDay] = useState<string | null>(null)
  const start = weekStartSunday(firstDay(ym))
  const n = Math.ceil((daysInMonth(ym) + (new Date(`${firstDay(ym)}T12:00:00`).getDay())) / 7) * 7
  const days = Array.from({ length: n }, (_, i) => addDaysISO(start, i))
  const of = (iso: string) => entries.filter((e) => e.date === iso)
  const inMonth = entries.filter((e) => ymOf(e.date) === ym)
  const picked = day && ymOf(day) === ym ? day : null
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <MonthNav ym={ym} onChange={onYm} />
        <span className="ml-auto text-sm text-muted">
          {inMonth.length} {inMonth.length === 1 ? 'registro' : 'registros'} · <b className="text-ink">{fmtBRL(sum(inMonth.map((e) => e.amount)))}</b>
        </span>
      </div>
      <div className="fin-cal" role="grid" aria-label={monthLabel(ym)}>
        {WEEK.map((w) => (
          <span key={w} className="fin-cal-wd" role="columnheader">
            {w.slice(0, 3)}
          </span>
        ))}
        {days.map((iso) => {
          const list = of(iso)
          const total = sum(list.map((e) => e.amount))
          const out = ymOf(iso) !== ym
          return (
            <button
              key={iso}
              type="button"
              role="gridcell"
              className={cn('fin-cal-day', out && 'is-out', iso === today && 'is-today', picked === iso && 'is-picked', list.some((e) => e.tone === 'late') && 'has-late')}
              aria-label={`${brDate(iso)}: ${list.length ? `${list.length} ${list.length === 1 ? 'registro' : 'registros'}, ${fmtBRL(total)}` : 'nada'}`}
              aria-pressed={picked === iso}
              onClick={() => setDay(picked === iso ? null : iso)}
            >
              <span className="fin-cal-n">{Number(iso.slice(8))}</span>
              {list.length > 0 && (
                <>
                  <span className="fin-cal-dots" aria-hidden>
                    {list.slice(0, 4).map((e) => (
                      <i key={e.key} style={{ background: e.color }} />
                    ))}
                  </span>
                  <span className="fin-cal-total">{fmtShort(total)}</span>
                </>
              )}
            </button>
          )
        })}
      </div>
      {picked ? (
        <div className="card">
          <p className="m-0 mb-2 font-semibold">{dayTitle(picked)}</p>
          {of(picked).length ? (
            <ul className="fin-rows">
              {of(picked).map((e) => (
                <FinRow key={e.key} color={e.color} title={e.label} value={<Money value={e.amount} />} onOpen={e.onOpen} />
              ))}
            </ul>
          ) : (
            <p className="m-0 text-sm text-muted">Nada neste dia.</p>
          )}
        </div>
      ) : (
        !inMonth.length && <p className="m-0 text-sm text-muted">{empty}</p>
      )}
    </div>
  )
}

/** Um número grande com o nome em cima (os quadrinhos do ano). */
export function FinTile({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: 'good' | 'bad' | 'accent' }) {
  return (
    <div className={cn('fin-tile', tone && `is-${tone}`)}>
      <small>{label}</small>
      <b>{value}</b>
      {sub && <span>{sub}</span>}
    </div>
  )
}
/** ‹ ano › com os anos que têm registro. */
export function YearNav({ years, value, onChange }: { years: string[]; value: string; onChange: (y: string) => void }) {
  const i = years.indexOf(value)
  return (
    <div className="fin-month" role="group" aria-label="Ano">
      <button type="button" className="fin-month-btn" aria-label="Ano anterior" disabled={i <= 0} onClick={() => onChange(years[i - 1]!)}>
        <ChevronLeft aria-hidden />
      </button>
      <span className="fin-month-name fin-year-name" aria-live="polite">
        {value}
      </span>
      <button type="button" className="fin-month-btn" aria-label="Próximo ano" disabled={i >= years.length - 1} onClick={() => onChange(years[i + 1]!)}>
        <ChevronRight aria-hidden />
      </button>
    </div>
  )
}
export function TableToggle({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" className="fin-chart-toggle ml-auto" aria-pressed={on} onClick={() => onChange(!on)}>
      {on ? 'Ver em cartões' : 'Ver em tabela'}
    </button>
  )
}

/**
 * Histórico mês a mês de uma página (entradas, contas, gastos), no jeito dos Fechamentos (14/12): o ano em quadrinhos e no
 * gráfico, e cada mês numa linha com a comparação com o mês anterior. "Ver em tabela" mostra a tabela completa.
 */
export function MonthlyHistory({ title, rows, columns, color = S1 }: { title: string; rows: { ym: YM; values: number[] }[]; columns: string[]; color?: string }) {
  const years = [...new Set(rows.map((r) => r.ym.slice(0, 4)))]
  const [picked, setPicked] = useState<string | null>(null)
  const [asTable, setAsTable] = useState(false)
  if (!rows.length) return null
  const year = picked && years.includes(picked) ? picked : years[years.length - 1]!
  const list = rows.filter((r) => r.ym.startsWith(year))
  const series: Series[] = columns.slice(0, 3).map((c, i) => ({ key: c, label: c, color: [color, S2, S3][i]!, values: list.map((r) => r.values[i] ?? 0) }))
  const totals = columns.map((_, j) => sum(list.map((r) => r.values[j] ?? 0)))
  const withData = list.filter((r) => r.values[0])
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <YearNav years={years} value={year} onChange={setPicked} />
        <TableToggle on={asTable} onChange={setAsTable} />
      </div>
      <section className="card fin-year" aria-label={`${title}: ${year}`}>
        <div className="fin-year-head">
          <h2>{title}</h2>
          <span>{year}</span>
        </div>
        <div className="fin-tiles">
          {columns.map((c, j) => (
            <FinTile key={c} label={`${c} no ano`} value={fmtBRL(totals[j]!)} tone={j === 0 ? 'accent' : undefined} />
          ))}
          <FinTile label={`Média por mês (${columns[0]!.toLowerCase()})`} value={fmtBRL(withData.length ? totals[0]! / withData.length : 0)} sub={`${withData.length} ${withData.length === 1 ? 'mês com registro' : 'meses com registro'}`} />
        </div>
        {list.length > 1 && (
          <ChartBox title="Mês a mês" legend={<Legend series={series} />} table={{ head: ['Mês', ...columns], rows: list.map((r) => [monthLabel(r.ym), ...r.values.map(fmtBRL)]) }}>
            <BarsChart labels={list.map((r) => monthShort(r.ym))} series={series} />
          </ChartBox>
        )}
      </section>
      {asTable ? (
        <div className="fin-table-wrap card">
          <table className="fin-table">
            <thead>
              <tr>
                <th scope="col">Mês</th>
                {columns.map((c) => (
                  <th key={c} scope="col">
                    {c}
                  </th>
                ))}
                <th scope="col">vs. mês anterior</th>
              </tr>
            </thead>
            <tbody>
              {[...list].reverse().map((r) => {
                const d = diffOf(rows, r)
                return (
                  <tr key={r.ym}>
                    <th scope="row">{monthLabel(r.ym)}</th>
                    {r.values.map((v, j) => (
                      <td key={j}>{fmtBRL(v)}</td>
                    ))}
                    <td>{d == null ? '—' : `${d > 0 ? '+' : ''}${fmtBRL(d)}`}</td>
                  </tr>
                )
              })}
              <tr className="is-total">
                <th scope="row">Total de {year}</th>
                {totals.map((t, j) => (
                  <td key={j}>{fmtBRL(t)}</td>
                ))}
                <td />
              </tr>
            </tbody>
          </table>
        </div>
      ) : (
        [...list].reverse().map((r) => {
          const d = diffOf(rows, r)
          return (
            <div key={r.ym} className="card fin-mrow is-static" style={{ '--cols': columns.length + 1 } as React.CSSProperties}>
              <span className="fin-mrow-name">
                <b>{monthName(r.ym)}</b>
                {r.ym === ymOf(todayISO()) && <span className="fin-chip is-now">Em andamento</span>}
              </span>
              {r.values.map((v, j) => (
                <span key={j} className="fin-mrow-num">
                  <small>{columns[j]}</small>
                  {fmtBRL(v)}
                </span>
              ))}
              <span className="fin-mrow-num">
                <small>vs. mês anterior</small>
                {d == null || d === 0 ? '—' : `${d > 0 ? '↑ +' : '↓ −'}${fmtBRL(Math.abs(d))}`}
              </span>
            </div>
          )
        })
      )}
    </div>
  )
}
const diffOf = (rows: { ym: YM; values: number[] }[], r: { ym: YM; values: number[] }) => {
  const prev = rows.find((x) => x.ym === addMonthsYM(r.ym, -1))
  return prev ? sum([r.values[0] ?? 0, -(prev.values[0] ?? 0)]) : null
}

/** A evolução de um valor (linha), para os históricos. */
export function EvolutionChart({ title, sub, labels, series }: { title: string; sub?: string; labels: string[]; series: (Series & { dashed?: boolean })[] }) {
  const has = series.some((s) => s.values.some((v) => v !== 0))
  return (
    <ChartBox title={title} sub={sub} legend={<Legend series={series} />} table={{ head: ['', ...series.map((s) => s.label)], rows: labels.map((l, i) => [l, ...series.map((s) => fmtBRL(s.values[i] ?? 0))]) }} empty={has ? null : 'Sem valores registrados ainda.'}>
      <LinesChart labels={labels} series={series} />
    </ChartBox>
  )
}

/** Os meses de um ano até agora (para os históricos de cada página). */
export function monthsFrom(first: string | undefined, today = todayISO()): YM[] {
  if (!first) return []
  const out: YM[] = []
  const end = ymOf(today)
  for (let ym = ymOf(first); ym <= end && out.length < 600; ym = addMonthsYM(ym, 1)) out.push(ym)
  return out
}
