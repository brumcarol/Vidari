import { useCollection } from '@/data/hooks'
import { Card, EmptyState, ItemRow } from '@/design-system/components'
import { addDaysISO, todayISO } from '@/lib/format'
import { isOpen } from '@/domain/hooks'
import { LOCALE } from '@/config/locale'

/** Próximos 14 dias: compromissos e prazos de tarefas, agrupados por dia. */
export function UpcomingWidget() {
  const events = useCollection('events')
  const tasks = useCollection('tasks')
  const today = todayISO()
  const end = addDaysISO(today, 14)
  const tomorrow = addDaysISO(today, 1)
  const items = [
    ...(events.data ?? []).filter((e) => e.date >= tomorrow && e.date <= end).map((e) => ({ id: e.id, date: e.date, time: e.startTime, title: e.title, pillar: e.pillar, kind: 'evento' })),
    ...(tasks.data ?? []).filter((t) => isOpen(t) && t.dueDate && t.dueDate >= tomorrow && t.dueDate <= end).map((t) => ({ id: t.id, date: t.dueDate!, time: t.dueTime, title: t.title, pillar: t.pillar, kind: 'prazo' })),
  ].sort((a, b) => (a.date + (a.time ?? '')).localeCompare(b.date + (b.time ?? '')))

  const days = [...new Set(items.map((i) => i.date))]
  const fmt = new Intl.DateTimeFormat(LOCALE.language, { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })

  return (
    <Card title="Próximos acontecimentos" action={{ label: 'Calendário', to: '/calendario' }}>
      {events.isLoading || tasks.isLoading ? (
        <p className="text-sm text-muted">Carregando…</p>
      ) : items.length === 0 ? (
        <EmptyState title="Nada nos próximos 14 dias" />
      ) : (
        days.slice(0, 5).map((d) => (
          <div key={d} className="mb-2 last:mb-0">
            <div className="mb-0.5 text-xs font-semibold text-ornament first-letter:uppercase">{fmt.format(new Date(d + 'T00:00:00Z'))}</div>
            {items
              .filter((i) => i.date === d)
              .map((i) => (
                <ItemRow key={i.id} pillar={i.pillar}>
                  <span className="item-meta w-11">{i.time ?? (i.kind === 'prazo' ? 'prazo' : '')}</span>
                  <span className="item-title">{i.title}</span>
                </ItemRow>
              ))}
          </div>
        ))
      )}
    </Card>
  )
}
