import { useState } from 'react'
import { Card, Checkbox, EmptyState, ItemRow } from '@/design-system/components'
import { ItemDialog, type ItemTarget } from '@/features/calendar/ItemDialog'
import { useHabitsForDay, useToggleHabit } from '@/domain/hooks'
import { todayISO } from '@/lib/format'

export function HabitsWidget() {
  const today = todayISO()
  const { items, isLoading } = useHabitsForDay(today)
  const toggle = useToggleHabit()
  const done = items.filter((i) => i.log?.done).length
  const [target, setTarget] = useState<ItemTarget | null>(null)
  return (
    <Card icon="repeat" title={items.length ? `Hábitos de hoje · ${done}/${items.length}` : 'Hábitos de hoje'} action={{ label: 'Hábitos', to: '/habitos' }}>
      {isLoading ? (
        <p className="text-sm text-muted">Carregando…</p>
      ) : items.length === 0 ? (
        <EmptyState ornament="fern" title="Nenhum hábito para hoje" />
      ) : (
        items.map(({ habit, log }) => (
          <ItemRow key={habit.id} pillar={habit.pillar} done={!!log?.done} className="is-tinted">
            <Checkbox checked={!!log?.done} onChange={(v) => toggle(habit.id, today, log?.id ?? null, v)} label={`Marcar hábito: ${habit.name}`} />
            <span className="item-title">
              <button type="button" className="item-open" onClick={() => setTarget({ kind: 'habit', id: habit.id, date: today })}>
                {habit.name}
              </button>
            </span>
            <span className="item-meta">{log?.done ? 'feito' : 'a fazer'}</span>
          </ItemRow>
        ))
      )}
      <ItemDialog target={target} onClose={() => setTarget(null)} />
    </Card>
  )
}
