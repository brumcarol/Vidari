import { useState } from 'react'
import { Button, Dialog, TextField } from '@/design-system/components'
import { useInsert, useRemove, useUpdate } from '@/data/hooks'
import type { CalendarEvent, Place } from '@/domain/entities'
import { addDaysISO, todayISO } from '@/lib/format'

/**
 * Agendar a visita: cria um compromisso no Calendário (aparece nas 3 visões) e o lugar passa para Planejado.
 * Quando a visita é marcada como feita no Calendário, o lugar vira Visitado.
 */
export function VisitDialog({ place, visit, onOpenChange }: { place: Place | null; visit: CalendarEvent | null; onOpenChange: (o: boolean) => void }) {
  return (
    <Dialog open={!!place} onOpenChange={onOpenChange} title={place ? `${visit ? 'Mudar a visita' : 'Agendar'}: ${place.name}` : ''} eyebrow="Explorar">
      {place && <Form key={place.id} place={place} visit={visit} onDone={() => onOpenChange(false)} />}
    </Dialog>
  )
}

const HHMM = /^\d{2}:\d{2}$/

function Form({ place, visit, onDone }: { place: Place; visit: CalendarEvent | null; onDone: () => void }) {
  const insertEvent = useInsert('events')
  const updateEvent = useUpdate('events')
  const removeEvent = useRemove('events')
  const updatePlace = useUpdate('places')
  const [date, setDate] = useState(visit?.date ?? addDaysISO(todayISO(), 1))
  const [start, setStart] = useState(visit?.startTime ?? '')
  const [end, setEnd] = useState(visit?.endTime ?? '')
  const [error, setError] = useState<string | null>(null)

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!date) return setError('Escolha o dia.')
    if (end && !start) return setError('Ponha o horário de início também.')
    if (start && end && end <= start) return setError('O fim precisa ser depois do início.')
    if ((start && !HHMM.test(start)) || (end && !HHMM.test(end))) return setError('Horário inválido.')
    const data = {
      title: `Visita: ${place.name}`,
      date,
      startTime: start || null,
      endTime: end || null,
      allDay: !start,
      location: [place.address, place.city].filter(Boolean).join(', ') || null,
      notes: 'Explorar',
    }
    if (visit) updateEvent.mutate({ id: visit.id, patch: data })
    else {
      const id = insertEvent.mutate(data)
      updatePlace.mutate({ id: place.id, patch: { visitEventId: id, status: place.status === 'visitado' ? 'visitado' : 'planejado' } })
    }
    onDone()
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <TextField label="Dia" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
      <div className="grid grid-cols-2 gap-3">
        <TextField label="Início" type="time" value={start} onChange={(e) => setStart(e.target.value)} hint="Opcional" />
        <TextField label="Fim" type="time" value={end} onChange={(e) => setEnd(e.target.value)} hint="Opcional" />
      </div>
      <p className="m-0 text-xs text-muted">Vira um compromisso no Calendário (Mensal, Semanal e Diária) e o lugar passa para Planejado. Quando você marcar a visita como feita no Calendário, ele vira Visitado.</p>
      {error && (
        <p role="alert" className="m-0 text-sm text-[color:var(--v-status-atrasado)]">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {visit && (
          <Button
            variant="ghost"
            className="mr-auto"
            onClick={() => {
              removeEvent.mutate(visit, 'Visita desmarcada')
              updatePlace.mutate({ id: place.id, patch: { visitEventId: null, status: place.status === 'visitado' ? 'visitado' : 'quero' } })
              onDone()
            }}
          >
            Desmarcar
          </Button>
        )}
        <Button variant="secondary" onClick={onDone}>
          Cancelar
        </Button>
        <Button type="submit">{visit ? 'Salvar' : 'Agendar'}</Button>
      </div>
    </form>
  )
}
