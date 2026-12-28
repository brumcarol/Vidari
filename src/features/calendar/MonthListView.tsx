import { useMemo } from 'react'
import { ChevronLeft, ChevronRight, MapPin } from 'lucide-react'
import { LOCALE } from '@/config/locale'
import { calendarItemsAt, type CalendarData, type CalendarItem } from '@/domain/calendar'
import { MONTH_LEVELS, type CalLevel } from '@/domain/calendar-rules'
import { Checkbox, PillGroup } from '@/design-system/components'
import { monthEndOf, monthStartOf } from '@/domain/habits'
import { PILLARS } from '@/domain/pillars'
import { addDaysISO, weekdayOfISO } from '@/lib/format'
import { cn } from '@/lib/cn'
import { capitalize, itemStyle, kindIcon, monthFmt, noon } from './shared'
import type { EventKind } from '@/domain/entities'
import { kindLabel } from '@/domain/eventKinds'
import { FolgaMark } from './Folga'
import { useFolga } from './useFolga'
import { ItemPencil } from './ItemPencil'
import { DayWeatherMark } from '../weather/WeatherParts'

const WD = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
const shortMonth = new Intl.DateTimeFormat(LOCALE.language, { month: 'short', timeZone: 'UTC' })
const KIND_LABEL: Record<CalendarItem['kind'], string> = { event: 'Compromisso', task: 'Tarefa', routine: 'Rotina', habit: 'Hábito', workout: 'Treino', meal: 'Refeição', shop: 'Lista de compras', visit: 'Visita', care: 'Saúde', spirit: 'Espiritualidade', fav: 'Favoritos do Mês', plan: 'Planejamento', central: 'Datas' }

const shiftMonth = (first: string, delta: number) => {
  const [y, m] = first.split('-').map(Number) as [number, number]
  return new Date(Date.UTC(y, m - 1 + delta, 1)).toISOString().slice(0, 10)
}

/**
 * Lista do mês: um dia embaixo do outro. Cada coisa por fora na cor do pilar (com o pilar e o horário)
 * e por dentro na mesma cor clarinha, com o quadradinho. A folga aparece riscadinha.
 */
export function MonthListView({
  data,
  levels = MONTH_LEVELS,
  date,
  today,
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
  onDate: (iso: string) => void
  onOpenDay: (iso: string) => void
  onToggle: (item: CalendarItem, date: string, done: boolean) => void
  onOpenItem: (item: CalendarItem, date: string) => void
}) {
  const folga = useFolga()
  const first = monthStartOf(date)
  const last = monthEndOf(date)
  const days = useMemo(() => {
    const out: { iso: string; items: CalendarItem[] }[] = []
    for (let iso = first; iso <= last; iso = addDaysISO(iso, 1)) out.push({ iso, items: calendarItemsAt(data, iso, levels) })
    return out
  }, [data, first, last, levels])
  const locationOf = (id: string) => data.events.find((e) => e.id === id)?.location ?? null
  const months = [-1, 0, 1, 2].map((d) => shiftMonth(first, d))

  return (
    <section className="card min-w-0" aria-label="Lista do mês">
      <div className="cal-nav">
        <button type="button" className="icon-btn" onClick={() => onDate(shiftMonth(first, -1))} aria-label="Mês anterior">
          <ChevronLeft className="h-5 w-5" />
        </button>
        <h2 className="cal-title" aria-live="polite">
          {capitalize(monthFmt.format(noon(first)))}
        </h2>
        <button type="button" className="icon-btn" onClick={() => onDate(shiftMonth(first, 1))} aria-label="Próximo mês">
          <ChevronRight className="h-5 w-5" />
        </button>
        <PillGroup active={first} className="ml-auto flex flex-wrap gap-1.5" role="group" aria-label="Escolher o mês">
          {months.map((m) => (
            <button key={m} type="button" className="chip" aria-pressed={m === first} onClick={() => onDate(m)}>
              {capitalize(shortMonth.format(noon(m)).replace('.', ''))}
            </button>
          ))}
        </PillGroup>
      </div>
      <ol className="mlist" aria-label="Dias do mês">
        {days.map(({ iso, items }) => {
          const off = folga.on(iso)
          return (
            <li key={iso} className={cn('mlist-day', iso === today && 'is-today', off && 'is-folga')}>
              <button type="button" className="mlist-date" onClick={() => onOpenDay(iso)} aria-label={`Abrir o dia ${Number(iso.slice(8))}`} aria-current={iso === today ? 'date' : undefined}>
                <b>{Number(iso.slice(8))}</b>
                <small>{WD[weekdayOfISO(iso)]}</small>
                <DayWeatherMark date={iso} />
              </button>
              <div className="mlist-items">
                {off && <FolgaMark />}
                {items.length === 0 && !off && <span className="mlist-empty">Nada marcado</span>}
                {items.map((i) => {
                  const top =
                    i.kind === 'event'
                      ? [kindLabel(i.eventKind), i.pillar ? PILLARS[i.pillar].name : null, i.start ? `${i.start}${i.end ? `–${i.end}` : ''}` : 'o dia todo']
                      : [i.pillar && !(i.origin ?? '').startsWith(PILLARS[i.pillar].name) ? PILLARS[i.pillar].name : null, i.origin || KIND_LABEL[i.kind], i.start]
                  const where = i.kind === 'event' ? locationOf(i.id) : null
                  return (
                    <div key={i.key} className={cn('mlist-it', i.kind === 'event' ? 'is-event' : 'is-activity', i.done && 'is-done')} style={itemStyle(i)}>
                      <div className="mlist-it-top">
                        {i.kind === 'event' && <KindIcon kind={i.eventKind} />}
                        {top.filter(Boolean).join(' · ')}
                      </div>
                      <div className="mlist-it-in">
                        {i.checkable && <Checkbox checked={i.done} onChange={(v) => onToggle(i, iso, v)} label={`Concluir: ${i.title}`} />}
                        <button type="button" className="mlist-it-title" onClick={() => onOpenItem(i, iso)}>
                          {i.title}
                          {where && (
                            <small>
                              <MapPin aria-hidden /> {where}
                            </small>
                          )}
                        </button>
                        <ItemPencil item={i} date={iso} className="ml-auto" />
                      </div>
                    </div>
                  )
                })}
              </div>
            </li>
          )
        })}
      </ol>
    </section>
  )
}

function KindIcon({ kind }: { kind?: EventKind }) {
  const Icon = kindIcon(kind)
  return <Icon className="h-3 w-3" aria-hidden />
}
