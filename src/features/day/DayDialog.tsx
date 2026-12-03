import { Link } from '@tanstack/react-router'
import { Checkbox, Dialog, ItemRow, StatusBadge } from '@/design-system/components'
import { MoonPhaseIcon } from '@/design-system/icons/ornaments'
import { LOCALE } from '@/config/locale'
import { useEventsForDay, useRoutineForDay, useSpiritualForDay, useToggleRoutine } from '@/domain/day'
import { isOpen, useHabitsForDay, useTasks, useToggleTask } from '@/domain/hooks'
import { effectiveStatus } from '@/domain/statuses'
import { todayISO } from '@/lib/format'
import { moonInfo } from '@/lib/moon'
import { describeRule } from '@/lib/recurrence'
import type { ReactNode } from 'react'

const titleFmt = new Intl.DateTimeFormat(LOCALE.language, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })

/** Mini página do dia: compromissos, rotina, tarefas com prazo, hábitos e conexões espirituais daquela data. */
export function DayDialog({ date, onOpenChange }: { date: string | null; onOpenChange: (o: boolean) => void }) {
  return (
    <Dialog open={!!date} onOpenChange={onOpenChange} title={date ? capitalize(titleFmt.format(new Date(date + 'T12:00:00Z'))) : ''}>
      {date && <DayContent date={date} />}
    </Dialog>
  )
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

function DayContent({ date }: { date: string }) {
  const today = todayISO()
  const { events } = useEventsForDay(date)
  const routine = useRoutineForDay(date)
  const toggleRoutine = useToggleRoutine()
  const { tasks } = useTasks()
  const toggleTask = useToggleTask()
  const { items: habits } = useHabitsForDay(date)
  const { items: spiritual } = useSpiritualForDay(date)
  const due = tasks.filter((t) => t.dueDate === date && t.status !== 'cancelado')
  const moon = moonInfo(new Date(date + 'T12:00:00-03:00'))
  const isPast = date < today

  return (
    <div className="flex flex-col gap-4 text-sm">
      <p className="m-0 flex items-center gap-2 text-muted">
        <MoonPhaseIcon phase={moon.phase} className="h-5 w-5" /> {moon.name} · {moon.illumination}% iluminada
      </p>
      <Section title="Compromissos" empty="Nenhum compromisso" count={events.length}>
        {events.map((e) => (
          <ItemRow key={e.id} pillar={e.pillar}>
            <span className="item-meta min-w-[4.5rem] shrink-0 whitespace-nowrap">{e.allDay ? 'Dia todo' : `${e.startTime ?? ''}${e.endTime ? `–${e.endTime}` : ''}`}</span>
            <span className="item-title">{e.title}</span>
            {describeRule(e.recurrence) && <span className="item-meta">{describeRule(e.recurrence)}</span>}
          </ItemRow>
        ))}
      </Section>
      <Section title="Rotina" empty="Nenhuma atividade na rotina" count={routine.items.length}>
        {routine.items.map(({ block, log }) => (
          <ItemRow key={block.id} pillar={block.pillar} done={!!log?.done}>
            <Checkbox checked={!!log?.done} onChange={(v) => toggleRoutine(block.id, date, log?.id ?? null, v)} label={`Concluir: ${block.title}`} />
            <span className="item-meta w-11">{block.startTime}</span>
            <span className="item-title">{block.title}</span>
          </ItemRow>
        ))}
      </Section>
      <Section title="Tarefas com prazo" empty="Nenhuma tarefa com prazo neste dia" count={due.length}>
        {due.map((t) => (
          <ItemRow key={t.id} pillar={t.pillar} done={t.status === 'concluido'}>
            <Checkbox checked={t.status === 'concluido'} onChange={(v) => toggleTask(t, v)} label={`Concluir: ${t.title}`} />
            <span className="item-title">{t.title}</span>
            {isOpen(t) && <StatusBadge status={effectiveStatus(t, today)} />}
          </ItemRow>
        ))}
      </Section>
      {habits.length > 0 && (
        <Section title="Hábitos" empty="" count={habits.length}>
          {habits.map(({ habit, log }) => (
            <ItemRow key={habit.id} pillar={habit.pillar} done={!!log?.done}>
              <span className="item-title">{habit.name}</span>
              <span className="item-meta">{log?.done ? 'feito' : isPast ? 'não feito' : 'a fazer'}</span>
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
      <Link to="/calendario" search={{ visao: 'dia', data: date }} className="self-end text-sm text-brand no-underline hover:underline">
        Abrir no Calendário
      </Link>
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
