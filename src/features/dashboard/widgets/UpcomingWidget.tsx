import { useMemo } from 'react'
import { useCollection } from '@/data/hooks'
import { Card, EmptyState, ItemRow } from '@/design-system/components'
import { addDaysISO, todayISO } from '@/lib/format'
import { isOpen } from '@/domain/hooks'
import { eventsOn } from '@/domain/day'
import { LOCALE } from '@/config/locale'
import type { PillarKey } from '@/domain/pillars'

const fmt = new Intl.DateTimeFormat(LOCALE.language, { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })

/**
 * Próximos 14 dias, a partir de amanhã (hoje já aparece na Agenda de hoje):
 * compromissos (inclusive recorrentes) e prazos de tarefas, agrupados por dia.
 */
export function UpcomingWidget() {
  const events = useCollection('events')
  const tasks = useCollection('tasks')
  const today = todayISO()
  const days = useMemo(() => {
    const out: { date: string; items: { id: string; time?: string | null; title: string; pillar?: PillarKey | null; kind: 'evento' | 'prazo' }[] }[] = []
    for (let i = 1; i <= 14 && out.length < 5; i++) {
      const d = addDaysISO(today, i)
      const items = [
        ...eventsOn(events.data ?? [], d).map((e) => ({ id: `${e.id}:${d}`, time: e.allDay ? null : e.startTime, title: e.title, pillar: e.pillar, kind: 'evento' as const })),
        ...(tasks.data ?? []).filter((t) => isOpen(t) && t.area !== 'inbox' && t.dueDate === d).map((t) => ({ id: t.id, time: t.dueTime, title: t.title, pillar: t.pillar, kind: 'prazo' as const })),
      ]
      if (items.length) out.push({ date: d, items })
    }
    return out
  }, [events.data, tasks.data, today])

  return (
    <Card title="Próximos acontecimentos" action={{ label: 'Calendário', to: '/calendario' }}>
      {events.isLoading || tasks.isLoading ? (
        <p className="text-sm text-muted">Carregando…</p>
      ) : days.length === 0 ? (
        <EmptyState ornament="grimoire" title="Nada nos próximos 14 dias" />
      ) : (
        days.map(({ date, items }) => (
          <div key={date} className="mb-2 last:mb-0">
            <div className="mb-0.5 text-xs font-semibold text-ornament first-letter:uppercase">{fmt.format(new Date(date + 'T00:00:00Z'))}</div>
            {items.map((i) => (
              <ItemRow key={i.id} pillar={i.pillar}>
                <span className="item-meta w-11">{i.time ?? (i.kind === 'prazo' ? 'prazo' : 'dia')}</span>
                <span className="item-title">{i.title}</span>
              </ItemRow>
            ))}
          </div>
        ))
      )}
    </Card>
  )
}
