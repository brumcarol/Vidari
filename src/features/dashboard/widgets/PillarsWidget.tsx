import { Link } from '@tanstack/react-router'
import { useCollection } from '@/data/hooks'
import { Card } from '@/design-system/components'
import { Icon } from '@/design-system/icons/Icon'
import { pillarList, pillarVar } from '@/domain/pillars'
import { effectiveStatus, STATUSES } from '@/domain/statuses'
import { useHabitsForDay } from '@/domain/hooks'
import { todayISO } from '@/lib/format'

/** Resumo dos pilares calculado a partir de tarefas, metas e hábitos reais. */
export function PillarsWidget() {
  const tasks = useCollection('tasks').data ?? []
  const goals = useCollection('goals').data ?? []
  const today = todayISO()
  const { items: habits } = useHabitsForDay(today)

  return (
    <Card icon="compass" title="Pilares da vida" action={{ label: 'Metas e projetos', to: '/metas-e-projetos' }}>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,10rem),1fr))] gap-2.5">
        {pillarList().map((p) => {
          const open = tasks.filter((t) => t.pillar === p.key && !STATUSES[t.status].closed)
          const late = open.filter((t) => effectiveStatus(t, today) === 'atrasado').length
          const activeGoals = goals.filter((g) => g.pillar === p.key && !STATUSES[g.status].closed).length
          const h = habits.filter((x) => x.habit.pillar === p.key)
          const hDone = h.filter((x) => x.log?.done).length
          return (
            <Link
              key={p.key}
              to={p.path}
              className="relative block overflow-hidden rounded-[calc(var(--v-radius)*.75)] border border-line bg-surface px-3 pb-3.5 pt-2.5 text-ink no-underline hover:bg-surface-2"
            >
              <span className="flex items-center gap-1.5 text-[0.8125rem] font-bold">
                <Icon name={p.icon} className="h-3.5 w-3.5" style={{ color: pillarVar(p.key) }} />
                {p.name}
              </span>
              <span className="mt-1 block text-xs text-muted">
                {open.length} {open.length === 1 ? 'tarefa aberta' : 'tarefas abertas'}
                {late > 0 && <strong className="text-[color:var(--v-status-atrasado)]"> · {late} atrasada{late > 1 ? 's' : ''}</strong>}
              </span>
              <span className="block text-xs text-muted">
                {activeGoals} {activeGoals === 1 ? 'meta ativa' : 'metas ativas'}
                {h.length > 0 && ` · hábitos ${hDone}/${h.length}`}
              </span>
              <span className="absolute inset-x-0 bottom-0 h-[3px]" style={{ background: pillarVar(p.key) }} />
            </Link>
          )
        })}
      </div>
    </Card>
  )
}
