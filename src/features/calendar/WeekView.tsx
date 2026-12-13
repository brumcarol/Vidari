import { useMemo } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Checkbox } from '@/design-system/components'
import { calendarItemsOn, type CalendarData, type CalendarItem } from '@/domain/calendar'
import { weekStartOf } from '@/domain/habits'
import { addDaysISO, formatTime, toISODateInTZ } from '@/lib/format'
import { moonDay, principalPhasesBetween } from '@/lib/moon'
import { cn } from '@/lib/cn'
import { MoonMark, itemStyle, WEEKDAY_NAMES } from './shared'
import { FolgaMark } from './Folga'
import { useFolga } from './useFolga'
import { ItemPencil } from './ItemPencil'
import { OrderedItems, useCalendarOrder } from './CalendarOrder'

const rangeFmt = new Intl.DateTimeFormat('pt-BR', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
})

/**
 * Visão semanal: os 7 dias lado a lado com tudo o que foi marcado para a semanal
 * (compromissos, tarefas de todas as páginas, rotina e hábitos de dias fixos), com check.
 */
export function WeekView({
  data,
  date,
  today,
  onDate,
  onOpenDay,
  onOpenMoon,
  onToggle,
  onOpenItem,
}: {
  data: CalendarData
  date: string
  today: string
  onDate: (iso: string) => void
  onOpenDay: (iso: string) => void
  onOpenMoon: (at: Date) => void
  onToggle: (item: CalendarItem, date: string, done: boolean) => void
  onOpenItem: (item: CalendarItem, date: string) => void
}) {
  const folga = useFolga()
  const order = useCalendarOrder('semana')
  const start = weekStartOf(date)
  const end = addDaysISO(start, 6)
  const exact = useMemo(() => principalPhasesBetween(start, end, toISODateInTZ), [start, end])
  const days = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => {
        const iso = addDaysISO(start, i)
        return {
          iso,
          moon: moonDay(iso, exact),
          items: calendarItemsOn(data, iso, 'semana'),
        }
      }),
    [start, exact, data],
  )
  const fmt = (iso: string) => rangeFmt.format(new Date(iso + 'T12:00:00Z')).replace('.', '')

  return (
    <section className="card min-w-0">
      <div className="cal-nav">
        <button type="button" className="icon-btn" onClick={() => onDate(addDaysISO(start, -7))} aria-label="Semana anterior">
          <ChevronLeft className="h-5 w-5" />
        </button>
        <h2 className="cal-title" aria-live="polite">
          {fmt(start)} a {fmt(end)}
        </h2>
        <button type="button" className="icon-btn" onClick={() => onDate(addDaysISO(start, 7))} aria-label="Próxima semana">
          <ChevronRight className="h-5 w-5" />
        </button>
        {(today < start || today > end) && (
          <button type="button" className="btn btn-secondary btn-sm ml-auto" onClick={() => onDate(today)}>
            Esta semana
          </button>
        )}
      </div>
      <div className="week-grid">
        {days.map(({ iso, moon, items }, i) => {
          const off = folga.on(iso)
          return (
          <section key={iso} className={cn('week-col', iso === today && 'is-today', off && 'is-folga')} aria-label={`${WEEKDAY_NAMES[i]}, dia ${Number(iso.slice(8))}`}>
            <header className="week-head">
              <button type="button" className="week-day" onClick={() => onOpenDay(iso)} aria-label={`Abrir ${WEEKDAY_NAMES[i]}, dia ${Number(iso.slice(8))}`}>
                <span className="week-wd">
                  {WEEKDAY_NAMES[i]}
                  {iso === today && <span className="sr-only"> · hoje</span>}
                </span>
                <span className="week-num" aria-current={iso === today ? 'date' : undefined}>
                  {Number(iso.slice(8))}
                </span>
              </button>
              <span className="inline-flex items-center gap-1.5">
                {items.some((x) => x.checkable) && (
                  <span className={cn('week-count', items.every((x) => !x.checkable || x.done) && 'is-all')} title="Feitas no dia">
                    {items.filter((x) => x.checkable && x.done).length}/{items.filter((x) => x.checkable).length}
                    <span className="sr-only"> feitas</span>
                  </span>
                )}
                <MoonMark moon={moon} size="md" onOpen={() => onOpenMoon(moon.exact?.at ?? new Date(iso + 'T12:00:00-03:00'))} />
              </span>
            </header>
            {off && <FolgaMark />}
            {moon.exact && (
              <span className="phase-start">
                {moon.exact.name} · {formatTime(moon.exact.at)}
              </span>
            )}
            {items.length === 0 && <p className="m-0 text-xs text-muted">Nada marcado.</p>}
            <OrderedItems
              items={order.sort(items)}
              order={order}
              className="flex flex-col gap-1.5"
              row={(it, handle, rp) => (
                <div key={it.key} {...rp} className={cn('week-item', it.kind === 'event' ? 'is-event' : 'is-activity', it.done && 'is-done', rp.className)} style={itemStyle(it)}>
                  {handle}
                  {it.checkable ? <Checkbox checked={it.done} onChange={(v) => onToggle(it, iso, v)} label={`Concluir: ${it.title}`} /> : <span className="week-item-dot" aria-hidden="true" />}
                  <span className="flex min-w-0 flex-col gap-0.5">
                    {it.start && (
                      <span className="text-[0.6875rem] font-semibold tabular-nums text-muted">
                        {it.start}
                        {it.end ? `–${it.end}` : ''}
                      </span>
                    )}
                    <button type="button" className="week-item-title text-left" onClick={() => onOpenItem(it, iso)}>
                      {it.title}
                    </button>
                    <span className="text-[0.6875rem] text-muted">{it.origin}</span>
                  </span>
                  <ItemPencil item={it} date={iso} className="ml-auto" />
                </div>
              )}
            />
          </section>
          )
        })}
      </div>
    </section>
  )
}
