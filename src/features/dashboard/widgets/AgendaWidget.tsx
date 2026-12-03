import { useMemo, useState } from 'react'
import { Card, Checkbox, EmptyState, Segmented } from '@/design-system/components'
import { calendarItemsOn, type CalendarItem } from '@/domain/calendar'
import { useCalendarData, useToggleCalendarItem } from '@/domain/calendar-hooks'
import { daysBetween, monthEndOf, monthStartOf, weekStartOf } from '@/domain/habits'
import { addDaysISO, todayISO, weekdayOfISO } from '@/lib/format'
import { cn } from '@/lib/cn'
import { useUI } from '@/app/ui-store'
import { capitalize, monthFmt, noon, pillarStyle } from '@/features/calendar/shared'
import { ItemDialog, type ItemTarget } from '@/features/calendar/ItemDialog'
import { DayDialog } from '@/features/day/DayDialog'

type Range = 'hoje' | 'semana' | 'mes'
const RANGES: { value: Range; label: string }[] = [
  { value: 'hoje', label: 'Hoje' },
  { value: 'semana', label: 'Semana' },
  { value: 'mes', label: 'Mês' },
]
const WD = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
const VIEW = { hoje: 'dia', semana: 'semana', mes: 'mes' } as const

/**
 * Agenda: compromissos e tarefas com data, de hoje, da semana ou do mês (o bloco lembra a escolha).
 * Dá check em tudo; tocar no nome abre a mini página do item; no Mês, tocar no dia abre a mini página do dia.
 * A rotina e os hábitos têm blocos próprios.
 */
export function AgendaWidget() {
  const today = todayISO()
  const range = useUI((s) => s.agendaRange)
  const setRange = useUI((s) => s.setAgendaRange)
  const { data, isLoading } = useCalendarData()
  const toggle = useToggleCalendarItem(data.tasks)
  const [target, setTarget] = useState<ItemTarget | null>(null)
  const [openDay, setOpenDay] = useState<string | null>(null)
  const itemsOn = useMemo(() => (iso: string) => calendarItemsOn(data, iso, VIEW[range]).filter((i) => i.kind === 'event' || i.kind === 'task'), [data, range])
  const open = (i: CalendarItem, iso: string) => setTarget({ kind: i.kind, id: i.id, date: iso })

  return (
    <Card icon="calendar" title="Agenda" action={{ label: 'Calendário', to: '/calendario' }} tools={<Segmented label="Visão da agenda" value={range} onChange={setRange} options={RANGES} />}>
      {isLoading ? (
        <p className="text-sm text-muted">Carregando…</p>
      ) : range === 'hoje' ? (
        <DayList iso={today} items={itemsOn(today)} onToggle={toggle} onOpen={open} empty />
      ) : range === 'semana' ? (
        <Week today={today} itemsOn={itemsOn} onToggle={toggle} onOpen={open} />
      ) : (
        <Month today={today} itemsOn={itemsOn} onOpenDay={setOpenDay} />
      )}
      <ItemDialog target={target} onClose={() => setTarget(null)} onOpenDay={setOpenDay} />
      <DayDialog date={openDay} onOpenChange={(o) => !o && setOpenDay(null)} />
    </Card>
  )
}

type Toggle = (item: CalendarItem, date: string, done: boolean) => void

function Entry({ i, iso, onToggle, onOpen }: { i: CalendarItem; iso: string; onToggle: Toggle; onOpen: (i: CalendarItem, iso: string) => void }) {
  return (
    <span className={cn('agw-item', i.done && 'is-done')} style={pillarStyle(i.pillar)}>
      <Checkbox checked={i.done} onChange={(v) => onToggle(i, iso, v)} label={`Concluir: ${i.title}`} />
      <button type="button" className="agw-title" onClick={() => onOpen(i, iso)}>
        {i.start && <b>{i.start} </b>}
        {i.title}
      </button>
    </span>
  )
}

function DayList({ iso, items, onToggle, onOpen, empty }: { iso: string; items: CalendarItem[]; onToggle: Toggle; onOpen: (i: CalendarItem, iso: string) => void; empty?: boolean }) {
  if (!items.length) return empty ? <EmptyState ornament="stars" title="Nada marcado para hoje" /> : null
  return (
    <div className="flex flex-col gap-1.5">
      {items.map((i) => (
        <Entry key={i.key} i={i} iso={iso} onToggle={onToggle} onOpen={onOpen} />
      ))}
    </div>
  )
}

function Week({ today, itemsOn, onToggle, onOpen }: { today: string; itemsOn: (iso: string) => CalendarItem[]; onToggle: Toggle; onOpen: (i: CalendarItem, iso: string) => void }) {
  const start = weekStartOf(today)
  const days = daysBetween(start, addDaysISO(start, 6))
  return (
    <div className="agw-wrap">
    <div className="agw-week" role="list" aria-label="Agenda da semana">
      {days.map((iso) => {
        const items = itemsOn(iso)
        return (
          <div key={iso} role="listitem" className={cn('agw-day', iso === today && 'is-today', !items.length && 'is-empty')}>
            <b className="agw-day-name">
              {WD[weekdayOfISO(iso)]} {Number(iso.slice(8))}
              {iso === today && ' · hoje'}
            </b>
            {items.map((i) => (
              <Entry key={i.key} i={i} iso={iso} onToggle={onToggle} onOpen={onOpen} />
            ))}
          </div>
        )
      })}
    </div>
    </div>
  )
}

function Month({ today, itemsOn, onOpenDay }: { today: string; itemsOn: (iso: string) => CalendarItem[]; onOpenDay: (iso: string) => void }) {
  const first = monthStartOf(today)
  const last = monthEndOf(today)
  const lead = weekdayOfISO(first)
  const days = daysBetween(first, last)
  return (
    <div className="flex flex-col gap-2">
      <b className="text-sm">{capitalize(monthFmt.format(noon(first)))}</b>
      <div className="agw-month" role="grid" aria-label="Agenda do mês">
        {WD.map((w) => (
          <span key={w} className="agw-month-head" role="columnheader">
            {w.slice(0, 1)}
          </span>
        ))}
        {Array.from({ length: lead }, (_, i) => (
          <span key={`v${i}`} aria-hidden="true" />
        ))}
        {days.map((iso) => {
          const items = itemsOn(iso)
          const n = Number(iso.slice(8))
          return (
            <button
              key={iso}
              type="button"
              role="gridcell"
              className={cn('agw-month-day', iso === today && 'is-today')}
              aria-label={`Dia ${n}${items.length ? `, ${items.length} ${items.length === 1 ? 'item' : 'itens'}` : ''}. Abrir o dia`}
              onClick={() => onOpenDay(iso)}
            >
              <span>{n}</span>
              <span className="agw-dots" aria-hidden="true">
                {items.slice(0, 3).map((i) => (
                  <i key={i.key} style={pillarStyle(i.pillar)} className={cn(i.done && 'is-done')} />
                ))}
              </span>
            </button>
          )
        })}
      </div>
      <p className="m-0 text-xs text-muted">Toque num dia para ver e marcar o que tem nele.</p>
    </div>
  )
}
