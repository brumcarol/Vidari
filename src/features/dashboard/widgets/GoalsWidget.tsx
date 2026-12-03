import { useCollection } from '@/data/hooks'
import { Card, EmptyState, PillarTag, StatusBadge } from '@/design-system/components'
import { effectiveStatus, STATUSES } from '@/domain/statuses'
import { pillarVar } from '@/domain/pillars'
import { todayISO } from '@/lib/format'

export function GoalsWidget() {
  const goals = useCollection('goals')
  const projects = useCollection('projects')
  const today = todayISO()
  const active = [
    ...(goals.data ?? []).map((g) => ({ ...g, kind: 'Meta' as const, due: g.targetDate })),
    ...(projects.data ?? []).map((p) => ({ ...p, kind: 'Projeto' as const, due: p.dueDate, progress: undefined as number | undefined })),
  ].filter((g) => !STATUSES[g.status].closed)

  return (
    <Card title="Metas e projetos" action={{ label: 'Abrir', to: '/metas-e-projetos' }}>
      {goals.isLoading || projects.isLoading ? (
        <p className="text-sm text-muted">Carregando…</p>
      ) : active.length === 0 ? (
        <EmptyState title="Nenhuma meta ou projeto ativo" />
      ) : (
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {active.slice(0, 5).map((g) => (
            <li key={g.id} className="border-t border-line pt-3 first:border-0 first:pt-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="flex-1 text-sm font-semibold">{g.title}</span>
                <StatusBadge status={effectiveStatus({ status: g.status, dueDate: g.due }, today)} />
              </div>
              <div className="mt-1.5 flex items-center gap-2 text-xs text-muted">
                <span>{g.kind}</span>
                {g.pillar && <PillarTag pillar={g.pillar} />}
              </div>
              {typeof g.progress === 'number' && (
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuenow={g.progress} aria-valuemin={0} aria-valuemax={100}>
                  <div className="h-full" style={{ width: `${g.progress}%`, background: g.pillar ? pillarVar(g.pillar) : 'var(--v-brand)' }} />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
