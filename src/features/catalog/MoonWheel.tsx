import { useMemo } from 'react'
import { MoonPhaseIcon } from '@/design-system/icons/ornaments'
import type { CalendarItem } from '@/domain/calendar'
import { daysBetween, monthEndOf, monthStartOf } from '@/domain/habits'
import { formatTime, toISODateInTZ } from '@/lib/format'
import { moonDay, moonDayLabel, principalPhasesBetween } from '@/lib/moon'
import { cn } from '@/lib/cn'
import { capitalize, monthFmt, noon, itemStyle, pillarStyle } from '../calendar/shared'
import { Nav } from '../habits/views'
import { agendaDay } from './shared'

/**
 * Roda lunar: o mês como um círculo. No anel de fora, os dias (com um pontinho na cor
 * do pilar quando há algo marcado); no anel de dentro, a Lua de cada dia.
 * Embaixo, a lista do mês com a fase da Lua de cada compromisso e ritual.
 */
export function MoonWheelView({
  date,
  today,
  onDate,
  itemsOn,
  onOpenDay,
  onOpenMoon,
  onOpenItem,
}: {
  date: string
  today: string
  onDate: (iso: string) => void
  itemsOn: (iso: string) => CalendarItem[]
  onOpenDay: (iso: string) => void
  onOpenMoon: (at: Date) => void
  onOpenItem: (item: CalendarItem, iso: string) => void
}) {
  const first = monthStartOf(date)
  const last = monthEndOf(date)
  const exact = useMemo(() => principalPhasesBetween(first, last, toISODateInTZ), [first, last])
  const days = useMemo(() => daysBetween(first, last).map((iso) => ({ iso, moon: moonDay(iso, exact), items: itemsOn(iso) })), [first, last, exact, itemsOn])
  const shift = (d: number) => {
    const [y, m] = first.split('-').map(Number) as [number, number]
    onDate(new Date(Date.UTC(y, m - 1 + d, 1)).toISOString().slice(0, 10))
  }
  const n = days.length
  const at = (i: number, r: number) => {
    const a = (i / n) * 2 * Math.PI - Math.PI / 2
    return { left: `${50 + Math.cos(a) * r}%`, top: `${50 + Math.sin(a) * r}%` }
  }
  const phases = [...exact.entries()].sort(([a], [b]) => a.localeCompare(b))
  const listed = days.filter((d) => d.items.length)

  return (
    <section className="card min-w-0">
      <Nav
        label={capitalize(monthFmt.format(noon(first)))}
        onPrev={() => shift(-1)}
        onNext={() => shift(1)}
        prevLabel="Mês anterior"
        nextLabel="Próximo mês"
        extra={
          (today < first || today > last) && (
            <button type="button" className="btn btn-secondary btn-sm ml-auto" onClick={() => onDate(today)}>
              Este mês
            </button>
          )
        }
      />
      <div className="wheel-wrap">
        <div className="wheel" role="group" aria-label={`Roda lunar de ${monthFmt.format(noon(first))}`}>
          <i className="wheel-ring" aria-hidden="true" />
          {days.map(({ iso, moon, items }, i) => {
            const label = `Dia ${Number(iso.slice(8))}: ${moonDayLabel(moon, formatTime)}${items.length ? ` · ${items.length} ${items.length === 1 ? 'coisa marcada' : 'coisas marcadas'}` : ''}`
            return (
              <div key={iso} className="contents">
                <button
                  type="button"
                  className={cn('wheel-day', iso === today && 'is-today', moon.exact && 'is-phase')}
                  style={{ ...at(i, 44), ...pillarStyle(items[0]?.pillar) }}
                  title={label}
                  aria-label={`${label}. Abrir o dia`}
                  onClick={() => onOpenDay(iso)}
                >
                  {Number(iso.slice(8))}
                  {items.length > 0 && <i className="wheel-dot" aria-hidden="true" />}
                </button>
                <span className={cn('wheel-moon', moon.exact && 'is-phase')} style={at(i, 33)} aria-hidden="true">
                  <MoonPhaseIcon phase={moon.phase} className="h-full w-full" />
                </span>
              </div>
            )
          })}
          <div className="wheel-center">
            <b className="font-display text-lg">{capitalize(monthFmt.format(noon(first)).split(' ')[0]!)}</b>
            <ul className="m-0 flex list-none flex-col gap-0.5 p-0 text-xs">
              {phases.map(([iso, p]) => (
                <li key={iso}>
                  <button type="button" className="wheel-phase" onClick={() => onOpenMoon(p.at)}>
                    {p.name} · {Number(iso.slice(8))}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
      <h3 className="mb-1 mt-3 text-sm font-bold">No mês</h3>
      {listed.length === 0 ? (
        <p className="m-0 text-sm text-muted">Nada marcado neste mês.</p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-1 p-0">
          {listed.flatMap(({ iso, moon, items }) =>
            items.map((it) => (
              <li key={`${iso}-${it.key}`} className={cn('agenda-item', it.done && 'is-done')} style={itemStyle(it)}>
                <span className="wheel-list-moon" title={moon.name}>
                  <MoonPhaseIcon phase={moon.phase} className="h-4 w-4" />
                </span>
                <span className="agenda-time">{agendaDay(iso)}</span>
                <span className="flex min-w-0 flex-col">
                  <button type="button" className="pend-title text-left" onClick={() => onOpenItem(it, iso)}>
                    {it.title}
                  </button>
                  <span className="text-[0.6875rem] text-muted">
                    {moon.name}
                    {it.start ? ` · ${it.start}` : ''} · {it.origin}
                  </span>
                </span>
              </li>
            )),
          )}
        </ul>
      )}
    </section>
  )
}
