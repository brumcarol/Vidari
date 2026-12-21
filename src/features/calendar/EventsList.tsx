import { useMemo, useState } from 'react'
import { formatHM } from '@/lib/format'
import { nextEventDate } from '@/domain/catalog'
import { CALENDAR_VIEW_LABELS, type CalendarEvent } from '@/domain/entities'
import { PILLARS } from '@/domain/pillars'
import { describeRepeat } from '@/domain/tasks'
import { isManualViews } from '@/domain/calendar-rules'
import { EventChips } from '../common/EditChips'
import { agendaDay, shortDay } from '../catalog/shared'
import { pillarStyle } from './shared'
import { ItemPencil } from './ItemPencil'
import { NotionTable, textCol, type NCol, type NotionSettings } from '../common/NotionTable'
import { useUpdate } from '@/data/hooks'
import { pillarPick } from '../common/pillarPick'

type Row = { e: CalendarEvent; next: string | null }
const time = (e: CalendarEvent) => (e.allDay || !e.startTime ? 'dia todo' : `${formatHM(e.startTime)}${e.endTime ? `–${formatHM(e.endTime)}` : ''}`)

function useRows(events: CalendarEvent[], today: string) {
  return useMemo(() => {
    const rows: Row[] = events.map((e) => ({ e, next: nextEventDate(e, today) }))
    const upcoming = rows.filter((r) => r.next).sort((a, b) => a.next!.localeCompare(b.next!) || (a.e.startTime ?? '').localeCompare(b.e.startTime ?? ''))
    const past = rows.filter((r) => !r.next).sort((a, b) => b.e.date.localeCompare(a.e.date))
    return { upcoming, past }
  }, [events, today])
}

/** Lista dos compromissos: os próximos primeiro (na próxima data), depois os que já passaram. */
export function EventsListView({ events, today, onOpen }: { events: CalendarEvent[]; today: string; onOpen: (e: CalendarEvent, date: string) => void }) {
  const { upcoming, past } = useRows(events, today)
  const [showPast, setShowPast] = useState(false)
  if (!events.length) return <p className="m-0 py-6 text-center text-sm text-muted">Nenhum compromisso ainda.</p>
  const item = ({ e, next }: Row) => (
    <li key={e.id} className="agenda-item" style={pillarStyle(e.pillar)}>
      <span className="agenda-time">{agendaDay(next ?? e.date)}</span>
      <span className="flex min-w-0 flex-col">
        <button type="button" className="pend-title text-left" onClick={() => onOpen(e, next ?? e.date)}>
          {e.title}
        </button>
        <span className="text-[0.6875rem] text-muted">{[shortDay(next ?? e.date), time(e), describeRepeat({ recurrence: e.recurrence, dueDate: e.date }), e.location].filter(Boolean).join(' · ')}</span>
        <EventChips event={e} />
      </span>
      <ItemPencil item={{ kind: 'event', id: e.id, title: e.title }} date={next ?? e.date} className="ml-auto" />
    </li>
  )
  return (
    <section className="card min-w-0">
      <h2 className="mb-2 mt-0 text-base font-bold">Próximos compromissos</h2>
      {upcoming.length ? <ul className="m-0 flex list-none flex-col gap-1 p-0">{upcoming.map(item)}</ul> : <p className="m-0 text-sm text-muted">Nada pela frente.</p>}
      {past.length > 0 && (
        <>
          <button type="button" className="btn btn-ghost btn-sm mt-3" aria-expanded={showPast} onClick={() => setShowPast((v) => !v)}>
            {showPast ? 'Esconder' : 'Ver'} os que já passaram ({past.length})
          </button>
          {showPast && <ul className="m-0 mt-1 flex list-none flex-col gap-1 p-0 opacity-80">{past.map(item)}</ul>}
        </>
      )}
    </section>
  )
}

/** Tabela dos compromissos, com as colunas de cada um. */
export function EventsTableView({ events, today, onOpen, layout, stored, onStore }: { events: CalendarEvent[]; today: string; onOpen: (e: CalendarEvent, date: string) => void; layout?: 'table' | 'list'; stored?: NotionSettings; onStore?: (s: NotionSettings) => void }) {
  const { upcoming, past } = useRows(events, today)
  const update = useUpdate('events')
  if (!events.length) return <p className="m-0 py-6 text-center text-sm text-muted">Nenhum compromisso ainda.</p>
  type R = (typeof upcoming)[number]
  const shows = (e: CalendarEvent) => (isManualViews(e.views) ? e.views!.map((v) => CALENDAR_VIEW_LABELS[v]).join(', ') : 'Automático')
  const columns: NCol<R>[] = [
    textCol('title', 'Compromisso', (r) => r.e.title, {
      fixed: true,
      group: undefined,
      filter: undefined,
      cell: ({ e, next }) => (
        <>
          <span className="flex items-center gap-1.5">
            <button type="button" className="pend-title text-left" onClick={() => onOpen(e, next ?? e.date)}>
              {e.title}
            </button>
            <ItemPencil item={{ kind: 'event', id: e.id, title: e.title }} date={next ?? e.date} />
          </span>
          <EventChips event={e} />
        </>
      ),
    }),
    textCol('next', 'Próxima data', (r) => r.next ?? `~${r.e.date}`, {
      group: (r) => ({ key: r.next ? 'prox' : 'passou', label: r.next ? 'Próximos' : 'Já passaram', order: r.next ? 0 : 1 }),
      filter: undefined,
      cell: (r) => <span className="whitespace-nowrap">{r.next ? shortDay(r.next) : `passou (${shortDay(r.e.date)})`}</span>,
    }),
    textCol('time', 'Horário', (r) => time(r.e), { group: undefined, filter: undefined, cell: (r) => <span className="whitespace-nowrap tabular-nums">{time(r.e)}</span> }),
    textCol('repeat', 'Repete', (r) => describeRepeat({ recurrence: r.e.recurrence, dueDate: r.e.date })),
    textCol('pillar', 'Pilar', (r) => (r.e.pillar ? PILLARS[r.e.pillar].name : ''), { pick: pillarPick<R>((r) => r.e.pillar, (r, pillar) => update.mutate({ id: r.e.id, patch: { pillar } })) }),
    textCol('location', 'Local', (r) => r.e.location),
    textCol('views', 'Aparece em', (r) => shows(r.e)),
  ]
  return (
    <NotionTable
      props="compromisso"
      label="Compromissos"
      layout={layout}
      stored={stored}
      onStore={onStore}
      rows={[...upcoming, ...past]}
      columns={columns}
      rowKey={(r) => r.e.id}
      rowStyle={(r) => pillarStyle(r.e.pillar)}
      rowClass={(r) => !r.next && 'opacity-60'}
      searchText={(r) => [r.e.title, r.e.location, r.e.pillar ? PILLARS[r.e.pillar].name : ''].filter(Boolean).join(' ')}
      countLabel={(n) => (n === 1 ? '1 compromisso' : `${n} compromissos`)}
    />
  )
}
