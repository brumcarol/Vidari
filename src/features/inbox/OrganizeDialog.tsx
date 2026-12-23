import { useMemo, useState } from 'react'
import { Button, Dialog, Segmented, SelectField, TextArea, TextField, Toggle } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import { useCollection, useInsert, useUpdate } from '@/data/hooks'
import { enqueue } from '@/data/write-queue'
import { CALENDAR_VIEWS, type CalendarView, type Task } from '@/domain/entities'
import { isOpen } from '@/domain/hooks'
import { PILLAR_KEYS, PILLARS, type PillarKey } from '@/domain/pillars'
import { todayISO } from '@/lib/format'
import { nowISO } from '@/lib/id'
import { DESTINATIONS, destinationLabel, ORIGIN_KEY, taskPatch, type TaskDestination } from './inbox'
import { CalendarViewsPicker } from '../common/CalendarViewsPicker'
import { usePreference } from '../prefs/usePreference'

type Kind = 'tarefa' | 'compromisso'
const PILLAR_OPTIONS = [{ value: '', label: 'Sem pilar' }, ...PILLAR_KEYS.map((k) => ({ value: k, label: PILLARS[k].name }))]
const HHMM = /^\d{2}:\d{2}$/

/**
 * Organizar um item da Caixa de entrada: vira tarefa de uma página
 * ou compromisso no Calendário. Depois disso ele sai da Caixa de entrada.
 */
export function OrganizeDialog({ item, preset, onOpenChange, onMoved }: { item: Task | null; /** abre já em “um projeto” ou em “compromisso” */ preset?: 'projetos' | 'compromisso'; onOpenChange: (o: boolean) => void; /** depois de mover de verdade (não ao cancelar) */ onMoved?: () => void }) {
  return (
    <Dialog open={!!item} onOpenChange={onOpenChange} title="Organizar" description="Escolha para onde este item vai. Depois disso ele sai da Caixa de entrada.">
      {item && <Form key={item.id} item={item} preset={preset} onCancel={() => onOpenChange(false)} onDone={() => (onOpenChange(false), onMoved?.())} />}
    </Dialog>
  )
}

function Form({ item, preset, onCancel, onDone }: { item: Task; preset?: 'projetos' | 'compromisso'; onCancel: () => void; onDone: () => void }) {
  const updateTask = useUpdate('tasks')
  const insertEvent = useInsert('events')
  const origins = usePreference<Record<string, string>>(ORIGIN_KEY, {})
  const projectsData = useCollection('projects').data
  const projects = useMemo(() => (projectsData ?? []).filter(isOpen).sort((a, b) => a.title.localeCompare(b.title, 'pt-BR')), [projectsData])

  const [kind, setKind] = useState<Kind>(preset === 'compromisso' ? 'compromisso' : 'tarefa')
  const [title, setTitle] = useState(item.title)
  const [notes, setNotes] = useState(item.notes ?? '')
  const [destination, setDestination] = useState<TaskDestination>(preset === 'projetos' ? 'projetos' : 'pendencias')
  const [projectId, setProjectId] = useState('')
  const [pillar, setPillar] = useState<string>(item.pillar ?? '')
  const [date, setDate] = useState(kind === 'compromisso' ? todayISO() : '')
  const [time, setTime] = useState('')
  const [endTime, setEndTime] = useState('')
  const [allDay, setAllDay] = useState(false)
  const [location, setLocation] = useState('')
  const [views, setViews] = useState<CalendarView[]>([...CALENDAR_VIEWS])
  const [error, setError] = useState<string | null>(null)

  const fixedPillar = kind === 'tarefa' ? DESTINATIONS.find((d) => d.value === destination)?.pillar : undefined

  const changeKind = (k: Kind) => {
    setKind(k)
    setError(null)
    if (k === 'compromisso' && !date) setDate(todayISO())
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const t = title.trim()
    if (!t) return setError('Escreva um título.')
    const n = notes.trim() || null
    const p = (pillar || null) as PillarKey | null
    const before = { area: item.area, title: item.title, notes: item.notes ?? null, pillar: item.pillar ?? null, dueDate: item.dueDate ?? null, dueTime: item.dueTime ?? null, projectId: item.projectId ?? null }

    if (kind === 'tarefa') {
      if (destination === 'projetos' && !projectId) return setError('Escolha o projeto.')
      if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) return setError('Informe uma data válida.')
      const patch = taskPatch({ destination, title: t, notes: n, pillar: p, dueDate: date || null, dueTime: HHMM.test(time) ? time : null, projectId: projectId || null })
      updateTask.mutate({ id: item.id, patch })
      origins.save({ [item.id]: todayISO() })
      const where = destination === 'projetos' ? `o projeto “${projects.find((x) => x.id === projectId)?.title ?? ''}”` : destinationLabel(destination)
      toast({ message: `Movido para ${where}.`, action: { label: 'Desfazer', onClick: () => updateTask.mutate({ id: item.id, patch: before }) } })
    } else {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return setError('Informe a data do compromisso.')
      if (!views.length) return setError('Escolha pelo menos uma visão do Calendário.')
      if (!allDay && endTime && HHMM.test(time) && endTime <= time) return setError('O fim precisa ser depois do início.')
      const eventId = insertEvent.mutate({
        title: t,
        notes: n,
        pillar: p,
        date,
        allDay,
        startTime: !allDay && HHMM.test(time) ? time : null,
        endTime: !allDay && HHMM.test(time) && HHMM.test(endTime) ? endTime : null,
        location: location.trim() || null,
        recurrence: null,
        views,
      })
      // o item original fica registrado como resolvido (não vai para a Lixeira)
      updateTask.mutate({ id: item.id, patch: { status: 'concluido', completedAt: nowISO() } })
      toast({
        message: 'Compromisso criado no Calendário.',
        action: {
          label: 'Desfazer',
          onClick: () => {
            enqueue('events', 'remove', eventId, {})
            updateTask.mutate({ id: item.id, patch: { status: item.status, completedAt: null } })
          },
        },
      })
    }
    onDone()
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <Segmented
        label="Transformar em"
        value={kind}
        onChange={changeKind}
        options={[
          { value: 'tarefa', label: 'Tarefa numa página' },
          { value: 'compromisso', label: 'Compromisso no Calendário' },
        ]}
      />
      <TextField label="Título" value={title} maxLength={500} onChange={(e) => setTitle(e.target.value)} required />
      <TextArea label="Descrição (opcional)" value={notes} maxLength={20000} onChange={(e) => setNotes(e.target.value)} rows={2} />

      {kind === 'tarefa' ? (
        <>
          <SelectField label="Vai para" value={destination} onChange={(e) => setDestination(e.target.value as TaskDestination)} options={DESTINATIONS.map((d) => ({ value: d.value, label: d.label }))} />
          {destination === 'projetos' &&
            (projects.length ? (
              <SelectField label="Projeto" value={projectId} onChange={(e) => setProjectId(e.target.value)} options={[{ value: '', label: 'Escolha o projeto…' }, ...projects.map((x) => ({ value: x.id, label: x.title }))]} />
            ) : (
              <p className="m-0 text-sm text-muted">Você ainda não tem projetos abertos. Eles serão criados na página Metas e projetos.</p>
            ))}
          <div className="grid grid-cols-2 gap-3">
            <TextField label="Prazo (opcional)" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            <TextField label="Horário (opcional)" type="time" value={time} onChange={(e) => setTime(e.target.value)} disabled={!date} />
          </div>
          {fixedPillar ? (
            <p className="m-0 text-xs text-muted">Pilar: {PILLARS[fixedPillar].name} (definido pela página).</p>
          ) : (
            <SelectField label="Pilar (opcional)" value={pillar} onChange={(e) => setPillar(e.target.value)} options={PILLAR_OPTIONS} />
          )}
        </>
      ) : (
        <>
          <TextField label="Data" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
          <Toggle checked={allDay} onChange={setAllDay} label="Dia inteiro" />
          {!allDay && (
            <div className="grid grid-cols-2 gap-3">
              <TextField label="Início (opcional)" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
              <TextField label="Fim (opcional)" type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} disabled={!time} />
            </div>
          )}
          <CalendarViewsPicker value={views} onChange={setViews} />
          <TextField label="Local (opcional)" value={location} maxLength={300} onChange={(e) => setLocation(e.target.value)} />
          <SelectField label="Pilar (opcional)" value={pillar} onChange={(e) => setPillar(e.target.value)} options={PILLAR_OPTIONS} />
        </>
      )}

      {error && (
        <p role="alert" className="m-0 text-sm text-[color:var(--v-status-atrasado)]">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit">{kind === 'tarefa' ? 'Mover' : 'Criar compromisso'}</Button>
      </div>
    </form>
  )
}
