import { useMemo, useState } from 'react'
import { Flag, Minus, Plus } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { useUpdate } from '@/data/hooks'
import { Button, EmptyState, StatusBadge } from '@/design-system/components'
import type { CalendarData } from '@/domain/calendar'
import { useCalendarData } from '@/domain/calendar-hooks'
import type { Goal, Project } from '@/domain/entities'
import { describeMeasure, goalPace, goalProgress, isActive, measureOf, projectProgress, sourceLabel, type GoalProgress } from '@/domain/goals'
import { PILLAR_KEYS, PILLARS, pillarVar, type PillarKey } from '@/domain/pillars'
import { effectiveStatus } from '@/domain/statuses'
import { dayMonth, todayISO } from '@/lib/format'
import { PageHeader } from '../common/PageHeader'
import { StatStrip } from '../common/StatStrip'
import { ForeignView } from '../catalog/ForeignView'
import { allViewOptions, type AnyView } from '../catalog/options'
import { usePageViews, ViewsMenu, ViewTabs } from '../common/PageViews'
import { GoalDialog } from './GoalDialog'
import { ProjectDialog } from './ProjectDialog'
import { useGoals } from './useGoals'

const IDS = ['pillars', 'cards', 'timeline', 'table'] as const
type GView = (typeof IDS)[number] | AnyView
const OPTIONS = allViewOptions(IDS, { timeline: 'até o prazo de cada uma' })
const isOwn = (v: GView) => (IDS as readonly string[]).includes(v)
const DEFAULTS: GView[] = ['pillars', 'cards', 'timeline', 'table']
const NONE: never[] = []
type Show = 'pendentes' | 'progresso' | 'concluidas' | 'todas'
const SHOWS: { value: Show; label: string }[] = [
  { value: 'pendentes', label: 'Pendentes' },
  { value: 'progresso', label: 'Em progresso' },
  { value: 'concluidas', label: 'Concluídas' },
  { value: 'todas', label: 'Todas' },
]

type Entry = { kind: 'meta'; goal: Goal; p: GoalProgress } | { kind: 'projeto'; project: Project; p: ReturnType<typeof projectProgress> }
const pillarOf = (e: Entry) => (e.kind === 'meta' ? e.goal.pillar : e.project.pillar) ?? null
const titleOf = (e: Entry) => (e.kind === 'meta' ? e.goal.title : e.project.title)
const dueOf = (e: Entry) => (e.kind === 'meta' ? e.goal.targetDate : e.project.dueDate) ?? null
const statusOf = (e: Entry) => (e.kind === 'meta' ? e.goal.status : e.project.status)
const pctOf = (e: Entry) => e.p.pct
const colorOf = (p: PillarKey | null) => (p ? pillarVar(p) : 'var(--v-no-pillar)')

/** Metas e projetos: a meta mede sozinha pelo que você já faz nas outras páginas; o projeto tem etapas que são pendências. */
export function GoalsPage() {
  const page = pageByKey('metas')!
  const today = todayISO()
  const { goals, projects, src, isLoading } = useGoals()
  const views = usePageViews('metas', 'goals', OPTIONS, DEFAULTS)
  const [picked, setPicked] = useState<GView | null>(null)
  const view: GView = picked && views.enabled.includes(picked) ? picked : (views.enabled[0] ?? 'pillars')
  // nas outras visualizações, os dados com data desta página são as etapas dos projetos (pendências de verdade)
  const { data: cal } = useCalendarData()
  const viewData = useMemo<CalendarData>(() => {
    const ids = new Set(projects.map((p) => p.id))
    const tasks = cal.tasks.filter((t) => !!t.projectId && ids.has(t.projectId))
    const tids = new Set(tasks.map((t) => t.id))
    return { events: NONE, eventLogs: NONE, tasks, taskLogs: cal.taskLogs.filter((l) => tids.has(l.taskId)), routine: NONE, routineLogs: NONE, habits: NONE, habitLogs: NONE }
  }, [projects, cal.tasks, cal.taskLogs])
  const [show, setShow] = useState<Show>('progresso')
  const [goal, setGoal] = useState<Goal | null>(null)
  const [newGoal, setNewGoal] = useState(false)
  const [project, setProject] = useState<Project | null>(null)
  // undefined = fechado; null = novo projeto sem meta; id = novo projeto para essa meta
  const [newProject, setNewProject] = useState<string | null | undefined>(undefined)

  // Pendentes = ainda não começou; Em progresso = em andamento
  const keep = (status: Goal['status']) => (show === 'todas' ? true : show === 'concluidas' ? status === 'concluido' : show === 'pendentes' ? status === 'pendente' : status === 'em_andamento')
  const entries: Entry[] = [
    ...goals.filter((g) => keep(g.status)).map((g) => ({ kind: 'meta' as const, goal: g, p: goalProgress(g, src, today) })),
    ...projects.filter((p) => keep(p.status)).map((p) => ({ kind: 'projeto' as const, project: p, p: projectProgress(p, src.tasks, today) })),
  ]
  const activeGoals = goals.filter(isActive)
  const activeProjects = projects.filter(isActive)
  const avg = activeGoals.length + activeProjects.length ? Math.round([...activeGoals.map((g) => goalProgress(g, src, today).pct), ...activeProjects.map((p) => projectProgress(p, src.tasks, today).pct)].reduce((a, b) => a + b, 0) / (activeGoals.length + activeProjects.length)) : 0
  const lateSteps = activeProjects.reduce((n, p) => n + projectProgress(p, src.tasks, today).late, 0)
  const open = (e: Entry) => (e.kind === 'meta' ? setGoal(e.goal) : setProject(e.project))

  return (
    <>
      <PageHeader page={page} />
      <div className="mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36">
        <div className="page-toolbar">
          <ViewTabs label="Visualização das metas" options={OPTIONS} enabled={views.enabled} value={view} onChange={setPicked} />
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <ViewsMenu pageLabel="Metas e projetos" options={OPTIONS} enabled={views.enabled} onToggle={views.toggle} />
            <Button size="sm" onClick={() => setNewGoal(true)}>
              <Plus /> Nova meta
            </Button>
            <Button size="sm" variant="secondary" onClick={() => setNewProject(null)}>
              <Plus /> Novo projeto
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Quais mostrar">
          {SHOWS.map((s) => (
            <button key={s.value} type="button" className="chip" aria-pressed={show === s.value} onClick={() => setShow(s.value)}>
              {s.label}
            </button>
          ))}
        </div>

        <StatStrip
          label="Resumo das metas"
          items={[
            { label: activeGoals.length === 1 ? 'Meta ativa' : 'Metas ativas', value: activeGoals.length },
            { label: activeProjects.length === 1 ? 'Projeto em andamento' : 'Projetos em andamento', value: activeProjects.length },
            { label: 'Progresso médio', value: `${avg}%`, pct: avg },
            { label: lateSteps === 1 ? 'Etapa atrasada' : 'Etapas atrasadas', value: lateSteps, tone: 'late', pct: lateSteps ? 100 : 0 },
          ]}
        />

        {isLoading ? (
          <p className="m-0 text-sm text-muted">Carregando…</p>
        ) : !isOwn(view) ? (
          <>
            <p className="foreign-note" role="note">
              <span>Aqui aparecem as etapas dos projetos (elas são pendências de verdade). As metas têm as visualizações próprias.</span>
            </p>
            <ForeignView key={view} id={view} data={viewData} today={today} options={views.optionsOf(view)} setOptions={(p) => views.setOptions(view, p)} />
          </>
        ) : entries.length === 0 ? (
          <div className="card">
            <EmptyState title={goals.length || projects.length ? 'Nada aqui com este filtro' : 'Nenhuma meta ainda'}>
              <p className="m-0">Uma meta pode contar sozinha pelo que você já faz (dias de um hábito, vezes de uma atividade da rotina, pendências concluídas) ou por um valor que você atualiza.</p>
              <Button className="mt-3" onClick={() => setNewGoal(true)}>
                Criar meta
              </Button>
            </EmptyState>
          </div>
        ) : (
          <>
            {view === 'pillars' && <ByPillar entries={entries} src={src} today={today} onOpen={open} />}
            {view === 'cards' && <Cards entries={entries} src={src} today={today} onOpen={open} />}
            {view === 'timeline' && <Timeline entries={entries} today={today} onOpen={open} />}
            {view === 'table' && <Table entries={entries} today={today} onOpen={open} />}
          </>
        )}
      </div>

      <GoalDialog
        goal={goal}
        creating={newGoal}
        src={src}
        projects={projects}
        onOpenChange={(o) => {
          if (!o) {
            setGoal(null)
            setNewGoal(false)
          }
        }}
        onOpenProject={(p) => (setGoal(null), setProject(p))}
        onNewProject={(id) => (setGoal(null), setNewProject(id))}
      />
      <ProjectDialog
        project={project}
        draftGoalId={newProject}
        goals={goals}
        tasks={src.tasks}
        onOpenChange={(o) => {
          if (!o) {
            setProject(null)
            setNewProject(undefined)
          }
        }}
      />
    </>
  )
}

type ListProps = { entries: Entry[]; src: ReturnType<typeof useGoals>['src']; today: string; onOpen: (e: Entry) => void }

function ByPillar({ entries, src, today, onOpen }: ListProps) {
  const groups: { key: PillarKey | 'sem'; label: string; items: Entry[] }[] = [
    ...PILLAR_KEYS.map((k) => ({ key: k, label: PILLARS[k].name, items: entries.filter((e) => pillarOf(e) === k) })),
    { key: 'sem' as const, label: 'Sem pilar', items: entries.filter((e) => !pillarOf(e)) },
  ].filter((g) => g.items.length)
  return (
    <div className="flex flex-col gap-5">
      {groups.map((g) => (
        <section key={g.key} aria-label={g.label} className="flex flex-col gap-2">
          <h2 className="group-label m-0" style={{ color: g.key === 'sem' ? undefined : pillarVar(g.key) }}>
            {g.label}
          </h2>
          <div className="goal-grid">
            {g.items.map((e) => (
              <EntryCard key={e.kind === 'meta' ? e.goal.id : e.project.id} e={e} src={src} today={today} onOpen={() => onOpen(e)} />
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}

function Cards({ entries, src, today, onOpen }: ListProps) {
  const sorted = [...entries].sort((a, b) => (dueOf(a) ?? '9').localeCompare(dueOf(b) ?? '9'))
  return (
    <div className="goal-grid">
      {sorted.map((e) => (
        <EntryCard key={e.kind === 'meta' ? e.goal.id : e.project.id} e={e} src={src} today={today} onOpen={() => onOpen(e)} />
      ))}
    </div>
  )
}

function EntryCard({ e, src, today, onOpen }: { e: Entry; src: ListProps['src']; today: string; onOpen: () => void }) {
  const pillar = pillarOf(e)
  const color = colorOf(pillar)
  const update = useUpdate('goals')
  return (
    <article className="card goal-card" style={{ '--p': color } as React.CSSProperties} aria-label={`${e.kind === 'meta' ? 'Meta' : 'Projeto'}: ${titleOf(e)}`}>
      <span className="goal-card-eyebrow">
        {e.kind === 'meta' ? 'Meta' : 'Projeto'}
        {pillar ? ` · ${PILLARS[pillar].name}` : ''}
      </span>
      <button type="button" className="goal-card-title" onClick={onOpen}>
        {titleOf(e)}
      </button>
      <div className="goal-track">
        <div className="goal-bar" role="progressbar" aria-label={`Progresso de ${titleOf(e)}`} aria-valuenow={pctOf(e)} aria-valuemin={0} aria-valuemax={100}>
          <i style={{ width: `${pctOf(e)}%` }} />
        </div>
        {e.kind === 'meta' && <GoalFlags goal={e.goal} current={e.p.current} target={e.p.target} />}
      </div>
      {e.kind === 'meta' && <NextCheckpoint goal={e.goal} current={e.p.current} unit={e.goal.unit} />}
      {e.kind === 'meta' ? (
        <>
          <span className="text-xs text-muted">
            <b className="text-ink">{e.p.label}</b> · {describeMeasure(e.goal, src)}
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="tag">{sourceLabel(e.goal)}</span>
            {goalPace(e.goal, e.p, today) && <span className="text-xs text-muted">{goalPace(e.goal, e.p, today)}</span>}
            {measureOf(e.goal).kind === 'manual' && e.goal.target ? (
              <span className="ml-auto inline-flex gap-1">
                <button type="button" className="icon-btn icon-btn-sm" aria-label={`Diminuir 1 em ${e.goal.title}`} onClick={() => update.mutate({ id: e.goal.id, patch: { current: Math.max(0, (e.goal.current ?? 0) - 1) } })}>
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <button type="button" className="icon-btn icon-btn-sm" aria-label={`Somar 1 em ${e.goal.title}`} onClick={() => update.mutate({ id: e.goal.id, patch: { current: (e.goal.current ?? 0) + 1 } })}>
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </span>
            ) : null}
          </div>
        </>
      ) : (
        <>
          <span className="text-xs text-muted">
            <b className="text-ink">
              {e.p.done} de {e.p.total} {e.p.total === 1 ? 'etapa' : 'etapas'}
            </b>{' '}
            · cada etapa é uma pendência
          </span>
          {e.p.next && (
            <span className="text-xs">
              <span className="text-muted">Próxima: </span>
              {e.p.next.title}
              {e.p.next.dueDate && <span className="text-muted"> · {dayMonth(e.p.next.dueDate)}</span>}
            </span>
          )}
          {e.p.late > 0 && <span className="text-xs font-semibold text-[color:var(--v-status-atrasado)]">{e.p.late === 1 ? '1 etapa atrasada' : `${e.p.late} etapas atrasadas`}</span>}
        </>
      )}
    </article>
  )
}

function Timeline({ entries, today, onOpen }: Omit<ListProps, 'src'>) {
  const dated = [...entries].filter((e) => dueOf(e)).sort((a, b) => dueOf(a)!.localeCompare(dueOf(b)!))
  const undated = entries.filter((e) => !dueOf(e))
  const row = (e: Entry) => (
    <li key={e.kind === 'meta' ? e.goal.id : e.project.id} className="goal-tl-item" style={{ '--p': colorOf(pillarOf(e)) } as React.CSSProperties}>
      <span className="goal-tl-date">{dueOf(e) ? dayMonth(dueOf(e)!) + (dueOf(e)!.slice(0, 4) !== today.slice(0, 4) ? `/${dueOf(e)!.slice(2, 4)}` : '') : '—'}</span>
      <span className="goal-tl-dot" aria-hidden />
      <span className="flex min-w-0 flex-1 flex-col">
        <button type="button" className="pend-title" onClick={() => onOpen(e)}>
          {titleOf(e)}
        </button>
        <span className="text-xs text-muted">
          {e.kind === 'meta' ? 'Meta' : 'Projeto'} · {pctOf(e)}%
        </span>
      </span>
      <StatusBadge status={effectiveStatus({ status: statusOf(e), dueDate: dueOf(e) }, today)} />
    </li>
  )
  return (
    <section className="card" aria-label="Linha do tempo">
      <ol className="goal-tl m-0 list-none p-0">{dated.map(row)}</ol>
      {undated.length > 0 && (
        <>
          <h3 className="group-label mb-1 mt-4">Sem prazo</h3>
          <ol className="goal-tl m-0 list-none p-0">{undated.map(row)}</ol>
        </>
      )}
    </section>
  )
}

function Table({ entries, today, onOpen }: Omit<ListProps, 'src'>) {
  return (
    <section className="card min-w-0">
      <div className="overflow-x-auto">
        <table className="pend-table">
          <thead>
            <tr>
              <th scope="col">Nome</th>
              <th scope="col">Tipo</th>
              <th scope="col">Pilar</th>
              <th scope="col">Progresso</th>
              <th scope="col">Como mede</th>
              <th scope="col">Prazo</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((e) => (
              <tr key={e.kind === 'meta' ? e.goal.id : e.project.id} style={{ '--p': colorOf(pillarOf(e)) } as React.CSSProperties}>
                <td>
                  <button type="button" className="pend-title text-left" onClick={() => onOpen(e)}>
                    {titleOf(e)}
                  </button>
                </td>
                <td>{e.kind === 'meta' ? 'Meta' : 'Projeto'}</td>
                <td>{pillarOf(e) ? PILLARS[pillarOf(e)!].name : '—'}</td>
                <td>{e.kind === 'meta' ? e.p.label : `${e.p.done} de ${e.p.total} etapas`}</td>
                <td>{e.kind === 'meta' ? sourceLabel(e.goal) : 'etapas'}</td>
                <td>{dueOf(e) ? dayMonth(dueOf(e)!) : '—'}</td>
                <td>
                  <StatusBadge status={effectiveStatus({ status: statusOf(e), dueDate: dueOf(e) }, today)} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="m-0 mt-2 text-xs text-muted">{entries.filter((e) => e.kind === 'meta').length} metas · {entries.filter((e) => e.kind === 'projeto').length} projetos · total de etapas: {entries.reduce((n, e) => n + (e.kind === 'projeto' ? e.p.total : 0), 0)}</p>
    </section>
  )
}

/** Os pontos de checagem como bandeirinhas na barra: cheia quando já chegou, vazada quando ainda falta. */
function GoalFlags({ goal, current, target }: { goal: Goal; current: number | null; target: number | null }) {
  const ms = (goal.milestones ?? []).filter((m) => target && m.value > 0 && m.value < target)
  if (!ms.length || !target) return null
  return (
    <ul className="goal-flags" aria-label={`Pontos de checagem de ${goal.title}`}>
      {ms.map((m) => {
        const done = (current ?? 0) >= m.value
        return (
          <li key={m.id} className={done ? 'is-done' : undefined} style={{ left: `${(m.value / target) * 100}%` }} title={`${m.label || 'Ponto de checagem'}: ${m.value}`} aria-label={`${m.label || 'Ponto de checagem'} em ${m.value}${done ? ', alcançado' : ''}`}>
            <Flag aria-hidden />
          </li>
        )
      })}
    </ul>
  )
}

function NextCheckpoint({ goal, current, unit }: { goal: Goal; current: number | null; unit?: string | null }) {
  const next = [...(goal.milestones ?? [])].sort((a, b) => a.value - b.value).find((m) => (current ?? 0) < m.value)
  if (!next) return null
  return (
    <span className="goal-next">
      <Flag aria-hidden /> Próximo ponto: <b>{next.value}{unit ? ` ${unit}` : ''}</b>
      {next.label ? ` · ${next.label}` : ''}
    </span>
  )
}
