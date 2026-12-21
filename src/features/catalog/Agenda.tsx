import { useMemo, useState } from 'react'
import { Checkbox } from '@/design-system/components'
import type { CalendarItem } from '@/domain/calendar'
import { dayLabel } from '@/domain/tasks'
import { addDaysISO, formatTime, toISODateInTZ, formatHM } from '@/lib/format'
import { moonDay, principalPhasesBetween } from '@/lib/moon'
import { cn } from '@/lib/cn'
import { MoonMark, itemStyle } from '../calendar/shared'
import { Nav } from '../habits/views'
import { rangeLabel } from './shared'
import { ItemChips, type ItemLists } from '../common/EditChips'
import { ItemPencil } from '../calendar/ItemPencil'

const DAYS = 30

/** Agenda corrida: os próximos 30 dias, um embaixo do outro. Boa no celular. */
export function AgendaView({
  itemsOn,
  today,
  onToggle,
  onOpenItem,
  onOpenDay,
  onOpenMoon,
  data,
}: {
  /** com os dados, cada item ganha as etiquetas para editar ali mesmo */
  data?: ItemLists
  itemsOn: (iso: string) => CalendarItem[]
  today: string
  onToggle: (item: CalendarItem, iso: string, done: boolean) => void
  onOpenItem: (item: CalendarItem, iso: string) => void
  onOpenDay?: (iso: string) => void
  onOpenMoon?: (at: Date) => void
}) {
  const [start, setStart] = useState(today)
  const end = addDaysISO(start, DAYS - 1)
  const exact = useMemo(() => principalPhasesBetween(start, end, toISODateInTZ), [start, end])
  const days = useMemo(
    () =>
      Array.from({ length: DAYS }, (_, i) => addDaysISO(start, i))
        .map((iso) => ({ iso, items: itemsOn(iso), moon: moonDay(iso, exact) }))
        .filter((d) => d.items.length || d.iso === today || d.moon.exact),
    [start, itemsOn, exact, today],
  )

  return (
    <section className="card min-w-0">
      <Nav
        label={rangeLabel(start, end)}
        onPrev={() => setStart(addDaysISO(start, -DAYS))}
        onNext={() => setStart(addDaysISO(start, DAYS))}
        prevLabel="30 dias antes"
        nextLabel="30 dias depois"
        extra={
          start !== today && (
            <button type="button" className="btn btn-secondary btn-sm ml-auto" onClick={() => setStart(today)}>
              A partir de hoje
            </button>
          )
        }
      />
      <ol className="agenda" aria-label={`Agenda de ${rangeLabel(start, end)}`}>
        {days.map(({ iso, items, moon }) => (
          <li key={iso} className={cn('agenda-day', iso === today && 'is-today')}>
            <div className="agenda-date">
              {onOpenDay ? (
                <button type="button" className="agenda-date-btn" onClick={() => onOpenDay(iso)}>
                  {dayLabel(iso, today)}
                </button>
              ) : (
                <b>{dayLabel(iso, today)}</b>
              )}
              {moon.exact && (
                <span className="inline-flex items-center gap-1 text-xs text-muted">
                  <MoonMark moon={moon} onOpen={onOpenMoon ? () => onOpenMoon(moon.exact!.at) : undefined} />
                  {moon.exact.name} · {formatTime(moon.exact.at)}
                </span>
              )}
            </div>
            {items.length === 0 ? (
              <p className="m-0 text-xs text-muted">Nada marcado.</p>
            ) : (
              <ul className="m-0 flex list-none flex-col gap-1 p-0">
                {items.map((it) => (
                  <li key={it.key} className={cn('agenda-item', it.done && 'is-done')} style={itemStyle(it)}>
                    <Checkbox checked={it.done} onChange={(v) => onToggle(it, iso, v)} label={`Concluir: ${it.title}`} />
                    <span className="agenda-time tabular-nums">{it.start ? formatHM(it.start) : '—'}</span>
                    <span className="flex min-w-0 flex-col">
                      <button type="button" className="pend-title text-left" onClick={() => onOpenItem(it, iso)}>
                        {it.title}
                      </button>
                      <span className="text-[0.6875rem] text-muted">{it.origin}</span>
                      {data && <ItemChips kind={it.kind} id={it.id} data={data} />}
                    </span>
                    <ItemPencil item={it} date={iso} className="ml-auto" />
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ol>
      <p className="mb-0 mt-2 text-xs text-muted">Só aparecem os dias com alguma coisa (e hoje). As fases principais da Lua aparecem no dia em que acontecem.</p>
    </section>
  )
}
