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
      <div className="flex flex-1 flex-col gap-1.5">
        {pillarList().map((p) => {
          const open = tasks.filter((t) => t.pillar === p.key && !STATUSES[t.status].closed)
          const late = open.filter((t) => effectiveStatus(t, today) === 'atrasado').length
          const activeGoals = goals.filter((g) => g.pillar === p.key && !STATUSES[g.status].closed).length
          const h = habits.filter((x) => x.habit.pillar === p.key)
          const hDone = h.filter((x) => x.log?.done).length
          return (
            <Link key={p.key} to={p.path} className="item-row pillar-link flex-1 text-ink no-underline" style={{ '--p': pillarVar(p.key) } as React.CSSProperties}>
              <Icon name={p.icon} className="h-4 w-4 shrink-0" style={{ color: pillarVar(p.key) }} />
              <span className="shrink-0 font-semibold">{p.name}</span>
              <span className="ml-auto min-w-0 text-right text-xs text-muted">
                {open.length} {open.length === 1 ? 'tarefa aberta' : 'tarefas abertas'}
                {late > 0 && <strong className="text-[color:var(--v-status-atrasado)]"> · {late} atrasada{late > 1 ? 's' : ''}</strong>}
                {' · '}
                {activeGoals} {activeGoals === 1 ? 'meta ativa' : 'metas ativas'}
                {h.length > 0 && ` · hábitos ${hDone}/${h.length}`}
              </span>
            </Link>
          )
        })}
      </div>
    </Card>
  )
}
