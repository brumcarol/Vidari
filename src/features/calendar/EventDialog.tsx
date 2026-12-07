import { useState } from 'react'
import { Button, Dialog, SelectField, TextArea, TextField, Toggle, PillGroup } from '@/design-system/components'
import { useInsert, useRemove, useUpdate } from '@/data/hooks'
import { CALENDAR_VIEWS, EVENT_KIND_LABELS, EVENT_KINDS, type CalendarEvent, type CalendarView, type EventKind } from '@/domain/entities'
import { PILLAR_KEYS, PILLARS, type PillarKey } from '@/domain/pillars'
import { buildRepeat, readRepeat, REPEAT_OPTIONS, type RepeatKind } from '@/domain/tasks'
import { CalendarViewsPicker } from '../common/CalendarViewsPicker'
import { WeekdayPicker } from '../common/WeekdayPicker'
import { dayMonth as dm } from '@/lib/format'
import { EVENT_KIND_ICONS } from './shared'

const PILLAR_OPTIONS = [{ value: '', label: 'Sem pilar' }, ...PILLAR_KEYS.map((k) => ({ value: k, label: PILLARS[k].name }))]
const HHMM = /^\d{2}:\d{2}$/

export type EventDraft = { date: string; startTime?: string; kind?: EventKind }

/** Criar ou editar um compromisso do Calendário. */
export function EventDialog({
  event,
  draft,
  occurrence,
  onOpenChange,
}: {
  event: CalendarEvent | null
  draft: EventDraft | null
  /** editar "só este dia" de um compromisso que se repete */
  occurrence?: string | null
  onOpenChange: (o: boolean) => void
}) {
  const open = !!event || !!draft
  const title = event ? (occurrence ? `Editar só ${dm(occurrence)}` : 'Editar compromisso') : 'Novo compromisso'
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={title}>
      {open && (
        <Form key={event ? `${event.id}-${occurrence ?? ''}` : `${draft?.date}-${draft?.startTime}`} event={event} draft={draft} occurrence={occurrence ?? null} onDone={() => onOpenChange(false)} />
      )}
    </Dialog>
  )
}

function Form({ event, draft, occurrence, onDone }: { event: CalendarEvent | null; draft: EventDraft | null; occurrence: string | null; onDone: () => void }) {
  const insert = useInsert('events')
  const update = useUpdate('events')
  const remove = useRemove('events')
  const rep = readRepeat(event?.recurrence, event?.date)
  const [kind, setKind] = useState<EventKind>(event?.kind ?? draft?.kind ?? 'compromisso')
  const [title, setTitle] = useState(event?.title ?? '')
  const [date, setDate] = useState(occurrence ?? event?.date ?? draft?.date ?? '')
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
      kind,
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
    if (event && occurrence) {
      // "só este dia": um compromisso avulso nesta data e a série pula o dia
      insert.mutate({ ...data, recurrence: null, exdates: [] })
      update.mutate({
        id: event.id,
        patch: {
          exdates: [...new Set([...(event.exdates ?? []), occurrence])],
        },
      })
    } else if (event) update.mutate({ id: event.id, patch: data })
    else insert.mutate(data)
    onDone()
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <PillGroup active={kind} className="flex flex-wrap items-center gap-1.5" role="radiogroup" aria-label="Tipo">
        {EVENT_KINDS.map((k) => {
          const Icon = EVENT_KIND_ICONS[k]
          return (
            <button key={k} type="button" role="radio" className="chip inline-flex items-center gap-1" aria-checked={kind === k} onClick={() => setKind(k)}>
              <Icon className="h-3.5 w-3.5" aria-hidden /> {EVENT_KIND_LABELS[k]}
            </button>
          )
        })}
      </PillGroup>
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
      {occurrence ? (
        <p className="m-0 text-xs text-muted">Muda só o dia {dm(occurrence)}. Os outros dias continuam como estão.</p>
      ) : (
        <SelectField label="Repetir" value={repeat} onChange={(e) => setRepeat(e.target.value as RepeatKind)} options={REPEAT_OPTIONS} />
      )}
      {!occurrence && repeat === 'semanal' && <WeekdayPicker value={weekdays} onChange={setWeekdays} label="Em quais dias" hint="Sem nenhum marcado, repete no mesmo dia da semana da data." />}
      <CalendarViewsPicker value={views} onChange={setViews} recurrence={buildRepeat(repeat, repeat === 'semanal' ? weekdays : [])} />
      <TextField label="Local" value={location} onChange={(e) => setLocation(e.target.value)} />
      <TextArea label="Observações" value={notes} onChange={(e) => setNotes(e.target.value)} />
      {error && (
        <p role="alert" className="m-0 text-sm text-[color:var(--v-status-atrasado)]">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {event && !occurrence && (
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
