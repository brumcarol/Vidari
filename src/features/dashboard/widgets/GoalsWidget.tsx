import { Card, EmptyState, PillarTag, StatusBadge } from '@/design-system/components'
import { effectiveStatus, STATUSES } from '@/domain/statuses'
import { pillarVar } from '@/domain/pillars'
import { isOpen } from '@/domain/hooks'
import { goalProgress, projectProgress } from '@/domain/goals'
import { useGoals } from '@/features/goals/useGoals'
import { formatShortDate, todayISO } from '@/lib/format'

/**
 * Metas e projetos em andamento. Próximas etapas = tarefas abertas ligadas
 * à meta ou ao projeto. Progresso: o da meta; no projeto, calculado pelas tarefas ligadas.
 */
export function GoalsWidget() {
  const { goals, projects, src, isLoading } = useGoals()
  const tasks = src.tasks
  const today = todayISO()
  const linked = (id: string, kind: 'Meta' | 'Projeto') => tasks.filter((t) => t.status !== 'cancelado' && (kind === 'Meta' ? t.goalId === id : t.projectId === id))
  const active = [
    ...goals.map((g) => {
      const p = goalProgress(g, src, today)
      return { id: g.id, title: g.title, pillar: g.pillar, status: g.status, kind: 'Meta' as const, due: g.targetDate, progress: p.pct as number | undefined, label: p.label }
    }),
    ...projects.map((p) => {
      const pr = projectProgress(p, tasks, today)
      return { id: p.id, title: p.title, pillar: p.pillar, status: p.status, kind: 'Projeto' as const, due: p.dueDate, progress: pr.total ? pr.pct : undefined, label: `${pr.done} de ${pr.total} ${pr.total === 1 ? 'etapa' : 'etapas'}` }
    }),
  ]
    .filter((g) => !STATUSES[g.status].closed)
    .sort((a, b) => (a.due ?? '9').localeCompare(b.due ?? '9'))

  return (
    <Card icon="target" title="Metas e projetos" action={{ label: 'Abrir', to: '/metas-e-projetos' }}>
      {isLoading ? (
        <p className="text-sm text-muted">Carregando…</p>
      ) : active.length === 0 ? (
        <EmptyState ornament="key" title="Nenhuma meta ou projeto em andamento" />
      ) : (
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {active.slice(0, 4).map((g) => {
            const next = linked(g.id, g.kind)
              .filter(isOpen)
              .sort((a, b) => (a.dueDate ?? '9').localeCompare(b.dueDate ?? '9'))
              .slice(0, 2)
            return (
              <li key={g.id} className="goal-item" style={{ '--p': g.pillar ? pillarVar(g.pillar) : 'var(--v-no-pillar)' } as React.CSSProperties}>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="dash-item-name min-w-0 flex-1 text-sm font-semibold">{g.title}</span>
                  <StatusBadge status={effectiveStatus({ status: g.status, dueDate: g.due }, today)} />
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
                  <span>{g.kind}</span>
                  {g.pillar && <PillarTag pillar={g.pillar} />}
                  {typeof g.progress === 'number' && <span>{g.kind === 'Meta' ? g.label : `${g.progress}% · ${g.label}`}</span>}
                </div>
                {typeof g.progress === 'number' && (
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-label={`Progresso de ${g.title}`} aria-valuenow={g.progress} aria-valuemin={0} aria-valuemax={100}>
                    <div className="h-full" style={{ width: `${g.progress}%`, background: g.pillar ? pillarVar(g.pillar) : 'var(--v-brand)' }} />
                  </div>
                )}
                {next.length > 0 && (
                  <div className="mt-1.5 text-xs">
                    <span className="text-muted">Próximas etapas: </span>
                    {next.map((t, i) => (
                      <span key={t.id}>
                        {i > 0 && ' · '}
                        {t.title}
                        {t.dueDate && <span className="text-muted"> ({formatShortDate(new Date(t.dueDate + 'T12:00:00'))})</span>}
                      </span>
                    ))}
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}
