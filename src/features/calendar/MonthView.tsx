import { useMemo } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { calendarItemsAt, type CalendarData, type CalendarItem } from '@/domain/calendar'
import { MONTH_LEVELS, type CalLevel } from '@/domain/calendar-rules'
import { Checkbox } from '@/design-system/components'
import { monthEndOf, monthStartOf } from '@/domain/habits'
import { addDaysISO, formatTime, inWeekOrder, startOfWeekISO, toISODateInTZ, weekdayOfISO, weekLead, formatHM } from '@/lib/format'
import { moonDay, principalPhasesBetween } from '@/lib/moon'
import type { DayMark } from '@/domain/day-marks'
import { useMediaQuery } from '@/lib/useMediaQuery'
import { DayMarkIcons } from './DayMarks'
import { cn } from '@/lib/cn'
import { capitalize, longDayFmt, monthFmt, MoonMark, noon, itemStyle } from './shared'
import { FolgaMark } from './Folga'
import { useFolga } from './useFolga'
import { ItemPencil } from './ItemPencil'
import { OrderedItems, useCalendarOrder } from './CalendarOrder'
import { DayWeatherMark } from '../weather/WeatherParts'

const WEEK = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
const MAX_ITEMS = 3
/** o de todo dia vem por último: o que é só daquele dia aparece primeiro */
const everydayLast = (items: CalendarItem[]) => [...items.filter((i) => !i.everyday), ...items.filter((i) => i.everyday)]

/**
 * Visão mensal: os compromissos e tarefas marcados para o mensal, a Lua de cada dia
 * (anel e nome no dia exato das 4 fases principais), check em cada item e, ao tocar, a mini página do dia ou do item.
 */
export function MonthView({
  data,
  levels = MONTH_LEVELS,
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
  /** os ícones do que o dia tem (só no Calendário geral) */
  marks?: (iso: string) => DayMark[]
}) {
  const phone = useMediaQuery('(max-width: 47.99rem)')
  const folga = useFolga()
  const order = useCalendarOrder('mes')
  const first = monthStartOf(date)
  const last = monthEndOf(date)
  const gridStart = startOfWeekISO(first)
  const weeks = Math.ceil((weekLead(first) + Number(last.slice(8))) / 7)
  const exact = useMemo(() => principalPhasesBetween(first, last, toISODateInTZ), [first, last])
  const days = useMemo(
    () =>
      Array.from({ length: weeks * 7 }, (_, i) => {
        const iso = addDaysISO(gridStart, i)
        const inMonth = iso >= first && iso <= last
        return {
          iso,
          inMonth,
          moon: moonDay(iso, exact),
          items: inMonth ? calendarItemsAt(data, iso, levels) : [],
        }
      }),
    [weeks, gridStart, first, last, exact, data, levels],
  )
  const shift = (delta: number) => {
    const [y, m] = first.split('-').map(Number) as [number, number]
    const d = new Date(Date.UTC(y, m - 1 + delta, 1))
    onDate(d.toISOString().slice(0, 10))
  }

  return (
    <div className="flex flex-col gap-3">
      <section className="card min-w-0">
        <div className="cal-nav">
          <button type="button" className="icon-btn" onClick={() => shift(-1)} aria-label="Mês anterior">
            <ChevronLeft className="h-5 w-5" />
          </button>
          <h2 className="cal-title" aria-live="polite">
            {capitalize(monthFmt.format(noon(first)))}
          </h2>
          <button type="button" className="icon-btn" onClick={() => shift(1)} aria-label="Próximo mês">
            <ChevronRight className="h-5 w-5" />
          </button>
          {(today < first || today > last) && (
            <button type="button" className="btn btn-secondary btn-sm ml-auto" onClick={() => onDate(today)}>
              Hoje
            </button>
          )}
        </div>
        <div className="month-grid" role="grid" aria-label="Dias do mês">
          {inWeekOrder(WEEK).map((w) => (
            <span key={w} className="month-head" role="columnheader">
              {w}
            </span>
          ))}
          {days.map(({ iso, inMonth, moon, items }) => {
            const off = inMonth ? folga.on(iso) : null
            return (
            <div key={iso} className={cn('month-cell', !inMonth && 'is-out', iso === today && 'is-today', off && 'is-folga', (weekdayOfISO(iso) === 0 || weekdayOfISO(iso) === 6) && 'is-weekend')} role="gridcell">
              <button
                type="button"
                className="month-day"
                onClick={() => onOpenDay(iso)}
                aria-label={`${capitalize(longDayFmt.format(noon(iso)))}${items.length ? `, ${items.length} ${items.length === 1 ? 'item' : 'itens'}` : ''}${off ? ', folga' : ''}${moon.exact ? `, ${moon.exact.name} às ${formatTime(moon.exact.at)}` : ''}. Abrir o dia`}
              >
                <span className="month-num" aria-current={iso === today ? 'date' : undefined}>
                  {Number(iso.slice(8))}
                </span>
              </button>
              <span className="month-moon">
                <DayWeatherMark date={iso} />
                <MoonMark moon={moon} onOpen={() => onOpenMoon(moon.exact?.at ?? new Date(iso + 'T12:00:00-03:00'))} />
              </span>
              {off && <FolgaMark compact />}
              {inMonth && moon.exact && (
                <span className="phase-start">
                  {moon.exact.name} · {formatTime(moon.exact.at)}
                </span>
              )}
              {items.length > 0 && (
                <span className="month-items">
                  <OrderedItems
                    items={everydayLast(order.sort(items)).slice(0, MAX_ITEMS)}
                    order={order}
                    className="contents"
                    row={(i, handle, rp) => (
                      <span key={i.key} {...rp} className={cn('month-item', i.kind === 'event' ? 'is-event' : 'is-activity', i.done && 'is-done', rp.className)} style={itemStyle(i)}>
                        {handle}
                        {i.checkable && <Checkbox checked={i.done} onChange={(v) => onToggle(i, iso, v)} label={`Concluir: ${i.title}`} />}
                        <button type="button" className="month-item-title" onClick={() => onOpenItem(i, iso)}>
                          {i.start && <b>{formatHM(i.start)} </b>}
                          {i.title}
                        </button>
                        <ItemPencil item={i} date={iso} className="pencil-hover" />
                      </span>
                    )}
                  />
                  {items.length > MAX_ITEMS && <span className="month-more">+{items.length - MAX_ITEMS} mais</span>}
                </span>
              )}
              {items.length > 0 && (
                <span className="month-dots" aria-hidden="true">
                  {everydayLast(order.sort(items)).slice(0, 4).map((i) => (
                    <i key={i.key} style={itemStyle(i)} />
                  ))}
                </span>
              )}
              {inMonth && marks && <DayMarkIcons marks={marks(iso)} max={phone ? 6 : 7} />}
            </div>
            )
          })}
        </div>
      </section>
      <p className="m-0 text-xs text-muted">
        Toque no espaço vazio de um dia para abrir a mini página dele; num item, para abrir a mini página do item. No dia exato de cada fase principal, a Lua ganha um anel, com o nome e o horário.
      </p>
    </div>
  )
}
