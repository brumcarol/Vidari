import { useState } from 'react'
import { Button, Dialog, SelectField, TextArea, TextField } from '@/design-system/components'
import { useInsert, useRemove, useUpdate } from '@/data/hooks'
import { CALENDAR_VIEWS, PRIORITY_LABELS, TASK_PRIORITIES, type CalendarView, type Task, type TaskPriority } from '@/domain/entities'
import { PILLAR_KEYS, PILLARS, type PillarKey } from '@/domain/pillars'
import { STATUSES, STORED_STATUS_KEYS, type StoredStatus } from '@/domain/statuses'
import { buildRepeat, readRepeat, REPEAT_OPTIONS, type RepeatKind } from '@/domain/tasks'
import { nowISO } from '@/lib/id'
import { CalendarViewsPicker } from '../common/CalendarViewsPicker'
import { WeekdayPicker } from '../common/WeekdayPicker'
import { DESTINATIONS, type TaskDestination } from '../inbox/inbox'

const AREA_OPTIONS = DESTINATIONS.map((d) => ({ value: d.value, label: d.value === 'projetos' ? 'Metas e projetos' : d.label }))
const PILLAR_OPTIONS = [{ value: '', label: 'Sem pilar' }, ...PILLAR_KEYS.map((k) => ({ value: k, label: PILLARS[k].name }))]
const PRIORITY_OPTIONS = [{ value: '', label: 'Sem prioridade' }, ...TASK_PRIORITIES.map((p) => ({ value: p, label: PRIORITY_LABELS[p] }))]
const STATUS_OPTIONS = STORED_STATUS_KEYS.map((s) => ({ value: s, label: STATUSES[s].label }))
const HHMM = /^\d{2}:\d{2}$/

export type TaskDraft = { dueDate?: string; status?: StoredStatus; area?: TaskDestination }

/** Criar ou editar uma pendência (de qualquer página). */
export function TaskDialog({ task, draft, onOpenChange }: { task: Task | null; draft: TaskDraft | null; onOpenChange: (o: boolean) => void }) {
  const open = !!task || !!draft
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={task ? 'Editar pendência' : 'Nova pendência'}>
      {open && <Form key={task?.id ?? 'novo'} task={task} draft={draft ?? {}} onDone={() => onOpenChange(false)} />}
    </Dialog>
  )
}

function Form({ task, draft, onDone }: { task: Task | null; draft: TaskDraft; onDone: () => void }) {
  const insert = useInsert('tasks')
  const update = useUpdate('tasks')
  const remove = useRemove('tasks')
  const rep = readRepeat(task?.recurrence, task?.dueDate)
  const [title, setTitle] = useState(task?.title ?? '')
  const [area, setArea] = useState<TaskDestination>(task && task.area !== 'inbox' ? task.area : (draft.area ?? 'pendencias'))
  const [pillar, setPillar] = useState<string>(task?.pillar ?? '')
  const [status, setStatus] = useState<StoredStatus>(task?.status ?? draft.status ?? 'pendente')
  const [priority, setPriority] = useState<string>(task?.priority ?? '')
  const [dueDate, setDueDate] = useState(task?.dueDate ?? draft.dueDate ?? '')
  const [dueTime, setDueTime] = useState(task?.dueTime ?? '')
  const [repeat, setRepeat] = useState<RepeatKind>(rep.kind)
  const [weekdays, setWeekdays] = useState<number[]>(rep.weekdays)
  const [views, setViews] = useState<CalendarView[]>(task?.views?.length ? task.views : [...CALENDAR_VIEWS])
  const [notes, setNotes] = useState(task?.notes ?? '')
  const [error, setError] = useState<string | null>(null)
  const fixedPillar = DESTINATIONS.find((d) => d.value === area)?.pillar

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const t = title.trim()
    if (!t) return setError('Escreva um título.')
    if (dueDate && !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) return setError('Informe uma data válida.')
    if (repeat !== 'nao' && !dueDate) return setError('Para repetir, informe a data em que começa (o prazo).')
    if (!views.length) return setError('Escolha pelo menos uma visão do Calendário.')
    const wasDone = task?.status === 'concluido'
    const data = {
      title: t,
      area,
      pillar: (fixedPillar ?? (pillar || null)) as PillarKey | null,
      status,
      priority: (priority || null) as TaskPriority | null,
      dueDate: dueDate || null,
      dueTime: dueDate && HHMM.test(dueTime) ? dueTime : null,
      recurrence: dueDate ? buildRepeat(repeat, repeat === 'semanal' ? weekdays : []) : null,
      views: views.length === CALENDAR_VIEWS.length ? [...CALENDAR_VIEWS] : views,
      notes: notes.trim() || null,
      completedAt: status === 'concluido' ? (wasDone ? (task?.completedAt ?? nowISO()) : nowISO()) : null,
    }
    if (task) update.mutate({ id: task.id, patch: data })
    else insert.mutate({ ...data, position: 0 })
    onDone()
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <TextField label="Título" value={title} onChange={(e) => setTitle(e.target.value)} autoFocus={!task} required />
      <div className="grid grid-cols-2 gap-3">
        <SelectField label="Página" value={area} onChange={(e) => setArea(e.target.value as TaskDestination)} options={AREA_OPTIONS} />
        {fixedPillar ? (
          <SelectField label="Pilar" value={fixedPillar} disabled options={[{ value: fixedPillar, label: PILLARS[fixedPillar].name }]} />
        ) : (
          <SelectField label="Pilar" value={pillar} onChange={(e) => setPillar(e.target.value)} options={PILLAR_OPTIONS} />
        )}
        <SelectField label="Status" value={status} onChange={(e) => setStatus(e.target.value as StoredStatus)} options={STATUS_OPTIONS} />
        <SelectField label="Prioridade" value={priority} onChange={(e) => setPriority(e.target.value)} options={PRIORITY_OPTIONS} />
        <TextField label="Prazo" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
        <TextField label="Horário" type="time" value={dueTime} onChange={(e) => setDueTime(e.target.value)} disabled={!dueDate} />
      </div>
      <SelectField label="Repetir" value={repeat} onChange={(e) => setRepeat(e.target.value as RepeatKind)} options={REPEAT_OPTIONS} />
      {repeat === 'semanal' && <WeekdayPicker value={weekdays} onChange={setWeekdays} label="Em quais dias" hint="Sem nenhum marcado, repete no mesmo dia da semana do prazo." />}
      {repeat !== 'nao' && <p className="m-0 text-xs text-muted">Cada repetição tem o seu próprio check: marcar hoje não marca a próxima.</p>}
      <CalendarViewsPicker value={views} onChange={setViews} />
      <TextArea label="Observações" value={notes} onChange={(e) => setNotes(e.target.value)} />
      {error && (
        <p role="alert" className="m-0 text-sm text-[color:var(--v-status-atrasado)]">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {task && (
          <Button
            variant="ghost"
            className="mr-auto"
            onClick={() => {
              remove.mutate(task, 'Pendência excluída')
              onDone()
            }}
          >
            Excluir
          </Button>
        )}
        <Button variant="secondary" onClick={onDone}>
          Cancelar
        </Button>
        <Button type="submit">{task ? 'Salvar' : 'Adicionar'}</Button>
      </div>
    </form>
  )
}
