import { DragHandle, useDragReorder } from '@/features/common/Reorder'
import { useMemo, useState } from 'react'
import { Card, Checkbox, EmptyState } from '@/design-system/components'
import { ItemDialog, type ItemTarget } from '@/features/calendar/ItemDialog'
import { useToggleHabit } from '@/domain/hooks'
import { useCollection } from '@/data/hooks'
import { doneDates, habitDueOn, isFlexible, periodOf, targetOf } from '@/domain/habits'
import type { Habit, HabitLog } from '@/domain/entities'
import { todayISO } from '@/lib/format'
import { cn } from '@/lib/cn'
import { pillarStyle } from '@/features/calendar/shared'

/** Hábitos de hoje (28/12, pedido dela): um por linha, com o quadradinho. A semana toda fica na página Hábitos. */
export function HabitsWidget() {
  const today = todayISO()
  const habitsQ = useCollection('habits')
  const logsQ = useCollection('habit_logs')
  const toggle = useToggleHabit()
  const [target, setTarget] = useState<ItemTarget | null>(null)
  const logs = useMemo(() => logsQ.data ?? [], [logsQ.data])
  const rows = useMemo(
    () =>
      (habitsQ.data ?? [])
        .filter((h) => !h.archived)
        .sort((a, b) => a.position - b.position)
        .flatMap((h): { h: Habit; log: HabitLog | undefined; note: string | null }[] => {
          const log = logs.find((l) => l.habitId === h.id && l.date === today)
          if (!isFlexible(h)) return habitDueOn(h, today) ? [{ h, log, note: null }] : []
          // “X vezes na semana”: aparece enquanto falta (ou se foi feito hoje)
          const p = periodOf(h, today)
          const count = [...doneDates(logs, h.id)].filter((d) => d >= p.from && d <= p.to).length
          return log?.done || count < targetOf(h) ? [{ h, log, note: `${count} de ${targetOf(h)}` }] : []
        }),
    [habitsQ.data, logs, today],
  )
  const reorder = useDragReorder('habits', rows.map((r) => r.h))
  const done = rows.filter((r) => r.log?.done).length
  return (
    <Card icon="repeat" title={rows.length ? <>Hábitos <span className="card-count">{done}/{rows.length} hoje</span></> : 'Hábitos'} action={{ label: 'Hábitos', to: '/habitos' }}>
      {habitsQ.isLoading ? (
        <p className="text-sm text-muted">Carregando…</p>
      ) : rows.length === 0 ? (
        <EmptyState ornament="fern" title="Nenhum hábito para hoje" />
      ) : (
        <div className="flex flex-col gap-1.5" role="group" aria-label="Hábitos de hoje" {...reorder.listProps}>
          {rows.map(({ h, log, note }) => (
            <div key={h.id} {...reorder.rowProps(h.id)} className={cn('week-item house-item rt-item', log?.done && 'is-done', reorder.rowProps(h.id).className)} style={pillarStyle(h.pillar)}>
              <DragHandle {...reorder.handleProps(h.id, h.name)} />
              <Checkbox checked={!!log?.done} onChange={(v) => toggle(h.id, today, log?.id ?? null, v)} label={`Concluir: ${h.name}`} />
              <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2">
                <button type="button" className="week-item-title text-left" onClick={() => setTarget({ kind: 'habit', id: h.id, date: today })}>
                  {h.name}
                </button>
                {note && <span className="house-item-meta">{note}</span>}
              </div>
            </div>
          ))}
        </div>
      )}
      <ItemDialog target={target} onClose={() => setTarget(null)} />
    </Card>
  )
}
