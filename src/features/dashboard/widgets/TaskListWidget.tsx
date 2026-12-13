import { useState, type ReactNode } from 'react'
import type { TaskArea, Task } from '@/domain/entities'
import { Card, Checkbox, EmptyState, ItemRow, Segmented, StatusBadge } from '@/design-system/components'
import type { OrnamentName } from '@/design-system/icons/ornaments'
import { effectiveStatus, STATUSES } from '@/domain/statuses'
import { sortTasksForDisplay, TASK_ORDER_OUTSIDE, taskOrderGroup, useTasks, useToggleTask } from '@/domain/hooks'
import { addDaysISO, formatShortDate, todayISO, toISODateInTZ, weekdayOfISO } from '@/lib/format'
import { ItemDialog, type ItemTarget } from '@/features/calendar/ItemDialog'
import { DragHandle, useDragReorder } from '@/features/common/Reorder'
import { cn } from '@/lib/cn'

export type TaskFilter = 'todas' | 'hoje' | 'semana' | 'mes' | 'atrasadas' | 'semprazo'
export const TASK_FILTERS: { value: TaskFilter; label: string }[] = [
  { value: 'todas', label: 'Todas' },
  { value: 'hoje', label: 'Hoje' },
  { value: 'semana', label: 'Semana' },
  { value: 'mes', label: 'Mês' },
  { value: 'atrasadas', label: 'Atrasadas' },
  { value: 'semprazo', label: 'Sem prazo' },
]

/** Aplica o filtro de período ao prazo (semana = domingo a sábado; mês = mês do calendário). */
export function filterTasks(tasks: Task[], filter: TaskFilter, today: string) {
  const weekStart = addDaysISO(today, -weekdayOfISO(today))
  const weekEnd = addDaysISO(weekStart, 6)
  const month = today.slice(0, 7)
  return tasks.filter((t) => {
    const due = t.dueDate
    switch (filter) {
      case 'todas':
        return true
      case 'hoje':
        return due === today
      case 'semana':
        return !!due && due >= weekStart && due <= weekEnd
      case 'mes':
        return !!due && due.startsWith(month)
      case 'atrasadas':
        return effectiveStatus(t, today) === 'atrasado'
      case 'semprazo':
        return !due
    }
  })
}

const EMPTY: Record<TaskFilter, string> = {
  todas: '',
  hoje: 'Nada com prazo para hoje',
  semana: 'Nada com prazo nesta semana',
  mes: 'Nada com prazo neste mês',
  atrasadas: 'Nenhuma tarefa atrasada',
  semprazo: 'Nenhuma tarefa sem prazo',
}

/** Bloco de tarefas de uma ou mais áreas (Pendências, Casa, Beleza…). */
export function TaskListWidget({ title, icon, areas, to, empty, ornament, withFilters = false, onlyToday = false, top, topCount = 0 }: { title: string; icon: string; areas: TaskArea[]; to: string; empty: string; ornament: OrnamentName; withFilters?: boolean; /** só o que tem prazo hoje (Casa e Beleza): nada atrasado de outros dias, nada futuro */ onlyToday?: boolean; /** itens de outra fonte mostrados antes das tarefas (ex.: a Rotina da casa) */ top?: ReactNode; topCount?: number }) {
  const { tasks, isLoading } = useTasks()
  const toggle = useToggleTask()
  const today = todayISO()
  const [filter, setFilter] = useState<TaskFilter>('todas')
  const [target, setTarget] = useState<ItemTarget | null>(null)
  // abertas + as concluídas hoje (para poder desmarcar)
  const base = tasks.filter((t) => areas.includes(t.area) && t.status !== 'cancelado' && (!onlyToday || t.dueDate === today) && (!STATUSES[t.status].closed || (t.completedAt != null && toISODateInTZ(new Date(t.completedAt)) === today)))
  const all = sortTasksForDisplay(withFilters ? filterTasks(base, filter, today) : base, today)
  // tudo aparece no bloco; ele rola por dentro quando não cabe
  const list = all
  const reorder = useDragReorder('tasks', list, { groupOf: (t) => taskOrderGroup(t, today), outside: TASK_ORDER_OUTSIDE })

  return (
    <Card
      icon={icon}
      title={title}
      action={{ label: 'Abrir', to }}
      tools={
        withFilters ? (
          <div className="filter-seg">
            <Segmented<TaskFilter> label={`Filtrar ${title}`} value={filter} onChange={setFilter} options={TASK_FILTERS} />
          </div>
        ) : undefined
      }
    >
      {isLoading ? (
        <p className="text-sm text-muted">Carregando…</p>
      ) : list.length === 0 && topCount === 0 ? (
        <EmptyState ornament={ornament} title={filter === 'todas' ? empty : EMPTY[filter]} />
      ) : (
        <>
          {top}
          <div className="contents" {...reorder.listProps}>
          {list.map((t) => {
            const status = effectiveStatus(t, today)
            const done = t.status === 'concluido'
            return (
              <ItemRow key={t.id} pillar={t.pillar} done={done} className={cn('is-tinted', reorder.rowProps(t.id).className)} reorderId={t.id}>
                <DragHandle {...reorder.handleProps(t.id, t.title)} />
                <Checkbox checked={done} onChange={(v) => toggle(t, v)} label={`Concluir: ${t.title}`} />
                <span className="item-title min-w-0">
                  <button type="button" className="item-open" onClick={() => setTarget({ kind: 'task', id: t.id, date: t.dueDate && t.dueDate >= today ? t.dueDate : today })}>
                    {t.title}
                  </button>
                  {t.dueDate && !done && <span className="block text-xs font-normal text-muted">prazo {formatShortDate(new Date(t.dueDate + 'T12:00:00'))}</span>}
                </span>
                {!done && <StatusBadge status={status} />}
              </ItemRow>
            )
          })}
          </div>
        </>
      )}
      <ItemDialog target={target} onClose={() => setTarget(null)} />
    </Card>
  )
}
