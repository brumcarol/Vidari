import { useState } from 'react'
import { Button, Dialog, TextField } from '@/design-system/components'
import { useInsert } from '@/data/hooks'
import { addDaysISO, todayISO, weekdayOfISO } from '@/lib/format'

const HHMM = /^\d{2}:\d{2}$/
const DAY_CODES = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA']
const DAY_NAMES = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']

/**
 * Pôr algo no Calendário: cria um compromisso (aparece nas 3 visões).
 * Com `repeat`, dá para repetir toda semana no mesmo dia (ex.: hobby no sábado à tarde).
 */
export function ScheduleDialog({ open, onOpenChange, title, notes, eyebrow, repeat, onCreated }: { open: boolean; onOpenChange: (o: boolean) => void; title: string; notes: string; eyebrow: string; repeat?: boolean; onCreated?: (eventId: string) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={`Pôr no Calendário: ${title.replace(/^[^:]+: /, '')}`} eyebrow={eyebrow}>
      {open && <Form title={title} notes={notes} repeat={repeat} onCreated={onCreated} onDone={() => onOpenChange(false)} />}
    </Dialog>
  )
}

function Form({ title, notes, repeat, onCreated, onDone }: { title: string; notes: string; repeat?: boolean; onCreated?: (id: string) => void; onDone: () => void }) {
  const insert = useInsert('events')
  const [date, setDate] = useState(addDaysISO(todayISO(), 1))
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [weekly, setWeekly] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!date) return setError('Escolha o dia.')
    if (end && !start) return setError('Ponha o horário de início também.')
    if (start && end && end <= start) return setError('O fim precisa ser depois do início.')
    if ((start && !HHMM.test(start)) || (end && !HHMM.test(end))) return setError('Horário inválido.')
    const id = insert.mutate({ title, date, startTime: start || null, endTime: end || null, allDay: !start, notes, recurrence: weekly ? `FREQ=WEEKLY;BYDAY=${DAY_CODES[weekdayOfISO(date)]}` : null })
    onCreated?.(id)
    onDone()
  }
  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <TextField label="Dia" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
      <div className="grid grid-cols-2 gap-3">
        <TextField label="Início" type="time" value={start} onChange={(e) => setStart(e.target.value)} hint="Opcional" />
        <TextField label="Fim" type="time" value={end} onChange={(e) => setEnd(e.target.value)} hint="Opcional" />
      </div>
      {repeat && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={weekly} onChange={(e) => setWeekly(e.target.checked)} /> Repetir toda semana{date ? ` (${DAY_NAMES[weekdayOfISO(date)]})` : ''}
        </label>
      )}
      <p className="m-0 text-xs text-muted">Vira um compromisso no Calendário (Mensal, Semanal e Diária).</p>
      {error && (
        <p role="alert" className="m-0 text-sm text-[color:var(--v-status-atrasado)]">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button variant="secondary" onClick={onDone}>
          Cancelar
        </Button>
        <Button type="submit">Pôr no Calendário</Button>
      </div>
    </form>
  )
}
