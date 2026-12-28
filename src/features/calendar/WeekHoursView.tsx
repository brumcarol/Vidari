import { useMemo } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { LOCALE } from '@/config/locale'
import { calendarItemsAt, layoutDay, type CalendarData, type CalendarItem } from '@/domain/calendar'
import { WEEK_LEVELS, type CalLevel } from '@/domain/calendar-rules'
import { Checkbox } from '@/design-system/components'
import { weekStartOf } from '@/domain/habits'
import { addDaysISO, formatHM } from '@/lib/format'
import { cn } from '@/lib/cn'
import { itemStyle, nowMinutes } from './shared'
import { FolgaMark } from './Folga'
import { useFolga } from './useFolga'
import { ItemPencil } from './ItemPencil'
import { DayWeatherMark } from '../weather/WeatherParts'

const WD = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
const rangeFmt = new Intl.DateTimeFormat(LOCALE.language, { day: 'numeric', month: 'short', timeZone: 'UTC' })
/** altura de 1 hora, em rem */
const HOUR = 3

/**
 * Semana em horas: 7 colunas com a grade de horas do "seu dia" (o mesmo da Diária).
 * Compromisso = bloco cheio; atividade = bloco claro com quadradinho; o que não tem horário fica em cima;
 * a linha vermelha marca a hora de agora; a folga deixa a coluna riscadinha.
 */
export function WeekHoursView({
  data,
  levels = WEEK_LEVELS,
  date,
  today,
  dayStart,
  dayEnd,
  onDate,
  onOpenDay,
  onToggle,
  onOpenItem,
}: {
  data: CalendarData
  /** o que mostrar: mensal, semanal e diário, cada um ligado ou não */
  levels?: CalLevel[]
  date: string
  today: string
  dayStart: number
  dayEnd: number
  onDate: (iso: string) => void
  onOpenDay: (iso: string) => void
  onToggle: (item: CalendarItem, date: string, done: boolean) => void
  onOpenItem: (item: CalendarItem, date: string) => void
}) {
  const folga = useFolga()
  const start = weekStartOf(date)
  const end = addDaysISO(start, 6)
  const from = Math.floor(dayStart / 60) * 60
  const to = Math.ceil(dayEnd / 60) * 60
  const hours = Array.from({ length: (to - from) / 60 }, (_, i) => from / 60 + i)
  const days = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => {
        const iso = addDaysISO(start, i)
        const items = calendarItemsAt(data, iso, levels)
        return { iso, untimed: items.filter((it) => !it.start), timed: layoutDay(items) }
      }),
    [data, start, levels],
  )
  const fmt = (iso: string) => rangeFmt.format(new Date(iso + 'T12:00:00Z')).replace('.', '')
  const top = (m: number) => `${((Math.max(m, from) - from) / 60) * HOUR}rem`
  const now = nowMinutes()
  const hasUntimed = days.some((d) => d.untimed.length > 0)

  const block = (it: CalendarItem, iso: string, compact = false) => (
    <div className={cn('wh-blk', it.kind === 'event' ? 'is-event' : 'is-activity', it.done && 'is-done', compact && 'is-compact')} style={itemStyle(it)}>
      {it.checkable && <Checkbox checked={it.done} onChange={(v) => onToggle(it, iso, v)} label={`Concluir: ${it.title}`} />}
      <button type="button" className="wh-blk-title" title={`${it.start ? `${formatHM(it.start)} · ` : ''}${it.title}`} onClick={() => onOpenItem(it, iso)}>
        {it.title}
        {it.start && !compact && <small>{formatHM(it.start)}</small>}
      </button>
      <ItemPencil item={it} date={iso} className="pencil-hover" />
    </div>
  )

  return (
    <section className="card min-w-0" aria-label="Semana em horas">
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
      <div className="wh-scroll">
        <div className="wh-grid">
          <span />
          {days.map(({ iso }) => (
            <button key={iso} type="button" className={cn('wh-head', iso === today && 'is-today')} onClick={() => onOpenDay(iso)} aria-label={`Abrir o dia ${Number(iso.slice(8))}`}>
              {WD[new Date(iso + 'T12:00:00Z').getUTCDay()]} <b>{Number(iso.slice(8))}</b> <DayWeatherMark date={iso} />
            </button>
          ))}
          {hasUntimed && (
            <>
              <span className="wh-label">sem hora</span>
              {days.map(({ iso, untimed }) => (
                <div key={iso} className="wh-untimed">
                  {untimed.map((it) => (
                    <div key={it.key}>{block(it, iso, true)}</div>
                  ))}
                </div>
              ))}
            </>
          )}
          <div className="wh-hours" style={{ height: `${hours.length * HOUR}rem` }} aria-hidden="true">
            {hours.map((h) => (
              <span key={h} style={{ top: `${(h - from / 60) * HOUR}rem` }}>
                {h}h
              </span>
            ))}
          </div>
          {days.map(({ iso, timed }) => {
            const off = folga.on(iso)
            return (
              <div key={iso} className={cn('wh-col', iso === today && 'is-today', off && 'is-folga')} style={{ height: `${hours.length * HOUR}rem`, backgroundSize: `100% ${HOUR}rem` }}>
                {off && (
                  <span className="wh-folga">
                    <FolgaMark compact />
                  </span>
                )}
                {timed
                  .filter((t) => t.end > from && t.start < to)
                  .map((t) => (
                    <div
                      key={t.item.key}
                      className="wh-pos"
                      style={{
                        top: top(t.start),
                        height: `calc(${((Math.min(t.end, to) - Math.max(t.start, from)) / 60) * HOUR}rem - 2px)`,
                        left: `${(t.col / t.cols) * 100}%`,
                        width: `${100 / t.cols}%`,
                      }}
                    >
                      {block(t.item, iso)}
                    </div>
                  ))}
                {iso === today && now >= from && now <= to && <i className="wh-now" style={{ top: top(now) }} aria-hidden="true" />}
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
