import type { TaskArea } from '@/domain/entities'
import { Card, Checkbox, EmptyState, ItemRow, StatusBadge } from '@/design-system/components'
import { effectiveStatus, STATUSES } from '@/domain/statuses'
import { sortTasksForDisplay, useTasks, useToggleTask } from '@/domain/hooks'
import { formatShortDate, todayISO, toISODateInTZ } from '@/lib/format'

/** Bloco genérico de tarefas de uma ou mais áreas (Pendências, Casa, Beleza…). */
export function TaskListWidget({ title, areas, to, empty, limit = 6 }: { title: string; areas: TaskArea[]; to: string; empty: string; limit?: number }) {
  const { tasks, isLoading } = useTasks()
  const toggle = useToggleTask()
  const today = todayISO()
  const list = sortTasksForDisplay(
    tasks.filter((t) => areas.includes(t.area) && t.status !== 'cancelado' && (!STATUSES[t.status].closed || (t.completedAt != null && toISODateInTZ(new Date(t.completedAt)) === today))),
    today,
  ).slice(0, limit)

  return (
    <Card title={title} action={{ label: 'Abrir', to }}>
      {isLoading ? (
        <p className="text-sm text-muted">Carregando…</p>
      ) : list.length === 0 ? (
        <EmptyState title={empty} />
      ) : (
        list.map((t) => {
          const status = effectiveStatus(t, today)
          const done = t.status === 'concluido'
          return (
            <ItemRow key={t.id} pillar={t.pillar} done={done}>
              <Checkbox checked={done} onChange={(v) => toggle(t, v)} label={`Concluir: ${t.title}`} />
              <span className="item-title">{t.title}</span>
              {t.dueDate && !done && <span className="item-meta hidden desktop:inline">{formatShortDate(new Date(t.dueDate + 'T12:00:00'))}</span>}
              {!done && <StatusBadge status={status} />}
            </ItemRow>
          )
        })
      )}
    </Card>
  )
}
