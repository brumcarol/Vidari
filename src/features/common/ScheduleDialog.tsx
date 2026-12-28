import { useState, type ReactNode } from 'react'
import type { CalendarEvent } from '@/domain/entities'
import { Button, Dialog, TextField, PillGroup } from '@/design-system/components'
import { useInsert } from '@/data/hooks'
import { addDaysISO, todayISO, weekdayOfISO } from '@/lib/format'
import { buildRule, describeRuleLong, type RepeatMode } from '@/lib/recurrence'

const HHMM = /^\d{2}:\d{2}$/
const DAY_NAMES = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']

/**
 * Pôr algo no Calendário: cria um compromisso (aparece nas 3 visões).
 * Com `repeat`, dá para repetir: só uma vez, em dias da semana, a cada N dias ou todo mês, com horário e "até".
 */
export function ScheduleDialog({ open, onOpenChange, title, notes, eyebrow, repeat, onCreated, heading, day, extra, more }: { open: boolean; onOpenChange: (o: boolean) => void; title: string; notes: string; eyebrow: string; repeat?: boolean; onCreated?: (eventId: string, date: string, rule: string | null) => void; /** o título da janela */ heading?: string; day?: string; /** mais campos do compromisso (tipo, lugar) */ extra?: Partial<CalendarEvent>; /** o que vem antes do dia */ more?: ReactNode }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={heading ?? `Pôr no Calendário: ${title.replace(/^[^:]+: /, '')}`} eyebrow={eyebrow}>
      {open && <Form title={title} notes={notes} repeat={repeat} onCreated={onCreated} day={day} extra={extra} more={more} onDone={() => onOpenChange(false)} />}
    </Dialog>
  )
}

const REPEATS: { value: RepeatMode; label: string }[] = [
  { value: 'uma', label: 'Só uma vez' },
  { value: 'semana', label: 'Dias da semana' },
  { value: 'dias', label: 'A cada N dias' },
  { value: 'mes', label: 'Todo mês' },
]

function Form({ title, notes, repeat, onCreated, onDone, day, extra, more }: { title: string; notes: string; repeat?: boolean; onCreated?: (id: string, date: string, rule: string | null) => void; onDone: () => void; day?: string; extra?: Partial<CalendarEvent>; more?: ReactNode }) {
  const insert = useInsert('events')
  const [date, setDate] = useState(day ?? addDaysISO(todayISO(), 1))
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [mode, setMode] = useState<RepeatMode>('uma')
  const [days, setDays] = useState<number[] | null>(null)
  const [every, setEvery] = useState('2')
  const [until, setUntil] = useState('')
  const [error, setError] = useState<string | null>(null)
  // sem escolha ainda: o dia da semana da data de início
  const weekdays = days ?? (date ? [weekdayOfISO(date)] : [])
  const rule = date ? buildRule(mode, { start: date, weekdays, every: Number(every) || 1, until: until || null }) : null
  const toggleDay = (d: number) => setDays(weekdays.includes(d) ? weekdays.filter((x) => x !== d) : [...weekdays, d])
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!date) return setError('Escolha o dia.')
    if (end && !start) return setError('Ponha o horário de início também.')
    if (start && end && end <= start) return setError('O fim precisa ser depois do início.')
    if ((start && !HHMM.test(start)) || (end && !HHMM.test(end))) return setError('Horário inválido.')
    if (mode === 'dias' && !(Number(every) >= 1)) return setError('Diga de quantos em quantos dias.')
    if (mode === 'semana' && !weekdays.length) return setError('Escolha pelo menos um dia da semana.')
    if (mode !== 'uma' && until && until < date) return setError('O “até” precisa ser depois do primeiro dia.')
    // semanal: o primeiro dia precisa ser um dos dias escolhidos
    let first = date
    if (mode === 'semana') while (!weekdays.includes(weekdayOfISO(first))) first = addDaysISO(first, 1)
    const id = insert.mutate({ title, date: first, startTime: start || null, endTime: end || null, allDay: !start, notes, recurrence: rule, ...extra })
    onCreated?.(id, first, rule)
    onDone()
  }
  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      {more}
      <TextField label={repeat && mode !== 'uma' ? 'Começa em' : 'Dia'} type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
      <div className="grid grid-cols-2 gap-3">
        <TextField label="Início" type="time" value={start} onChange={(e) => setStart(e.target.value)} hint="Opcional" />
        <TextField label="Fim" type="time" value={end} onChange={(e) => setEnd(e.target.value)} hint="Opcional" />
      </div>
      {repeat && (
        <>
          <PillGroup active={mode} className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Repetir">
            {REPEATS.map((r) => (
              <button key={r.value} type="button" role="radio" aria-checked={mode === r.value} className="chip" onClick={() => setMode(r.value)}>
                {r.label}
              </button>
            ))}
          </PillGroup>
          {mode === 'semana' && (
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Dias da semana">
              {DAY_NAMES.map((n, i) => (
                <button key={n} type="button" className="chip" aria-pressed={weekdays.includes(i)} aria-label={n} onClick={() => toggleDay(i)}>
                  {n.slice(0, 3)}
                </button>
              ))}
            </div>
          )}
          {mode === 'dias' && (
            <label className="inline-flex items-center gap-2 text-sm">
              A cada
              <input className="input input-sm w-20" inputMode="numeric" aria-label="De quantos em quantos dias" value={every} onChange={(e) => setEvery(e.target.value.replace(/\D/g, '').slice(0, 3))} />
              dias
            </label>
          )}
          {mode !== 'uma' && <TextField label="Até (opcional)" type="date" value={until} min={date} onChange={(e) => setUntil(e.target.value)} hint="Sem data, repete sempre." />}
          {rule && date && <p className="m-0 text-sm font-semibold">Repete: {describeRuleLong(rule, date)}{start ? `, às ${start}` : ''}</p>}
        </>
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
