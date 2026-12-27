import { useMemo, type CSSProperties } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { calendarItemsOn, lateItemsOn, conflictsOf, durationLabel, freeSlots, fromMinutes, layoutDay, type CalendarData, type CalendarItem } from '@/domain/calendar'
import { cn } from '@/lib/cn'
import { addDaysISO, formatTime, toISODateInTZ } from '@/lib/format'
import { moonDay, principalPhasesBetween } from '@/lib/moon'
import { capitalize, longDayFmt, MoonMark, noon } from './shared'
import { DayHabits, DayList } from './DayList'
import { FolgaToggle } from './Folga'
import { DayLookCard } from '../wardrobe/DayLook'
import { DayEmotionCard } from '../diary/DayEmotion'
import { DayHealthCard } from '../health/DayHealth'
import { ResizeHandle, useStoredSize } from '../common/Resize'
import { Checkbox } from '@/design-system/components'
import { LateToggle, useLateShown } from '../common/LateToggle'
import { DayWeatherMark } from '../weather/WeatherParts'

/**
 * Visão diária (aprovada em 07/12, no estilo da Rotina da casa): o dia em Manhã, Tarde, Noite e Sem horário, uma linha por coisa.
 * Do lado, o Resumo do dia (feitos, livre, conflitos, com e sem horário, e o "seu dia", que fica salvo) e os Hábitos do dia.
 * No celular, os quadros vão para baixo.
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
  onlyDay,
}: {
  /** só os quadros do dia (resumo e hábitos), sem saúde, look e emoções (ex.: Calendário de Estudos) */
  onlyDay?: boolean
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
  const items = useMemo(() => calendarItemsOn(data, date, 'dia'), [data, date])
  const late = useMemo(() => (date === today ? lateItemsOn(data, today) : []), [data, date, today])
  const [showLate, setShowLate] = useLateShown('calendario')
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
  const listed = items.filter((i) => i.kind !== 'habit')
  // arrastar a beirada dos quadros do dia (21/12): o dia fica mais largo e os quadros mais estreitos, ou o contrário
  const side = useStoredSize('quadros-do-dia', 288, 220, 560)
  const timedCount = listed.filter((i) => i.start).length

  return (
    <div className="day-layout" style={{ '--side-w': `${side.size}px` } as CSSProperties}>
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
          <DayWeatherMark date={date} full big />
          <MoonMark moon={moon} size="md" onOpen={() => onOpenMoon(moon.exact?.at ?? new Date(date + 'T12:00:00-03:00'))} />
          {moon.exact ? `${moon.exact.name} às ${formatTime(moon.exact.at)}` : moon.name} · {moon.illumination}%
        </span>
        {date !== today && (
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => onDate(today)}>
            Hoje
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2">
        <FolgaToggle date={date} />
      </div>

      {checkable.length > 0 && (
        <div className="day-progress" role="progressbar" aria-label="Feitas do dia" aria-valuemin={0} aria-valuemax={checkable.length} aria-valuenow={doneCount} aria-valuetext={`${doneCount} de ${checkable.length} feitos`}>
          <i style={{ width: `${Math.round((doneCount / checkable.length) * 100)}%` }} />
        </div>
      )}

      <DayList items={items} data={data} date={date} today={today} conflictWith={conflictWith} onToggle={onToggle} onOpenItem={onOpenItem} />
      {late.length > 0 && (
        <section className="day-group mt-3" aria-label="Atrasadas">
          <div className="mb-1.5 flex items-center gap-2">
            <h3 className="day-group-title is-late m-0">Atrasadas</h3>
            <span className="ml-auto">
              <LateToggle count={late.length} shown={showLate} onChange={setShowLate} />
            </span>
          </div>
          {showLate && (
            <div className="flex flex-col gap-1.5">
              {late.map((i) => (
                <div key={i.key} className="week-item house-item is-late" style={{ '--p': i.color ?? 'var(--v-brand)' } as CSSProperties}>
                  <Checkbox checked={false} onChange={(v) => onToggle(i, date, v)} label={`Concluir: ${i.title}`} />
                  <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2 gap-y-0.5">
                    <button type="button" className="week-item-title text-left" onClick={() => onOpenItem(i, date)}>
                      {i.title}
                    </button>
                    <span className="house-item-meta">
                      atrasada · {i.lateLabel} · {i.origin}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </section>

    <ResizeHandle label="Largura dos quadros do dia" {...side} side="left" className="day-side-rs" />
    <aside className="day-side" aria-label="Quadros do dia">
      <section className="card" aria-label="Resumo do dia">
        <h2 className="card-title mb-2">Resumo do dia</h2>
        <div className="grid grid-cols-2 gap-2">
          <Stat value={`${doneCount} de ${checkable.length}`} label="feitos" wide />
          <Stat value={durationLabel(freeTotal) || '0min'} label="livres" title={free.map((f) => `${fromMinutes(f.from)}–${fromMinutes(f.to)}`).join(', ')} />
          <Stat
            value={String(conflicts.length)}
            label={conflicts.length === 1 ? 'conflito' : 'conflitos'}
            tone={conflicts.length ? 'late' : undefined}
            title={conflicts.map((c) => `${fromMinutes(c.from)}–${fromMinutes(c.to)}: “${c.a.title}” e “${c.b.title}”`).join('\n')}
          />
          <Stat value={String(timedCount)} label="com horário" />
          <Stat value={String(listed.length - timedCount)} label="sem horário" />
        </div>
        <DayWindow start={dayStart} end={dayEnd} onChange={onChangeWindow} />
      </section>
      <section className="card" aria-label="Hábitos de hoje">
        <h2 className="card-title mb-2">{date === today ? 'Hábitos de hoje' : 'Hábitos do dia'}</h2>
        <DayHabits items={items} date={date} today={today} onToggle={onToggle} onOpenItem={onOpenItem} />
      </section>
      {!onlyDay && (
        <>
          <DayHealthCard date={date} today={today} />
          <DayLookCard date={date} today={today} />
          <DayEmotionCard date={date} today={today} />
        </>
      )}
    </aside>
    </div>
  )
}

function Stat({ value, label, tone, title, wide }: { value: string; label: string; tone?: 'late'; title?: string; wide?: boolean }) {
  return (
    <div className={cn('stat-box', wide && 'col-span-2')} title={title || undefined}>
      <b className={cn('text-lg tabular-nums', tone === 'late' && 'text-[color:var(--v-status-atrasado)]')}>{value}</b>
      <span className="text-xs text-muted">{label}</span>
    </div>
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
    <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted">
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
