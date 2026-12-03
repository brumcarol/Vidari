import { useCollection } from '@/data/hooks'
import { Card, EmptyState, ItemRow } from '@/design-system/components'
import { todayISO } from '@/lib/format'

export function AgendaWidget() {
  const { data, isLoading } = useCollection('events', { date: todayISO() })
  const events = [...(data ?? [])].sort((a, b) => (a.startTime ?? '00:00').localeCompare(b.startTime ?? '00:00'))
  return (
    <Card title="Agenda de hoje" action={{ label: 'Calendário', to: '/calendario' }}>
      {isLoading ? (
        <p className="text-sm text-muted">Carregando…</p>
      ) : events.length === 0 ? (
        <EmptyState title="Nenhum compromisso hoje" />
      ) : (
        events.map((e) => (
          <ItemRow key={e.id} pillar={e.pillar}>
            <span className="item-meta w-11">{e.allDay ? 'Dia' : e.startTime}</span>
            <span className="item-title">{e.title}</span>
            {e.location && <span className="item-meta hidden tablet:inline">{e.location}</span>}
          </ItemRow>
        ))
      )}
    </Card>
  )
}
