import { useMemo } from 'react'
import { ChevronLeft, ChevronRight, MapPin } from 'lucide-react'
import { LOCALE } from '@/config/locale'
import { calendarItemsOn, type CalendarData, type CalendarItem } from '@/domain/calendar'
import { Checkbox } from '@/design-system/components'
import { monthEndOf, monthStartOf } from '@/domain/habits'
import { PILLARS } from '@/domain/pillars'
import { addDaysISO, weekdayOfISO } from '@/lib/format'
import { cn } from '@/lib/cn'
import { capitalize, EVENT_KIND_ICONS, itemStyle, monthFmt, noon } from './shared'
import { EVENT_KIND_LABELS, type EventKind } from '@/domain/entities'
import { FolgaMark } from './Folga'
import { useFolga } from './useFolga'

const WD = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
const shortMonth = new Intl.DateTimeFormat(LOCALE.language, { month: 'short', timeZone: 'UTC' })
const KIND_LABEL: Record<CalendarItem['kind'], string> = { event: 'Compromisso', task: 'Tarefa', routine: 'Rotina', habit: 'Hábito' }

const shiftMonth = (first: string, delta: number) => {
  const [y, m] = first.split('-').map(Number) as [number, number]
  return new Date(Date.UTC(y, m - 1 + delta, 1)).toISOString().slice(0, 10)
}

/**
 * Lista do mês: um dia embaixo do outro. Compromisso = cartão cheio (com horário e local);
 * atividade (tarefa, rotina, hábito) = leve, com quadradinho. A folga aparece riscadinha.
 */
export function MonthListView({
  data,
  date,
  today,
  onDate,
  onOpenDay,
  onToggle,
  onOpenItem,
}: {
  data: CalendarData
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
    for (let iso = first; iso <= last; iso = addDaysISO(iso, 1)) out.push({ iso, items: calendarItemsOn(data, iso, 'mes') })
    return out
  }, [data, first, last])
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
        <div className="ml-auto flex flex-wrap gap-1.5" role="group" aria-label="Escolher o mês">
          {months.map((m) => (
            <button key={m} type="button" className="chip" aria-pressed={m === first} onClick={() => onDate(m)}>
              {capitalize(shortMonth.format(noon(m)).replace('.', ''))}
            </button>
          ))}
        </div>
      </div>
      <ol className="mlist" aria-label="Dias do mês">
        {days.map(({ iso, items }) => {
          const off = folga.on(iso)
          return (
            <li key={iso} className={cn('mlist-day', iso === today && 'is-today', off && 'is-folga')}>
              <button type="button" className="mlist-date" onClick={() => onOpenDay(iso)} aria-label={`Abrir o dia ${Number(iso.slice(8))}`} aria-current={iso === today ? 'date' : undefined}>
                <b>{Number(iso.slice(8))}</b>
                <small>{WD[weekdayOfISO(iso)]}</small>
              </button>
              <div className="mlist-items">
                {off && <FolgaMark kind={off} />}
                {items.length === 0 && !off && <span className="mlist-empty">Nada marcado</span>}
                {items.map((i) =>
                  i.kind === 'event' ? (
                    <div key={i.key} className={cn('mlist-ev', i.done && 'is-done')} style={itemStyle(i)}>
                      <div className="mlist-ev-top">
                        <span className="inline-flex items-center gap-1">
                          <KindIcon kind={i.eventKind} />
                          {EVENT_KIND_LABELS[i.eventKind ?? 'compromisso']}
                          {i.pillar ? ` · ${PILLARS[i.pillar].name}` : ''}
                        </span>
                        <span>{i.start ? `${i.start}${i.end ? `–${i.end}` : ''}` : 'o dia todo'}</span>
                      </div>
                      <button type="button" className="mlist-ev-title" onClick={() => onOpenItem(i, iso)}>
                        {i.title}
                        {locationOf(i.id) && (
                          <small>
                            <MapPin aria-hidden /> {locationOf(i.id)}
                          </small>
                        )}
                      </button>
                    </div>
                  ) : (
                    <div key={i.key} className={cn('mlist-act', i.done && 'is-done')} style={itemStyle(i)}>
                      {i.checkable && <Checkbox checked={i.done} onChange={(v) => onToggle(i, iso, v)} label={`Concluir: ${i.title}`} />}
                      <button type="button" className="mlist-act-title" onClick={() => onOpenItem(i, iso)}>
                        <b>{i.title}</b>
                        <small>
                          {i.start ? `${i.start} · ` : ''}
                          {i.origin || KIND_LABEL[i.kind]}
                        </small>
                      </button>
                    </div>
                  ),
                )}
              </div>
            </li>
          )
        })}
      </ol>
    </section>
  )
}

function KindIcon({ kind }: { kind?: EventKind }) {
  const Icon = EVENT_KIND_ICONS[kind ?? 'compromisso']
  return <Icon className="h-3 w-3" aria-hidden />
}
