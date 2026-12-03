import { useState } from 'react'
import { Button, Dialog, SelectField, TextArea, TextField, Toggle } from '@/design-system/components'
import { useInsert, useRemove, useUpdate } from '@/data/hooks'
import { CALENDAR_VIEWS, type CalendarEvent, type CalendarView } from '@/domain/entities'
import { PILLAR_KEYS, PILLARS, type PillarKey } from '@/domain/pillars'
import { buildRepeat, readRepeat, REPEAT_OPTIONS, type RepeatKind } from '@/domain/tasks'
import { CalendarViewsPicker } from '../common/CalendarViewsPicker'
import { WeekdayPicker } from '../common/WeekdayPicker'

const PILLAR_OPTIONS = [{ value: '', label: 'Sem pilar' }, ...PILLAR_KEYS.map((k) => ({ value: k, label: PILLARS[k].name }))]
const HHMM = /^\d{2}:\d{2}$/

export type EventDraft = { date: string; startTime?: string }

/** Criar ou editar um compromisso do Calendário. */
export function EventDialog({ event, draft, onOpenChange }: { event: CalendarEvent | null; draft: EventDraft | null; onOpenChange: (o: boolean) => void }) {
  const open = !!event || !!draft
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={event ? 'Editar compromisso' : 'Novo compromisso'}>
      {open && <Form key={event?.id ?? `${draft?.date}-${draft?.startTime}`} event={event} draft={draft} onDone={() => onOpenChange(false)} />}
    </Dialog>
  )
}

function Form({ event, draft, onDone }: { event: CalendarEvent | null; draft: EventDraft | null; onDone: () => void }) {
  const insert = useInsert('events')
  const update = useUpdate('events')
  const remove = useRemove('events')
  const rep = readRepeat(event?.recurrence, event?.date)
  const [title, setTitle] = useState(event?.title ?? '')
  const [date, setDate] = useState(event?.date ?? draft?.date ?? '')
  const [allDay, setAllDay] = useState(event?.allDay ?? false)
  const [start, setStart] = useState(event?.startTime ?? draft?.startTime ?? '')
  const [end, setEnd] = useState(event?.endTime ?? '')
  const [pillar, setPillar] = useState<string>(event?.pillar ?? '')
  const [repeat, setRepeat] = useState<RepeatKind>(rep.kind)
  const [weekdays, setWeekdays] = useState<number[]>(rep.weekdays)
  const [views, setViews] = useState<CalendarView[]>(event?.views?.length ? event.views : [...CALENDAR_VIEWS])
  const [location, setLocation] = useState(event?.location ?? '')
  const [notes, setNotes] = useState(event?.notes ?? '')
  const [error, setError] = useState<string | null>(null)

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const t = title.trim()
    if (!t) return setError('Escreva um título.')
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return setError('Informe a data.')
    if (!views.length) return setError('Escolha pelo menos uma visão do Calendário.')
    if (!allDay && start && !HHMM.test(start)) return setError('Informe um horário válido.')
    if (!allDay && end && HHMM.test(start) && end <= start) return setError('O fim precisa ser depois do início.')
    const data = {
      title: t,
      date,
      allDay,
      startTime: allDay || !HHMM.test(start) ? null : start,
      endTime: allDay || !HHMM.test(end) ? null : end,
      pillar: (pillar || null) as PillarKey | null,
      recurrence: buildRepeat(repeat, repeat === 'semanal' ? weekdays : []),
      views: views.length === CALENDAR_VIEWS.length ? [...CALENDAR_VIEWS] : views,
      location: location.trim() || null,
      notes: notes.trim() || null,
    }
    if (event) update.mutate({ id: event.id, patch: data })
    else insert.mutate(data)
    onDone()
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <TextField label="Título" value={title} onChange={(e) => setTitle(e.target.value)} autoFocus={!event} required />
      <div className="grid grid-cols-2 gap-3">
        <TextField label="Data" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        <SelectField label="Pilar" value={pillar} onChange={(e) => setPillar(e.target.value)} options={PILLAR_OPTIONS} />
      </div>
      <Toggle checked={allDay} onChange={setAllDay} label="Dia todo (sem horário)" />
      {!allDay && (
        <div className="grid grid-cols-2 gap-3">
          <TextField label="Início" type="time" value={start} onChange={(e) => setStart(e.target.value)} />
          <TextField label="Fim" type="time" value={end} onChange={(e) => setEnd(e.target.value)} />
        </div>
      )}
      <SelectField label="Repetir" value={repeat} onChange={(e) => setRepeat(e.target.value as RepeatKind)} options={REPEAT_OPTIONS} />
      {repeat === 'semanal' && <WeekdayPicker value={weekdays} onChange={setWeekdays} label="Em quais dias" hint="Sem nenhum marcado, repete no mesmo dia da semana da data." />}
      <CalendarViewsPicker value={views} onChange={setViews} />
      <TextField label="Local" value={location} onChange={(e) => setLocation(e.target.value)} />
      <TextArea label="Observações" value={notes} onChange={(e) => setNotes(e.target.value)} />
      {error && (
        <p role="alert" className="m-0 text-sm text-[color:var(--v-status-atrasado)]">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {event && (
          <Button
            variant="ghost"
            className="mr-auto"
            onClick={() => {
              remove.mutate(event, 'Compromisso excluído')
              onDone()
            }}
          >
            Excluir
          </Button>
        )}
        <Button variant="secondary" onClick={onDone}>
          Cancelar
        </Button>
        <Button type="submit">{event ? 'Salvar' : 'Criar compromisso'}</Button>
      </div>
    </form>
  )
}
