import { useMemo } from 'react'
import { CalendarSearch, ChevronLeft, ChevronRight } from 'lucide-react'
import { Checkbox } from '@/design-system/components'
import { calendarItemsAt, type CalendarData, type CalendarItem } from '@/domain/calendar'
import { WEEK_LEVELS, type CalLevel } from '@/domain/calendar-rules'
import { weekStartOf } from '@/domain/habits'
import { addDaysISO, formatTime, toISODateInTZ, formatHM } from '@/lib/format'
import { moonDay, principalPhasesBetween } from '@/lib/moon'
import type { DayMark } from '@/domain/day-marks'
import { DayMarkIcons } from './DayMarks'
import { cn } from '@/lib/cn'
import { MoonMark, itemStyle, WEEKDAY_NAMES } from './shared'
import { FolgaMark } from './Folga'
import { useFolga } from './useFolga'
import { ItemPencil } from './ItemPencil'
import { OrderedItems, useCalendarOrder } from './CalendarOrder'
import { DayWeatherMark } from '../weather/WeatherParts'

/** Número da semana no ano (a semana começa no domingo, como no resto do Vidari). */
export function weekOfYear(sunday: string) {
  const jan1 = new Date(`${sunday.slice(0, 4)}-01-01T12:00:00Z`)
  const first = new Date(jan1.getTime() - jan1.getUTCDay() * 86400000)
  return Math.floor((new Date(`${sunday}T12:00:00Z`).getTime() - first.getTime()) / (7 * 86400000)) + 1
}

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
  levels = WEEK_LEVELS,
  date,
  today,
  onDate,
  onOpenDay,
  onOpenMoon,
  onToggle,
  onOpenItem,
  marks,
}: {
  data: CalendarData
  /** o que mostrar: mensal, semanal e diário, cada um ligado ou não */
  levels?: CalLevel[]
  date: string
  today: string
  onDate: (iso: string) => void
  onOpenDay: (iso: string) => void
  onOpenMoon: (at: Date) => void
  onToggle: (item: CalendarItem, date: string, done: boolean) => void
  onOpenItem: (item: CalendarItem, date: string) => void
  marks?: (iso: string) => DayMark[]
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
          items: calendarItemsAt(data, iso, levels),
        }
      }),
    [start, exact, data, levels],
  )
  const fmt = (iso: string) => rangeFmt.format(new Date(iso + 'T12:00:00Z')).replace('.', '')

  return (
    <section className="card week-view min-w-0">
      <div className="cal-nav week-nav">
        <button type="button" className="icon-btn" onClick={() => onDate(addDaysISO(start, -7))} aria-label="Semana anterior">
          <ChevronLeft className="h-5 w-5" />
        </button>
        <h2 className="cal-title" aria-live="polite">
          {fmt(start)} a {fmt(end)}
          <small className="week-of-year">Semana {weekOfYear(start)}</small>
        </h2>
        <button type="button" className="icon-btn" onClick={() => onDate(addDaysISO(start, 7))} aria-label="Próxima semana">
          <ChevronRight className="h-5 w-5" />
        </button>
        <span className="week-go">
          {(today < start || today > end) && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => onDate(today)}>
              Esta semana
            </button>
          )}
          <label className="week-jump" title="Ir para a semana de um dia">
            <CalendarSearch className="h-4 w-4" aria-hidden />
            <span className="sr-only">Ir para a semana do dia</span>
            <input type="date" value={date} onChange={(e) => e.target.value && onDate(e.target.value)} />
          </label>
        </span>
      </div>
      <nav className="week-strip" aria-label="Dias da semana">
        {days.map(({ iso, items }, i) => {
          const checkable = items.filter((x) => x.checkable)
          return (
            <a key={iso} href={`#semana-${iso}`} className={cn('week-strip-day', iso === today && 'is-today')} onClick={(e) => { e.preventDefault(); document.getElementById(`semana-${iso}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }}>
              <span>{WEEKDAY_NAMES[i]!.slice(0, 3)}</span>
              <b>{Number(iso.slice(8))}</b>
              <small>{items.length ? (checkable.length ? `${checkable.filter((x) => x.done).length}/${checkable.length}` : items.length) : '—'}</small>
            </a>
          )
        })}
      </nav>
      <div className="week-grid">
        {days.map(({ iso, moon, items }, i) => {
          const off = folga.on(iso)
          return (
          <section key={iso} id={`semana-${iso}`} className={cn('week-col', iso === today && 'is-today', iso < today && 'is-past', off && 'is-folga')} aria-label={`${WEEKDAY_NAMES[i]}, dia ${Number(iso.slice(8))}`}>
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
              <DayWeatherMark date={iso} full />
            </header>
            {off && <FolgaMark />}
            {moon.exact && (
              <span className="phase-start">
                {moon.exact.name} · {formatTime(moon.exact.at)}
              </span>
            )}
            {marks && <DayMarkIcons marks={marks(iso)} max={9} />}
            {items.length === 0 && <p className="m-0 text-xs text-muted">Nada marcado.</p>}
            <OrderedItems
              items={order.sort(items)}
              order={order}
              className="flex flex-col gap-1.5"
              row={(it, handle, rp) => (
                <div key={it.key} {...rp} className={cn('week-item', it.kind === 'event' ? 'is-event' : 'is-activity', it.done && 'is-done', rp.className)} style={itemStyle(it)}>
                  {handle}
                  {it.checkable ? <Checkbox checked={it.done} onChange={(v) => onToggle(it, iso, v)} label={`Concluir: ${it.title}`} /> : <span className="week-item-dot" aria-hidden="true" />}
                  {it.start && (
                    <span className="week-item-time tabular-nums">
                      {formatHM(it.start)}
                      {it.end ? `–${formatHM(it.end)}` : ''}
                    </span>
                  )}
                  <button type="button" className="week-item-title text-left" onClick={() => onOpenItem(it, iso)}>
                    {it.title}
                  </button>
                  <span className="week-item-origin">{it.origin}</span>
                  <ItemPencil item={it} date={iso} className="week-item-pencil" />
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
