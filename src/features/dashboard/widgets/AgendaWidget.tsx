import { Card, EmptyState, ItemRow } from '@/design-system/components'
import { useEventsForDay } from '@/domain/day'
import { describeRule } from '@/lib/recurrence'
import { todayISO } from '@/lib/format'

/** Agenda de hoje: compromissos pontuais de hoje + recorrências (semanais, mensais…) que caem hoje. Não mostra a rotina. */
export function AgendaWidget() {
  const { events, isLoading } = useEventsForDay(todayISO())
  return (
    <Card icon="calendar" title="Agenda de hoje" action={{ label: 'Calendário', to: '/calendario' }}>
      {isLoading ? (
        <p className="text-sm text-muted">Carregando…</p>
      ) : events.length === 0 ? (
        <EmptyState ornament="stars" title="Nenhum compromisso hoje" />
      ) : (
        events.map((e) => {
          const rule = describeRule(e.recurrence)
          return (
            <ItemRow key={e.id} pillar={e.pillar}>
              <span className="item-meta min-w-[4.5rem] shrink-0 whitespace-nowrap">{e.allDay ? 'Dia todo' : `${e.startTime ?? ''}${e.endTime ? `–${e.endTime}` : ''}`}</span>
              <span className="item-title">{e.title}</span>
              {e.location && <span className="item-meta hidden truncate tablet:inline">{e.location}</span>}
              {rule && <span className="item-meta">{rule}</span>}
            </ItemRow>
          )
        })
      )}
    </Card>
  )
}
