import { useMemo } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { calendarItemsOn, conflictsOf, durationLabel, freeSlots, fromMinutes, layoutDay, type CalendarData, type CalendarItem } from '@/domain/calendar'
import { addDaysISO, formatTime, toISODateInTZ } from '@/lib/format'
import { moonDay, principalPhasesBetween } from '@/lib/moon'
import { capitalize, longDayFmt, MoonMark, noon } from './shared'
import { DayList } from './DayList'
import { FolgaMark, FolgaToggle } from './Folga'
import { useFolga } from './useFolga'

/**
 * Visão diária (lista por período): o dia em Manhã, Tarde, Noite e Sem horário, com os hábitos no fim.
 * Em cima, etiquetas com o que já foi feito, os conflitos e o tempo livre (contado no "seu dia", que fica salvo).
 */
export function DayView({
  data,
  date,
  today,
  dayStart,
  dayEnd,
  onChangeWindow,
  onDate,
  onOpenMoon,
  onToggle,
  onOpenItem,
}: {
  data: CalendarData
  date: string
  today: string
  dayStart: number
  dayEnd: number
  onChangeWindow: (start: number, end: number) => void
  onDate: (iso: string) => void
  onOpenMoon: (at: Date) => void
  onToggle: (item: CalendarItem, date: string, done: boolean) => void
  onOpenItem: (item: CalendarItem, date: string) => void
}) {
  const off = useFolga().on(date)
  const items = useMemo(() => calendarItemsOn(data, date, 'dia'), [data, date])
  const timed = useMemo(() => layoutDay(items), [items])
  const conflicts = useMemo(() => conflictsOf(timed), [timed])
  const conflictWith = useMemo(() => {
    const m = new Map<string, string[]>()
    const add = (k: string, t: string) => m.set(k, [...(m.get(k) ?? []), t])
    for (const c of conflicts) {
      add(c.a.key, c.b.title)
      add(c.b.key, c.a.title)
    }
    return m
  }, [conflicts])
  const free = useMemo(() => freeSlots(timed, dayStart, dayEnd), [timed, dayStart, dayEnd])
  const freeTotal = free.reduce((s, f) => s + f.to - f.from, 0)
  const exact = useMemo(() => principalPhasesBetween(date, date, toISODateInTZ), [date])
  const moon = moonDay(date, exact)
  const checkable = items.filter((i) => i.checkable)
  const doneCount = checkable.filter((i) => i.done).length

  return (
    <section className="card day-card min-w-0" aria-label="O dia em lista">
      <div className="cal-nav">
        <button type="button" className="icon-btn" onClick={() => onDate(addDaysISO(date, -1))} aria-label="Dia anterior">
          <ChevronLeft className="h-5 w-5" />
        </button>
        <h2 className="cal-title" aria-live="polite">
          {capitalize(longDayFmt.format(noon(date)))}
        </h2>
        <button type="button" className="icon-btn" onClick={() => onDate(addDaysISO(date, 1))} aria-label="Próximo dia">
          <ChevronRight className="h-5 w-5" />
        </button>
        <span className="cal-nav-extra inline-flex items-center gap-1.5 text-xs font-semibold text-muted">
          <MoonMark moon={moon} size="md" onOpen={() => onOpenMoon(moon.exact?.at ?? new Date(date + 'T12:00:00-03:00'))} />
          {moon.exact ? `${moon.exact.name} às ${formatTime(moon.exact.at)}` : moon.name} · {moon.illumination}%
        </span>
        {date !== today && (
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => onDate(today)}>
            Hoje
          </button>
        )}
      </div>

      <ul className="day-tags" aria-label="Resumo do dia">
        {off && (
          <li>
            <FolgaMark kind={off} />
          </li>
        )}
        <li className="day-tag">
          {doneCount} de {checkable.length} feitos
        </li>
        {conflicts.length > 0 && (
          <li className="day-tag is-conflict" title={conflicts.map((c) => `${fromMinutes(c.from)}–${fromMinutes(c.to)}: “${c.a.title}” e “${c.b.title}”`).join('\n')}>
            {conflicts.length} {conflicts.length === 1 ? 'conflito' : 'conflitos'}
          </li>
        )}
        <li className="day-tag is-free" title={free.map((f) => `${fromMinutes(f.from)}–${fromMinutes(f.to)}`).join(', ')}>
          livre {durationLabel(freeTotal)}
        </li>
        <li className="ml-auto">
          <FolgaToggle date={date} />
        </li>
      </ul>

      {checkable.length > 0 && (
        <div className="day-progress" role="progressbar" aria-label="Feitas do dia" aria-valuemin={0} aria-valuemax={checkable.length} aria-valuenow={doneCount} aria-valuetext={`${doneCount} de ${checkable.length} feitos`}>
          <i style={{ width: `${Math.round((doneCount / checkable.length) * 100)}%` }} />
        </div>
      )}

      <DayList items={items} data={data} date={date} today={today} conflictWith={conflictWith} onToggle={onToggle} onOpenItem={onOpenItem} />

      <DayWindow start={dayStart} end={dayEnd} onChange={onChangeWindow} />
    </section>
  )
}

const HOUR_OPTIONS = Array.from({ length: 25 }, (_, h) => h)

function DayWindow({ start, end, onChange }: { start: number; end: number; onChange: (s: number, e: number) => void }) {
  const opt = (h: number) => (
    <option key={h} value={h * 60}>
      {String(h).padStart(2, '0')}h
    </option>
  )
  return (
    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
      <span>Tempo livre contado das</span>
      <select className="select-sm" aria-label="Início do seu dia" value={start} onChange={(e) => onChange(Number(e.target.value), Math.max(end, Number(e.target.value) + 60))}>
        {HOUR_OPTIONS.filter((h) => h < 24).map(opt)}
      </select>
      <span>às</span>
      <select className="select-sm" aria-label="Fim do seu dia" value={end} onChange={(e) => onChange(start, Number(e.target.value))}>
        {HOUR_OPTIONS.filter((h) => h * 60 > start).map(opt)}
      </select>
    </div>
  )
}
