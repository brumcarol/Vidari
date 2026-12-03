import { useMemo, useState, type ReactNode } from 'react'
import { AlertTriangle, CalendarDays, Pencil, Trash2 } from 'lucide-react'
import { Button, Checkbox, Dialog } from '@/design-system/components'
import { LOCALE } from '@/config/locale'
import { useRemove, useUpdate } from '@/data/hooks'
import { calendarItemsOn, conflictsOf, layoutDay, type CalendarItem, type CalendarItemKind } from '@/domain/calendar'
import { useCalendarData, useToggleCalendarItem } from '@/domain/calendar-hooks'
import { CALENDAR_VIEW_LABELS, type CalendarView } from '@/domain/entities'
import { isManualViews, viewsOf } from '@/domain/calendar-rules'
import { describeHabit } from '@/domain/habits'
import { routineRepeats } from '@/domain/routine'
import { pillarVar, PILLARS } from '@/domain/pillars'
import { useCollection } from '@/data/hooks'
import { durationLabel, leafKeys, routineMinutes, stepTree, toggleStep } from '@/domain/mini-routines'
import { useToggleRoutine } from '@/domain/day'
import { StepsChecklist } from '../routine/StepsChecklist'
import { AREA_LABELS, isRecurring } from '@/domain/tasks'
import { dayMonth, todayISO } from '@/lib/format'
import { parseRule } from '@/lib/recurrence'
import { HabitDialog } from '../habits/HabitDialog'
import { TaskDialog } from '../pending/TaskDialog'
import { RoutineDialog } from '../routine/RoutineDialog'
import { EventDialog } from './EventDialog'

export type ItemTarget = { kind: CalendarItemKind; id: string; date: string }

const KIND_LABEL: Record<CalendarItemKind, string> = {
  event: 'Compromisso',
  task: 'Tarefa',
  routine: 'Rotina',
  habit: 'Hábito',
}
const whenFmt = new Intl.DateTimeFormat(LOCALE.language, {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
})
const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
/** "Mensal, Semanal e Diária (automático)" ou a escolha feita à mão */
const viewsText = (item: { views?: CalendarView[] | null; recurrence?: string | null }) =>
  viewsOf({ views: item.views ?? undefined, recurrence: item.recurrence })
    .map((x) => CALENDAR_VIEW_LABELS[x])
    .join(', ')
    .replace(/, ([^,]*)$/, ' e $1') + (isManualViews(item.views ?? undefined) ? '' : ' (automático)')

type Step = { ask: 'edit' | 'delete' } | { edit: 'all' | 'day' } | null

/**
 * Mini página de um item do Calendário (compromisso, tarefa, rotina ou hábito):
 * detalhes, check do dia, Editar, Ver o dia e Excluir.
 * Nos que se repetem, editar e excluir perguntam: "Só este dia" ou "Todos".
 */
export function ItemDialog({ target, onClose, onOpenDay }: { target: ItemTarget | null; onClose: () => void; onOpenDay?: (date: string) => void }) {
  const { data } = useCalendarData()
  const toggle = useToggleCalendarItem(data.tasks)
  const updEvent = useUpdate('events')
  const updTask = useUpdate('tasks')
  const updRoutine = useUpdate('routine_blocks')
  const rmEvent = useRemove('events')
  const rmTask = useRemove('tasks')
  const rmRoutine = useRemove('routine_blocks')
  const [step, setStep] = useState<Step>(null)

  const date = target?.date ?? ''
  const dayItems = useMemo(() => (target ? calendarItemsOn(data, date, null) : []), [data, date, target])
  const item = target ? (dayItems.find((i) => i.kind === target.kind && i.id === target.id) ?? null) : null
  const event = target?.kind === 'event' ? (data.events.find((e) => e.id === target.id) ?? null) : null
  const task = target?.kind === 'task' ? (data.tasks.find((t) => t.id === target.id) ?? null) : null
  const block = target?.kind === 'routine' ? (data.routine.find((b) => b.id === target.id) ?? null) : null
  const habit = target?.kind === 'habit' ? (data.habits.find((h) => h.id === target.id) ?? null) : null
  const repeats = event ? !!parseRule(event.recurrence) : task ? isRecurring(task) : block ? routineRepeats(block) : false

  const close = () => {
    setStep(null)
    onClose()
  }

  const editing = step && 'edit' in step ? step.edit : null
  const occurrence = editing === 'day' ? date : null
  if (editing) {
    const done = (o: boolean) => !o && close()
    if (event) return <EventDialog event={event} draft={null} occurrence={occurrence} onOpenChange={done} />
    if (task) return <TaskDialog task={task} draft={null} occurrence={occurrence} onOpenChange={done} />
    if (block) return <RoutineDialog block={block} draft={null} occurrence={occurrence} onOpenChange={done} />
    if (habit) return <HabitDialog habit={habit} creating={false} onOpenChange={done} />
  }

  const remove = (scope: 'day' | 'all') => {
    const skip = (list: string[] | undefined) => [...new Set([...(list ?? []), date])]
    if (event) {
      if (scope === 'day') updEvent.mutate({ id: event.id, patch: { exdates: skip(event.exdates) } })
      else rmEvent.mutate(event, 'Compromisso excluído')
    } else if (task) {
      if (scope === 'day') updTask.mutate({ id: task.id, patch: { exdates: skip(task.exdates) } })
      else rmTask.mutate(task, 'Tarefa excluída')
    } else if (block) {
      if (scope === 'day') updRoutine.mutate({ id: block.id, patch: { exdates: skip(block.exdates) } })
      else rmRoutine.mutate(block, 'Atividade excluída')
    }
    close()
  }
  const onEdit = () => (repeats ? setStep({ ask: 'edit' }) : setStep({ edit: 'all' }))
  const onDelete = () => (repeats ? setStep({ ask: 'delete' }) : remove('all'))

  const open = !!target && !!item
  const asking = step && 'ask' in step ? step.ask : null
  return (
    <Dialog open={open} onOpenChange={(o) => !o && close()} title={item?.title ?? ''} accent={item?.pillar ? pillarVar(item.pillar) : undefined} eyebrow={item ? [item.pillar ? PILLARS[item.pillar].name : null, KIND_LABEL[item.kind]].filter(Boolean).join(' · ') : undefined}>
      {item && target && (
        <div className="flex flex-col gap-4 text-sm">
          <dl className="item-facts">
            <Fact label="Quando">
              {capitalize(whenFmt.format(new Date(date + 'T12:00:00Z')))}
              {item.start ? ` · ${item.start}${item.end ? `–${item.end}` : ''}` : event?.allDay ? ' · dia todo' : ''}
            </Fact>
            {repeatText(item, habit ? describeHabit(habit) : null) && <Fact label="Repete">{repeatText(item, habit ? describeHabit(habit) : null)}</Fact>}
            {task && <Fact label="Página">{AREA_LABELS[task.area]}</Fact>}
            {event?.location && <Fact label="Local">{event.location}</Fact>}
            {(event || task) && <Fact label="Aparece em">{viewsText((event ?? task)!)}</Fact>}
            {(event?.notes || task?.notes) && <Fact label="Observações">{event?.notes ?? task?.notes}</Fact>}
          </dl>
          <Conflicts item={item} items={dayItems} />
          {block && <RoutineSteps blockId={block.id} date={date} />}
          <div className="item-done">
            <Checkbox checked={item.done} onChange={(v) => toggle(item, date, v)} label={date === todayISO() ? 'Feito hoje' : `Feito em ${dayMonth(date)}`} />
            <span aria-hidden="true">{date === todayISO() ? 'Feito hoje' : `Feito em ${dayMonth(date)}`}</span>
          </div>

          {asking ? (
            <div className="scope-ask" role="group" aria-label={asking === 'edit' ? 'Editar quais dias' : 'Excluir quais dias'}>
              <p className="m-0 font-semibold">{asking === 'edit' ? 'Editar' : 'Excluir'} só este dia ou todos?</p>
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" onClick={() => (asking === 'edit' ? setStep({ edit: 'day' }) : remove('day'))}>
                  Só este dia ({dayMonth(date)})
                </Button>
                <Button variant={asking === 'delete' ? 'danger-solid' : 'primary'} onClick={() => (asking === 'edit' ? setStep({ edit: 'all' }) : remove('all'))}>
                  Todos
                </Button>
                <Button variant="ghost" onClick={() => setStep(null)}>
                  Voltar
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" onClick={onEdit}>
                <Pencil /> {habit ? 'Editar hábito' : 'Editar'}
              </Button>
              {onOpenDay && (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    close()
                    onOpenDay(date)
                  }}
                >
                  <CalendarDays /> Ver o dia
                </Button>
              )}
              {!habit && (
                <Button size="sm" variant="ghost" className="ml-auto !text-[color:var(--v-status-atrasado)]" onClick={onDelete}>
                  <Trash2 /> Excluir
                </Button>
              )}
            </div>
          )}
        </div>
      )}
    </Dialog>
  )
}

/** Passos da atividade da rotina naquele dia, com check em cada um. */
function RoutineSteps({ blockId, date }: { blockId: string; date: string }) {
  const { data } = useCalendarData()
  const minis = useCollection('mini_routines').data
  const toggle = useToggleRoutine()
  const block = data.routine.find((b) => b.id === blockId)
  const nodes = useMemo(() => stepTree(block?.steps, minis ?? []), [block?.steps, minis])
  if (!block || !nodes.length) return null
  const log = data.routineLogs.find((l) => l.routineBlockId === blockId && l.date === date)
  const done = new Set(log?.done ? leafKeys(nodes) : (log?.stepsDone ?? []))
  const dur = durationLabel(routineMinutes(block, nodes))
  return (
    <section className="flex flex-col gap-1.5">
      <b className="text-xs text-muted">Passos{dur ? ` · ${dur}` : ''}</b>
      <StepsChecklist
        nodes={nodes}
        done={done}
        disabled={date > todayISO()}
        label={`Passos de ${block.title}`}
        onToggle={(n, v) => {
          const r = toggleStep(nodes, [...done], n, v)
          toggle(block.id, date, log?.id ?? null, r.done, r.stepsDone)
        }}
      />
    </section>
  )
}

function repeatText(item: CalendarItem, habitRule: string | null) {
  if (habitRule) return habitRule
  const parts = item.origin.split(' · ')
  return parts.length > 1 ? parts.slice(1).join(' · ') : null
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="item-fact">
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  )
}

function Conflicts({ item, items }: { item: CalendarItem; items: CalendarItem[] }) {
  const list = conflictsOf(layoutDay(items)).filter((c) => c.a.key === item.key || c.b.key === item.key)
  if (!list.length) return null
  return (
    <p className="item-conflict" role="note">
      <AlertTriangle aria-hidden="true" />
      <span>
        Conflita com{' '}
        {list
          .map((c) => {
            const o = c.a.key === item.key ? c.b : c.a
            return `${o.title} (${o.start}${o.end ? `–${o.end}` : ''})`
          })
          .join(', ')}
        .
      </span>
    </p>
  )
}
