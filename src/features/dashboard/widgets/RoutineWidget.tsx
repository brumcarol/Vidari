import { useCollection } from '@/data/hooks'
import { Card, EmptyState, ItemRow } from '@/design-system/components'
import { formatTime, todayISO, weekdayOfISO } from '@/lib/format'
import { cn } from '@/lib/cn'

export function RoutineWidget() {
  const { data, isLoading } = useCollection('routine_blocks')
  const wd = weekdayOfISO(todayISO())
  const now = formatTime(new Date())
  const blocks = (data ?? [])
    .filter((b) => b.weekdays.length === 0 || b.weekdays.includes(wd))
    .sort((a, b) => a.startTime.localeCompare(b.startTime))
  const currentIdx = blocks.findLastIndex((b) => b.startTime <= now)

  return (
    <Card title="Rotina de hoje" action={{ label: 'Abrir', to: '/habitos' }}>
      {isLoading ? (
        <p className="text-sm text-muted">Carregando…</p>
      ) : blocks.length === 0 ? (
        <EmptyState title="Nenhuma rotina definida" />
      ) : (
        blocks.map((b, i) => (
          <ItemRow key={b.id} pillar={b.pillar} className={cn(i === currentIdx && 'font-semibold')}>
            <span className="item-meta w-11">{b.startTime}</span>
            <span className="item-title">{b.title}</span>
            {i === currentIdx && <span className="text-xs text-strong">agora</span>}
          </ItemRow>
        ))
      )}
    </Card>
  )
}
