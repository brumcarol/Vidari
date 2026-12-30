import { usualEvents } from '@/domain/usual'
import { useState } from 'react'
import { Button, ColorField, Dialog, SelectField, TextArea, TextField, Toggle, PillGroup } from '@/design-system/components'
import { useCollection, useInsert, useRemove, useUpdate } from '@/data/hooks'
import { CALENDAR_VIEWS, type CalendarEvent, type CalendarView, type EventKind, type EventStep } from '@/domain/entities'
import { newId } from '@/lib/id'
import { Plus, Settings2, Trash2, X } from 'lucide-react'
import { useEventKinds } from './useEventKinds'
import { PILLAR_KEYS, PILLARS, type PillarKey } from '@/domain/pillars'
import { buildRepeat, readRepeat, REPEAT_OPTIONS, type RepeatKind } from '@/domain/tasks'
import { CalendarViewsPicker } from '../common/CalendarViewsPicker'
import { WeekdayPicker } from '../common/WeekdayPicker'
import { dayMonth as dm } from '@/lib/format'
import { useOpenItem } from '../item/useOpenItem'
import { kindIcon } from './shared'
import { AndOpenButton, FlowAnother, useCreateFlow } from '../common/createFlow'

const PILLAR_OPTIONS = [{ value: '', label: 'Sem pilar' }, ...PILLAR_KEYS.map((k) => ({ value: k, label: PILLARS[k].name }))]
const HHMM = /^\d{2}:\d{2}$/

export type EventDraft = { date: string; startTime?: string; kind?: EventKind; pillar?: string }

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
  const flow = useCreateFlow('compromisso')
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
  const [pillar, setPillar] = useState<string>(event?.pillar ?? draft?.pillar ?? '')
  const [repeat, setRepeat] = useState<RepeatKind>(rep.kind)
  const [weekdays, setWeekdays] = useState<number[]>(rep.weekdays)
  const [views, setViews] = useState<CalendarView[]>(event?.views?.length ? event.views : [...CALENDAR_VIEWS])
  const [location, setLocation] = useState(event?.location ?? '')
  const [notes, setNotes] = useState(event?.notes ?? '')
  const [color, setColor] = useState<string | null>(event?.color ?? null)
  const [steps, setSteps] = useState<EventStep[]>(event?.steps ?? [])
  const [showSteps, setShowSteps] = useState((event?.steps?.length ?? 0) > 0)
  const [editKinds, setEditKinds] = useState(false)
  const types = useEventKinds()
  const [error, setError] = useState<string | null>(null)
  const past = useCollection('events').data
  const ficha = useCollection('health_items').data?.find((i) => event && i.eventId === event.id && i.status !== 'realizado') ?? null
  const openItem = useOpenItem()
  const [usual] = useState(() => (event ? [] : usualEvents(past ?? [])))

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
      color,
      steps: steps.map((x) => ({ ...x, title: x.title.trim() })).filter((x) => x.title),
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
    else return flow.after(insert.mutate(data), onDone, 'Compromisso criado')
    onDone()
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <PillGroup active={kind} className="flex flex-wrap items-center gap-1.5" role="radiogroup" aria-label="Tipo">
        {types.kinds.map((k) => {
          const Icon = kindIcon(k.key)
          return (
            <button key={k.key} type="button" role="radio" className="chip kind-chip inline-flex items-center gap-1" style={{ '--kc': k.color } as React.CSSProperties} aria-checked={kind === k.key} onClick={() => setKind(k.key)}>
              <Icon className="h-3.5 w-3.5" aria-hidden /> {k.label}
            </button>
          )
        })}
        <button type="button" className="icon-btn icon-btn-sm" aria-label="Editar os tipos" aria-pressed={editKinds} title="Novo tipo, mudar nome e cor, excluir" onClick={() => setEditKinds((v) => !v)}>
          <Settings2 className="h-4 w-4" />
        </button>
      </PillGroup>
      {editKinds && <KindsEditor types={types} current={kind} onPick={setKind} />}
      {!event && !title && usual.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="O de sempre">
          <small className="text-muted">O de sempre:</small>
          {usual.map((u) => (
            <button key={u.id} type="button" className="chip chip-sm" onClick={() => (setTitle(u.title), setKind(u.kind ?? 'compromisso'), setPillar(u.pillar ?? ''), setLocation(u.location ?? ''))}>
              {u.title}
            </button>
          ))}
        </div>
      )}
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
      <div className="flex flex-col gap-1.5">
        <span className="text-xs font-semibold text-muted">Cor deste compromisso</span>
        <ColorField label="Cor deste compromisso" value={color} onChange={setColor} allowNone noneLabel={pillar ? 'A cor do pilar' : 'A cor do tipo'} />
      </div>
      {showSteps ? (
        <StepsEditor steps={steps} onChange={setSteps} />
      ) : (
        <Button size="sm" variant="ghost" className="self-start" onClick={() => setShowSteps(true)}>
          <Plus /> Etapas
        </Button>
      )}
      <TextField label="Local" value={location} onChange={(e) => setLocation(e.target.value)} />
      <TextArea label="Observações" value={notes} onChange={(e) => setNotes(e.target.value)} />
      {kind === 'consulta' && (
        <p className="m-0 text-sm text-muted">
          É a mesma ficha de Saúde › Médicos: mudar aqui muda lá. Motivo, preparo, resultado e valor ficam na ficha.{' '}
          {ficha && (
            <button type="button" className="font-semibold text-brand underline" onClick={() => (onDone(), openItem('consulta', ficha.id))}>
              Abrir a ficha
            </button>
          )}
        </p>
      )}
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
        {!event && <FlowAnother flow={flow} />}
        <Button variant="secondary" onClick={onDone}>
          Cancelar
        </Button>
        {!event && <AndOpenButton flow={flow} />}
        <Button type="submit">{event ? 'Salvar' : 'Criar compromisso'}</Button>
      </div>
    </form>
  )
}

type Kinds = ReturnType<typeof useEventKinds>

/** Os tipos: mudar o nome e a cor, excluir e criar um novo. */
function KindsEditor({ types, current, onPick }: { types: Kinds; current: string; onPick: (k: string) => void }) {
  const [name, setName] = useState('')
  const [color, setColor] = useState<string | null>('#e67e22')
  return (
    <div className="kinds-editor" role="group" aria-label="Tipos de compromisso">
      {types.kinds.map((k) => (
        <details key={k.key} className="kinds-row">
          <summary>
            <i style={{ background: k.color }} aria-hidden /> {k.label}
          </summary>
          <div className="mt-2 flex flex-col gap-2">
            <input className="input input-sm" aria-label={`Nome do tipo ${k.label}`} defaultValue={k.label} maxLength={40} onBlur={(e) => e.target.value.trim() && e.target.value.trim() !== k.label && types.change(k.key, { label: e.target.value.trim() })} />
            <ColorField label={`Cor do tipo ${k.label}`} value={k.color} onChange={(c) => c && types.change(k.key, { color: c })} />
            {types.kinds.length > 1 && (
              <Button
                size="sm"
                variant="ghost"
                className="self-start"
                onClick={() => {
                  types.remove(k.key)
                  if (current === k.key) onPick(types.kinds.find((x) => x.key !== k.key)!.key)
                }}
              >
                <Trash2 /> Excluir o tipo {k.label}
              </Button>
            )}
          </div>
        </details>
      ))}
      <div className="flex flex-col gap-2 border-t border-[color:var(--v-line)] pt-2">
        <span className="text-xs font-semibold text-muted">Novo tipo</span>
        <input className="input input-sm" aria-label="Nome do novo tipo" placeholder="Ex.: Festa de família" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
        <ColorField label="Cor do novo tipo" value={color} onChange={setColor} />
        <Button
          size="sm"
          className="self-start"
          disabled={!name.trim()}
          onClick={() => {
            onPick(types.add(name, color ?? '#6b4ea0'))
            setName('')
          }}
        >
          <Plus /> Criar tipo
        </Button>
      </div>
      <p className="m-0 text-xs text-muted">Excluir um tipo não apaga os compromissos: eles continuam com o nome antigo até você trocar.</p>
    </div>
  )
}

/** As etapas do compromisso (quando ele repete, cada dia começa com as caixinhas vazias). */
function StepsEditor({ steps, onChange }: { steps: EventStep[]; onChange: (s: EventStep[]) => void }) {
  return (
    <div className="flex flex-col gap-1.5" role="group" aria-label="Etapas">
      <span className="text-xs font-semibold text-muted">Etapas</span>
      {steps.map((st, i) => (
        <div key={st.id} className="flex items-center gap-1.5">
          <input className="input input-sm flex-1" aria-label={`Etapa ${i + 1}`} value={st.title} maxLength={200} onChange={(e) => onChange(steps.map((x) => (x.id === st.id ? { ...x, title: e.target.value } : x)))} />
          <button type="button" className="icon-btn icon-btn-sm" aria-label={`Tirar a etapa ${i + 1}`} onClick={() => onChange(steps.filter((x) => x.id !== st.id))}>
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
      <Button size="sm" variant="ghost" className="self-start" onClick={() => onChange([...steps, { id: newId().slice(0, 8), title: '' }])}>
        <Plus /> etapa
      </Button>
    </div>
  )
}
