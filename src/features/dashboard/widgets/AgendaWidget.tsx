import { useMemo, useState } from 'react'
import { Card, Checkbox, EmptyState, Segmented } from '@/design-system/components'
import { calendarItemsOn } from '@/domain/calendar'
import { useCalendarData, useToggleCalendarItem } from '@/domain/calendar-hooks'
import { todayISO } from '@/lib/format'
import { cn } from '@/lib/cn'
import { useUI } from '@/app/ui-store'
import { pillarStyle } from '@/features/calendar/shared'
import { ItemDialog, type ItemTarget } from '@/features/calendar/ItemDialog'
import { DayDialog } from '@/features/day/DayDialog'

type Range = 'semana' | 'mes'
const RANGES: { value: Range; label: string }[] = [
  { value: 'semana', label: 'Semanal' },
  { value: 'mes', label: 'Mensal' },
]
const dayFmt = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'UTC' })

/**
 * Agenda: só o dia de hoje, como aparece no Calendário.
 * Semanal (padrão) = o que tem data hoje + o que se repete neste dia da semana; Mensal = só o que tem data hoje.
 * Compromissos e tarefas de todas as páginas, com check; tocar no nome abre a mini página. A rotina e os hábitos têm blocos próprios.
 */
export function AgendaWidget() {
  const today = todayISO()
  const stored = useUI((s) => s.agendaRange)
  const range: Range = stored === 'mes' ? 'mes' : 'semana' // a escolha antiga "Hoje" vira Semanal
  const setRange = useUI((s) => s.setAgendaRange)
  const { data, isLoading } = useCalendarData()
  const toggle = useToggleCalendarItem(data.tasks)
  const [target, setTarget] = useState<ItemTarget | null>(null)
  const [openDay, setOpenDay] = useState<string | null>(null)
  const items = useMemo(() => calendarItemsOn(data, today, range).filter((i) => i.kind === 'event' || i.kind === 'task').sort((a, b) => (a.start ?? '99').localeCompare(b.start ?? '99')), [data, today, range])
  const label = dayFmt.format(new Date(`${today}T12:00:00Z`)).replace('.', '').replace('-feira', '')

  return (
    <Card icon="calendar" title="Agenda" action={{ label: 'Calendário', to: '/calendario' }} tools={<Segmented label="Visão da agenda" value={range} onChange={setRange} options={RANGES} />}>
      <p className="m-0 mb-2 text-xs font-semibold text-muted">Hoje · {label}</p>
      {isLoading ? (
        <p className="text-sm text-muted">Carregando…</p>
      ) : !items.length ? (
        <EmptyState ornament="stars" title="Nada marcado para hoje" />
      ) : (
        <div className="flex flex-col gap-1.5" role="list" aria-label={`Agenda de hoje, visão ${range === 'mes' ? 'mensal' : 'semanal'}`}>
          {items.map((i) => (
            <span key={i.key} role="listitem" className={cn('agw-item', i.done && 'is-done')} style={pillarStyle(i.pillar)}>
              <Checkbox checked={i.done} onChange={(v) => toggle(i, today, v)} label={`Concluir: ${i.title}`} />
              <span className="flex min-w-0 flex-col">
                <button type="button" className="agw-title" onClick={() => setTarget({ kind: i.kind, id: i.id, date: today })}>
                  {i.start && <b>{i.start} </b>}
                  {i.title}
                </button>
                <span className="text-[0.6875rem] text-muted">{i.origin}</span>
              </span>
            </span>
          ))}
        </div>
      )}
      <p className="m-0 mt-2 text-xs text-muted">{range === 'mes' ? 'Mensal: só o que tem data marcada para hoje.' : 'Semanal: o que tem data hoje e o que se repete neste dia da semana.'}</p>
      <ItemDialog target={target} onClose={() => setTarget(null)} onOpenDay={setOpenDay} />
      <DayDialog date={openDay} onOpenChange={(o) => !o && setOpenDay(null)} />
    </Card>
  )
}
