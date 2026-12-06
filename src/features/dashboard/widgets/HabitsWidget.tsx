import { DragHandle, useDragReorder } from '@/features/common/Reorder'
import { useMemo, useState } from 'react'
import { Card, EmptyState } from '@/design-system/components'
import { ItemDialog, type ItemTarget } from '@/features/calendar/ItemDialog'
import { useToggleHabit } from '@/domain/hooks'
import { useCollection } from '@/data/hooks'
import { doneDates, frequencyOf, habitDueOn, isFlexible, weekStartOf } from '@/domain/habits'
import { addDaysISO, todayISO } from '@/lib/format'
import { cn } from '@/lib/cn'
import { pillarStyle } from '@/features/calendar/shared'

const LETTERS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']
const WD = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']

/** Hábitos: a semana toda (domingo a sábado), um quadradinho por dia para marcar. O nome abre a mini página. */
export function HabitsWidget() {
  const today = todayISO()
  const habitsQ = useCollection('habits')
  const logsQ = useCollection('habit_logs')
  const toggle = useToggleHabit()
  const [target, setTarget] = useState<ItemTarget | null>(null)
  const habits = useMemo(() => (habitsQ.data ?? []).filter((h) => !h.archived).sort((a, b) => a.position - b.position), [habitsQ.data])
  const logs = useMemo(() => logsQ.data ?? [], [logsQ.data])
  const reorder = useDragReorder('habits', habits)
  const start = weekStartOf(today)
  const days = Array.from({ length: 7 }, (_, i) => addDaysISO(start, i))
  const dueToday = habits.filter((h) => isFlexible(h) || habitDueOn(h, today))
  const doneToday = dueToday.filter((h) => logs.some((l) => l.habitId === h.id && l.date === today && l.done)).length
  return (
    <Card icon="repeat" title={dueToday.length ? <>Hábitos <span className="card-count">{doneToday}/{dueToday.length} hoje</span></> : 'Hábitos'} action={{ label: 'Hábitos', to: '/habitos' }}>
      {habitsQ.isLoading ? (
        <p className="text-sm text-muted">Carregando…</p>
      ) : habits.length === 0 ? (
        <EmptyState ornament="fern" title="Nenhum hábito ainda" />
      ) : (
        <div className="hw-grid" role="table" aria-label="Hábitos da semana" {...reorder.listProps}>
          <span />
          {days.map((iso, i) => (
            <span key={iso} className={cn('m-head', iso === today && 'is-today')} aria-label={WD[i]}>
              {LETTERS[i]}
            </span>
          ))}
          {habits.map((h) => {
            const done = doneDates(logs, h.id)
            const flex = isFlexible(h)
            return (
              <div key={h.id} className="contents" role="row">
                <span data-reorder-id={h.id} className={cn('m-name has-handle', reorder.rowProps(h.id).className)} style={pillarStyle(h.pillar)}>
                  <DragHandle {...reorder.handleProps(h.id, h.name)} />
                  <span className="flex min-w-0 flex-col">
                    <button type="button" className="pend-title truncate text-left text-xs" onClick={() => setTarget({ kind: 'habit', id: h.id, date: today })}>
                      {h.name}
                    </button>
                    {frequencyOf(h) !== 'diario' && <span className="truncate text-[0.625rem] text-muted">{frequencyOf(h) === 'semanal' ? 'semanal' : 'mensal'}</span>}
                  </span>
                </span>
                {days.map((iso, i) => {
                  const due = flex || habitDueOn(h, iso)
                  const isDone = done.has(iso)
                  const log = logs.find((l) => l.habitId === h.id && l.date === iso)
                  const state = isDone ? 'feito' : due ? 'não feito' : 'não é dia'
                  return (
                    <button
                      key={iso}
                      type="button"
                      role="checkbox"
                      aria-checked={isDone}
                      disabled={iso > today}
                      aria-label={`${h.name}, ${WD[i]}: ${state}`}
                      title={`${h.name} · ${WD[i]} · ${state}`}
                      className={cn('m-cell', isDone && 'is-on', !due && !isDone && 'is-off', iso > today && 'is-future', iso === today && 'is-today')}
                      style={pillarStyle(h.pillar)}
                      onClick={() => toggle(h.id, iso, log?.id ?? null, !isDone)}
                    />
                  )
                })}
              </div>
            )
          })}
        </div>
      )}
      <ItemDialog target={target} onClose={() => setTarget(null)} />
    </Card>
  )
}
