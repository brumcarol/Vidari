import { useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { Checkbox, Dialog, ItemRow, StatusBadge } from '@/design-system/components'
import { MoonPhaseIcon } from '@/design-system/icons/ornaments'
import { LOCALE } from '@/config/locale'
import { calendarItemsOn, type CalendarItem } from '@/domain/calendar'
import { useCalendarData, useToggleCalendarItem } from '@/domain/calendar-hooks'
import { useSpiritualForDay } from '@/domain/day'
import { describeHabit, habitDueOn } from '@/domain/habits'
import { useToggleHabit } from '@/domain/hooks'
import { effectiveStatus } from '@/domain/statuses'
import { addDaysISO, formatTime, todayISO, toISODateInTZ, formatHM } from '@/lib/format'
import { moonDay, moonDayLabel, principalPhasesBetween } from '@/lib/moon'
import type { ReactNode } from 'react'
import { ItemDialog, type ItemTarget } from '../calendar/ItemDialog'
import { DayMarkList } from '../calendar/DayMarks'
import { FolgaToggle } from '../calendar/Folga'
import { OrderedItems, useCalendarOrder } from '../calendar/CalendarOrder'

const titleFmt = new Intl.DateTimeFormat(LOCALE.language, {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
})

/** Mini página do dia: tudo daquela data, com check no que foi feito. */
export function DayDialog({ date, onOpenChange }: { date: string | null; onOpenChange: (o: boolean) => void }) {
  return (
    <Dialog open={!!date} onOpenChange={onOpenChange} title={date ? capitalize(titleFmt.format(new Date(date + 'T12:00:00Z'))) : ''} eyebrow={date === todayISO() ? 'Hoje' : date === addDaysISO(todayISO(), 1) ? 'Amanhã' : undefined}>
      {date && <DayContent date={date} />}
    </Dialog>
  )
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const timeOf = (i: CalendarItem) => (i.start ? `${formatHM(i.start)}${i.end ? `–${formatHM(i.end)}` : ''}` : '')

function DayContent({ date }: { date: string }) {
  const today = todayISO()
  const { data } = useCalendarData()
  const toggle = useToggleCalendarItem(data.tasks)
  const toggleHabit = useToggleHabit()
  const { items: spiritual } = useSpiritualForDay(date)
  const items = useMemo(() => calendarItemsOn(data, date, null), [data, date])
  const events = items.filter((i) => i.kind === 'event')
  const tasks = items.filter((i) => i.kind === 'task')
  const routine = items.filter((i) => i.kind === 'routine')
  // hábitos do dia: os diários e os de dia fixo (os "X vezes" ficam na página Hábitos)
  const habits = useMemo(
    () =>
      data.habits
        .filter((h) => !h.archived && habitDueOn(h, date))
        .sort((a, b) => a.position - b.position)
        .map((h) => ({
          habit: h,
          log: data.habitLogs.find((l) => l.habitId === h.id && l.date === date) ?? null,
        })),
    [data.habits, data.habitLogs, date],
  )
  const exact = useMemo(() => principalPhasesBetween(date, date, toISODateInTZ), [date])
  const moon = moonDay(date, exact)
  const future = date > today
  const order = useCalendarOrder('dia-detalhe')
  const [target, setTarget] = useState<ItemTarget | null>(null)
  const open = (i: CalendarItem) => setTarget({ kind: i.kind, id: i.id, date })

  return (
    <div className="flex flex-col gap-4 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <p className="m-0 flex items-center gap-2 text-muted">
          <MoonPhaseIcon phase={moon.phase} className="h-5 w-5" /> {moonDayLabel(moon, formatTime)}
        </p>
        <span className="ml-auto">
          <FolgaToggle date={date} />
        </span>
      </div>
      <Section title="Compromissos" empty="Nenhum compromisso" count={events.length}>
        <OrderedItems items={order.sort(events)} order={order} row={(e, handle, rp) => (
          <ItemRow key={e.key} pillar={e.pillar} color={e.color} reorderId={rp['data-reorder-id']} className={rp.className}>
            {handle}
            <span className="item-meta min-w-[4.5rem] shrink-0 whitespace-nowrap">{timeOf(e) || 'Dia todo'}</span>
            <ItemTitle item={e} onOpen={open} />
            {e.origin !== 'Compromisso' && <span className="item-meta">{e.origin.replace('Compromisso · ', '')}</span>}
          </ItemRow>
        )} />
      </Section>
      <Section title="Tarefas" empty="Nenhuma tarefa neste dia" count={tasks.length}>
        <OrderedItems items={order.sort(tasks)} order={order} row={(i, handle, rp) => {
          const t = data.tasks.find((x) => x.id === i.id)!
          const status = effectiveStatus(t, today)
          return (
            <ItemRow key={i.key} pillar={i.pillar} color={i.color} done={i.done} reorderId={rp['data-reorder-id']} className={rp.className}>
              {handle}
              <Checkbox checked={i.done} onChange={(v) => toggle(i, date, v)} label={`Concluir: ${i.title}`} />
              {i.start && <span className="item-meta w-11">{formatHM(i.start)}</span>}
              <ItemTitle item={i} onOpen={open} />
              <span className="item-meta">{i.origin}</span>
              {status === 'atrasado' && <StatusBadge status={status} />}
            </ItemRow>
          )
        }} />
      </Section>
      <Section title="Rotina" empty="Nenhuma atividade na rotina" count={routine.length}>
        <OrderedItems items={order.sort(routine)} order={order} row={(i, handle, rp) => (
          <ItemRow key={i.key} pillar={i.pillar} color={i.color} done={i.done} reorderId={rp['data-reorder-id']} className={rp.className}>
            {handle}
            <Checkbox checked={i.done} onChange={(v) => toggle(i, date, v)} label={`Concluir: ${i.title}`} />
            <span className="item-meta w-11">{formatHM(i.start)}</span>
            <ItemTitle item={i} onOpen={open} />
          </ItemRow>
        )} />
      </Section>
      {habits.length > 0 && (
        <Section title="Hábitos" empty="" count={habits.length}>
          {habits.map(({ habit, log }) => (
            <ItemRow key={habit.id} pillar={habit.pillar} done={!!log?.done}>
              {future ? (
                <span className="inline-block h-[1.125rem] w-[1.125rem] shrink-0" aria-hidden="true" />
              ) : (
                <Checkbox checked={!!log?.done} onChange={(v) => toggleHabit(habit.id, date, log?.id ?? null, v)} label={`Feito: ${habit.name}`} />
              )}
              <span className="item-title">{habit.name}</span>
              <span className="item-meta">{future ? describeHabit(habit) : log?.done ? 'feito' : date < today ? 'não feito' : 'a fazer'}</span>
            </ItemRow>
          ))}
        </Section>
      )}
      {spiritual.length > 0 && (
        <Section title="Conexões espirituais" empty="" count={spiritual.length}>
          {spiritual.map((s) => (
            <ItemRow key={s.id} pillar="espiritualidade">
              <span className="item-meta w-11">{s.time ?? ''}</span>
              <span className="item-title">{s.title || s.type}</span>
              {s.durationMinutes != null && <span className="item-meta">{s.durationMinutes} min</span>}
            </ItemRow>
          ))}
        </Section>
      )}
      <DayMarkList date={date} listed={['espiritual']} />
      <Link to="/calendario" search={{ visao: 'dia', data: date }} className="self-end text-sm text-brand no-underline hover:underline">
        Abrir no Calendário
      </Link>
      <ItemDialog target={target} onClose={() => setTarget(null)} />
    </div>
  )
}

function Section({ title, empty, count, children }: { title: string; empty: string; count: number; children: ReactNode }) {
  return (
    <section>
      <h3 className="mb-1 mt-0 text-[0.8125rem] font-semibold text-muted">{title}</h3>
      {count === 0 ? <p className="m-0 text-muted">{empty}</p> : children}
    </section>
  )
}

function ItemTitle({ item, onOpen }: { item: CalendarItem; onOpen: (i: CalendarItem) => void }) {
  return (
    <button type="button" className="item-title item-title-btn" onClick={() => onOpen(item)}>
      {item.title}
    </button>
  )
}
