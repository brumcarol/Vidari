import { useMemo } from 'react'
import { heatLevel, yearMonths, yearWeeks } from '@/domain/catalog'
import { inWeekOrder, weekLead } from '@/lib/format'
import { cn } from '@/lib/cn'
import { capitalize, noon } from '../calendar/shared'
import { Nav } from '../habits/views'
import { scrollToEnd } from './shared'

const monthNameFmt = new Intl.DateTimeFormat('pt-BR', { month: 'long', timeZone: 'UTC' })
const monthShortFmt = new Intl.DateTimeFormat('pt-BR', { month: 'short', timeZone: 'UTC' })
const dayFmt = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long', timeZone: 'UTC' })
const WD = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']

function YearNav({ year, today, onYear }: { year: number; today: string; onYear: (y: number) => void }) {
  const current = Number(today.slice(0, 4))
  return (
    <Nav
      label={String(year)}
      onPrev={() => onYear(year - 1)}
      onNext={() => onYear(year + 1)}
      prevLabel="Ano anterior"
      nextLabel="Próximo ano"
      extra={
        year !== current && (
          <button type="button" className="btn btn-secondary btn-sm ml-auto" onClick={() => onYear(current)}>
            Este ano
          </button>
        )
      }
    />
  )
}

function Legend({ color, unit }: { color: string; unit: string }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted" aria-hidden="true">
      menos
      {[0, 1, 2, 3, 4].map((l) => (
        <i key={l} className={cn('heat', `l${l}`)} style={{ '--heat': color } as React.CSSProperties} />
      ))}
      mais {unit}
    </div>
  )
}

/**
 * Ano inteiro: 12 meses de uma vez, com os dias mais cheios mais escuros.
 * `valueOf` diz quanto cada dia tem (compromissos, pendências, hábitos feitos…).
 */
export function YearView({
  year,
  today,
  onYear,
  valueOf,
  describe,
  onOpenDay,
  color = 'var(--v-brand)',
  unit,
  note,
}: {
  year: number
  today: string
  onYear: (y: number) => void
  valueOf: (iso: string) => number
  describe: (n: number) => string
  onOpenDay?: (iso: string) => void
  color?: string
  unit: string
  note: string
}) {
  const months = useMemo(() => yearMonths(year), [year])
  const values = useMemo(() => new Map(months.flatMap((m) => m.days).map((iso) => [iso, valueOf(iso)])), [months, valueOf])
  const max = Math.max(0, ...values.values())
  return (
    <section className="card min-w-0">
      <YearNav year={year} today={today} onYear={onYear} />
      <div className="year-grid">
        {months.map(({ month, days }) => (
          <section key={month} className="year-month" aria-label={capitalize(monthNameFmt.format(noon(month)))}>
            <h3 className="year-month-name">{capitalize(monthNameFmt.format(noon(month)))}</h3>
            <div className="year-days">
              {inWeekOrder(WD).map((w, i) => (
                <span key={i} className="year-wd" aria-hidden="true">
                  {w}
                </span>
              ))}
              {Array.from({ length: weekLead(month) }, (_, i) => (
                <span key={`v${i}`} />
              ))}
              {days.map((iso) => {
                const n = values.get(iso) ?? 0
                const label = `${dayFmt.format(noon(iso))}: ${describe(n)}`
                const cls = cn('heat year-day', `l${heatLevel(n, max)}`, iso === today && 'is-today')
                const style = { '--heat': color } as React.CSSProperties
                return onOpenDay ? (
                  <button key={iso} type="button" className={cls} style={style} title={label} aria-label={label} onClick={() => onOpenDay(iso)}>
                    {Number(iso.slice(8))}
                  </button>
                ) : (
                  <span key={iso} className={cls} style={style} title={label} role="img" aria-label={label}>
                    {Number(iso.slice(8))}
                  </span>
                )
              })}
            </div>
          </section>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <Legend color={color} unit={unit} />
        <p className="m-0 text-xs text-muted">{note}</p>
      </div>
    </section>
  )
}

/**
 * Mapa de calor do ano: cada quadradinho é um dia (colunas = semanas), na cor do pilar.
 */
export function HeatmapYear({
  year,
  today,
  onYear,
  valueOf,
  describe,
  color,
  unit,
  label,
}: {
  year: number
  today: string
  onYear?: (y: number) => void
  valueOf: (iso: string) => number
  describe: (n: number) => string
  color: string
  unit: string
  label: string
}) {
  const weeks = useMemo(() => yearWeeks(year), [year])
  const values = useMemo(() => new Map(weeks.flat().filter((d): d is string => !!d).map((iso) => [iso, valueOf(iso)])), [weeks, valueOf])
  const max = Math.max(0, ...values.values())
  return (
    <div className="flex min-w-0 flex-col gap-2">
      {onYear && <YearNav year={year} today={today} onYear={onYear} />}
      <div className="overflow-x-auto pb-1" ref={year === Number(today.slice(0, 4)) ? scrollToEnd : undefined}>
        <div className="heatmap" role="img" aria-label={label}>
          <span className="heatmap-wd" aria-hidden="true">
            {inWeekOrder(WD).map((w, i) => (
              <span key={i}>{i % 2 ? w : ''}</span>
            ))}
          </span>
          {weeks.map((week, i) => {
            const firstOfMonth = week.find((d) => d && d.endsWith('-01'))
            return (
              <span key={i} className="heatmap-col">
                <span className="heatmap-month" aria-hidden="true">
                  {firstOfMonth ? monthShortFmt.format(noon(firstOfMonth)).replace('.', '') : ''}
                </span>
                {week.map((iso, j) =>
                  iso ? (
                    <i
                      key={iso}
                      className={cn('heat heat-sq', `l${heatLevel(values.get(iso) ?? 0, max)}`, iso === today && 'is-today', iso > today && 'is-future')}
                      style={{ '--heat': color } as React.CSSProperties}
                      title={`${dayFmt.format(noon(iso))}: ${describe(values.get(iso) ?? 0)}`}
                    />
                  ) : (
                    <i key={`x${j}`} className="heat-sq is-empty" />
                  ),
                )}
              </span>
            )
          })}
        </div>
      </div>
      <Legend color={color} unit={unit} />
    </div>
  )
}
