import { useMemo, useState } from 'react'
import { Minus, Plus } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { useUpdate } from '@/data/hooks'
import { Button, EmptyState, StatusBadge, PillGroup } from '@/design-system/components'
import type { CalendarData } from '@/domain/calendar'
import { useCalendarData } from '@/domain/calendar-hooks'
import type { Goal, Project } from '@/domain/entities'
import { describeMeasure, goalPace, goalProgress, isActive, measureOf, projectProgress, sourceLabel, type GoalProgress } from '@/domain/goals'
import { PILLAR_KEYS, PILLARS, pillarVar, type PillarKey } from '@/domain/pillars'
import { STATUSES, effectiveStatus } from '@/domain/statuses'
import { dayMonth, todayISO } from '@/lib/format'
import { PageHeader } from '../common/PageHeader'
import { StatStrip } from '../common/StatStrip'
import { ForeignView } from '../catalog/ForeignView'
import { allViewOptions, type AnyView } from '../catalog/options'
import { usePageViews, ViewsMenu, ViewTabs } from '../common/PageViews'
import { GoalDialog } from './GoalDialog'
import { ProjectDialog } from './ProjectDialog'
import { useGoals } from './useGoals'
import { GoalFlags, NextCheckpoint } from './GoalFlags'
import { usePeek } from '../item/peek'
import { PeekPencil } from '../calendar/ItemPencil'
import { SearchBox } from '../common/SearchBox'
import { matchesItem } from '@/lib/search'
import { NotionTable, textCol, type NCol } from '../common/NotionTable'
import { MyOrderScope, OwnGrid, useMyOrder } from '../common/MyOrder'
import { pillarPick } from '../common/pillarPick'

const IDS = ['cards', 'pillars', 'timeline', 'table'] as const
type GView = (typeof IDS)[number] | AnyView
const OPTIONS = allViewOptions(IDS, { timeline: 'até o prazo de cada uma' })
const isOwn = (v: GView) => (IDS as readonly string[]).includes(v)
const DEFAULTS: GView[] = ['cards', 'pillars', 'timeline', 'table']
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
const idOf = (e: Entry) => (e.kind === 'meta' ? e.goal.id : e.project.id)
const colorOf = (p: PillarKey | null) => (p ? pillarVar(p) : 'var(--v-no-pillar)')

/** Metas e projetos: a meta mede sozinha pelo que você já faz nas outras páginas; o projeto tem etapas que são pendências. */
export function GoalsPage() {
  // “Minha ordem”: o ⋮⋮ nos cartões e na tabela (a linha do tempo segue o prazo)
  const order = useMyOrder('metas')
  const page = pageByKey('metas')!
  const today = todayISO()
  const { goals, projects, src, isLoading } = useGoals()
  const views = usePageViews('metas', 'goals', OPTIONS, DEFAULTS)
  const [picked, setPicked] = useState<GView | null>(null)
  const view: GView = picked && views.enabled.includes(picked) ? picked : (views.enabled[0] ?? 'cards')
  // nas outras visualizações, os dados com data desta página são as etapas dos projetos (pendências de verdade)
  const { data: cal } = useCalendarData()
  const viewData = useMemo<CalendarData>(() => {
    const ids = new Set(projects.map((p) => p.id))
    const tasks = cal.tasks.filter((t) => !!t.projectId && ids.has(t.projectId))
    const tids = new Set(tasks.map((t) => t.id))
    return { events: NONE, eventLogs: NONE, tasks, taskLogs: cal.taskLogs.filter((l) => tids.has(l.taskId)), routine: NONE, routineLogs: NONE, habits: NONE, habitLogs: NONE }
  }, [projects, cal.tasks, cal.taskLogs])
  const [show, setShow] = useState<Show>('progresso')
  const [find, setFind] = useState('')
  const [goal, setGoal] = useState<Goal | null>(null)
  const [newGoal, setNewGoal] = useState(false)
  const [project, setProject] = useState<Project | null>(null)
  // undefined = fechado; null = novo projeto sem meta; id = novo projeto para essa meta
  const [newProject, setNewProject] = useState<string | null | undefined>(undefined)

  // Pendentes = ainda não começou; Em progresso = em andamento
  const keep = (status: Goal['status']) => (show === 'todas' ? true : show === 'concluidas' ? status === 'concluido' : show === 'pendentes' ? status === 'pendente' : status === 'em_andamento')
  const entries: Entry[] = order.apply([
    ...goals.filter((g) => keep(g.status) && matchesItem(g, find)).map((g) => ({ kind: 'meta' as const, goal: g, p: goalProgress(g, src, today) })),
    ...projects.filter((p) => keep(p.status) && matchesItem(p, find)).map((p) => ({ kind: 'projeto' as const, project: p, p: projectProgress(p, src.tasks, today) })),
  ], idOf)
  const activeGoals = goals.filter(isActive)
  const activeProjects = projects.filter(isActive)
  const avg = activeGoals.length + activeProjects.length ? Math.round([...activeGoals.map((g) => goalProgress(g, src, today).pct), ...activeProjects.map((p) => projectProgress(p, src.tasks, today).pct)].reduce((a, b) => a + b, 0) / (activeGoals.length + activeProjects.length)) : 0
  const lateSteps = activeProjects.reduce((n, p) => n + projectProgress(p, src.tasks, today).late, 0)
  const peek = usePeek((s) => s.open)
  const open = (e: Entry) => peek({ tipo: e.kind === 'meta' ? 'meta' : 'projeto', id: e.kind === 'meta' ? e.goal.id : e.project.id })

  // em destaque: a meta aberta de prazo mais próximo
  const focus = entries.filter((e): e is GoalEntry => e.kind === 'meta' && !!dueOf(e) && !STATUSES[statusOf(e)].closed).sort((a, b) => dueOf(a)!.localeCompare(dueOf(b)!))[0]
  const rest = entries.filter((e) => e !== focus)

  return (
    <MyOrderScope order={order}>
      <PageHeader page={page} />
      <div className="mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36">
        <div className="page-toolbar">
          <ViewTabs label="Visualização das metas" options={OPTIONS} enabled={views.enabled} value={view} onChange={setPicked} />
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <ViewsMenu pageLabel="Metas e projetos" options={OPTIONS} enabled={views.enabled} onToggle={views.toggle} onMove={views.move} />
            <Button size="sm" onClick={() => setNewGoal(true)}>
              <Plus /> Nova meta
            </Button>
            <Button size="sm" variant="secondary" onClick={() => setNewProject(null)}>
              <Plus /> Novo projeto
            </Button>
          </div>
        </div>

        <div className="filter-bar">
          <PillGroup active={show} className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Quais mostrar">
            {SHOWS.map((s) => (
              <button key={s.value} type="button" className="chip" aria-pressed={show === s.value} onClick={() => setShow(s.value)}>
                {s.label}
              </button>
            ))}
          </PillGroup>
          <SearchBox label="Buscar em Metas e projetos" value={find} onChange={setFind} />
        </div>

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
            {(view === 'cards' || view === 'pillars') && focus && <GoalHero e={focus} src={src} today={today} onOpen={() => open(focus)} />}
            {view === 'cards' && <Cards entries={rest} mine={order.on} src={src} today={today} onOpen={open} />}
            {view === 'pillars' && <ByPillar entries={rest} src={src} today={today} onOpen={open} />}
            {view === 'timeline' && <Timeline entries={entries} today={today} onOpen={open} />}
            {view === 'table' && <Table entries={entries} today={today} onOpen={open} />}
          </>
        )}
        <StatStrip
          label="Resumo das metas"
          items={[
            { label: activeGoals.length === 1 ? 'Meta ativa' : 'Metas ativas', value: activeGoals.length },
            { label: activeProjects.length === 1 ? 'Projeto em andamento' : 'Projetos em andamento', value: activeProjects.length },
            { label: 'Progresso médio', value: `${avg}%`, pct: avg },
            { label: lateSteps === 1 ? 'Etapa atrasada' : 'Etapas atrasadas', value: lateSteps, tone: 'late', pct: lateSteps ? 100 : 0 },
          ]}
        />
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
    </MyOrderScope>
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
          <EntryGrid entries={g.items} label={g.label} src={src} today={today} onOpen={onOpen} />
        </section>
      ))}
    </div>
  )
}

function Cards({ entries, mine, ...rest }: ListProps & { mine: boolean }) {
  // pelo prazo, até ela arrumar do jeito dela pelo ⋮⋮
  const sorted = mine ? entries : [...entries].sort((a, b) => (dueOf(a) ?? '9').localeCompare(dueOf(b) ?? '9'))
  const goals = sorted.filter((e) => e.kind === 'meta')
  const projects = sorted.filter((e) => e.kind === 'projeto')
  return (
    <>
      {goals.length > 0 && (
        <section className="flex flex-col gap-3" aria-label="Metas">
          <h2 className="mgp-h">Metas</h2>
          <EntryGrid entries={goals} label="Metas" {...rest} />
        </section>
      )}
      {projects.length > 0 && (
        <section className="flex flex-col gap-3" aria-label="Projetos">
          <h2 className="mgp-h">Projetos</h2>
          <EntryGrid entries={projects} label="Projetos" {...rest} />
        </section>
      )}
    </>
  )
}

/** As metas em duas colunas, com o anel; os projetos na largura toda, com as etapas. */
function EntryGrid({ entries, label, src, today, onOpen }: ListProps & { label: string }) {
  return (
    <OwnGrid className="mgp" label={label} items={entries.map((e) => ({ id: idOf(e), e }))} name={(x) => titleOf(x.e)}>
      {(x) => (x.e.kind === 'meta' ? <GoalCard e={x.e} src={src} today={today} onOpen={() => onOpen(x.e)} /> : <ProjectCard e={x.e} today={today} onOpen={() => onOpen(x.e)} />)}
    </OwnGrid>
  )
}

/** O quanto já foi feito, em anel. */
function Ring({ e }: { e: Entry }) {
  const pct = Math.min(100, Math.max(0, pctOf(e)))
  return (
    <span className="mgp-ring" role="progressbar" aria-label={`Progresso de ${titleOf(e)}`} aria-valuenow={pctOf(e)} aria-valuemin={0} aria-valuemax={100} style={{ '--n': pct } as React.CSSProperties}>
      <b>{pctOf(e)}%</b>
    </span>
  )
}

type GoalEntry = Extract<Entry, { kind: 'meta' }>
type ProjectEntry = Extract<Entry, { kind: 'projeto' }>

/** − e + da meta de valor atualizado por ela. */
function GoalSteps({ goal }: { goal: Goal }) {
  const update = useUpdate('goals')
  if (measureOf(goal).kind !== 'manual' || !goal.target) return null
  return (
    <span className="mgp-pm">
      <button type="button" aria-label={`Diminuir 1 em ${goal.title}`} onClick={() => update.mutate({ id: goal.id, patch: { current: Math.max(0, (goal.current ?? 0) - 1) } })}>
        <Minus aria-hidden />
      </button>
      <button type="button" aria-label={`Somar 1 em ${goal.title}`} onClick={() => update.mutate({ id: goal.id, patch: { current: (goal.current ?? 0) + 1 } })}>
        <Plus aria-hidden />
      </button>
    </span>
  )
}

/** Os pontos de checagem da meta (só quando ela tem): a barra com as bolinhas e as etiquetas. */
function GoalPoints({ e }: { e: GoalEntry }) {
  const peek = usePeek((x) => x.open)
  if (!e.goal.milestones?.length) return null
  return (
    <div className="mgp-pts">
      <div className="goal-track">
        <div className="goal-bar" aria-hidden>
          <i style={{ width: `${Math.min(100, pctOf(e))}%` }} />
        </div>
        <GoalFlags goal={e.goal} current={e.p.current} target={e.p.target} />
      </div>
      <NextCheckpoint goal={e.goal} current={e.p.current} target={e.p.target} unit={e.goal.unit} onAdd={() => peek({ tipo: 'meta', id: e.goal.id, edit: true })} />
    </div>
  )
}

const kickerOf = (e: Entry) => [pillarOf(e) ? PILLARS[pillarOf(e)!].name : 'Sem pilar', e.kind === 'meta' && measureOf(e.goal).kind !== 'manual' ? sourceLabel(e.goal) : null].filter(Boolean).join(' · ')

function GoalCard({ e, src, today, onOpen }: { e: GoalEntry; src: ListProps['src']; today: string; onOpen: () => void }) {
  return (
    <article className="mgp-goal" aria-label={`Meta: ${titleOf(e)}`} style={{ '--p': colorOf(pillarOf(e)) } as React.CSSProperties}>
      <Ring e={e} />
      <div className="mgp-t">
        <span className="mgp-k">{kickerOf(e)}</span>
        <span className="mgp-title">
          <button type="button" aria-label={`Abrir ${titleOf(e)}`} onClick={onOpen}>
            {titleOf(e)}
          </button>
          <PeekPencil tipo="meta" id={e.goal.id} title={titleOf(e)} />
        </span>
        <small>
          <b>{e.p.label}</b>
        </small>
        <small>{[goalPace(e.goal, e.p, today), describeMeasure(e.goal, src)].filter(Boolean).join(' · ')}</small>
      </div>
      <GoalSteps goal={e.goal} />
      <GoalPoints e={e} />
    </article>
  )
}

/** As etapas do projeto numa linha: cheia quando feita. */
function ProjectSteps({ e, today, onOpen }: { e: ProjectEntry; today: string; onOpen: () => void }) {
  const max = 8
  // as feitas primeiro, depois pelo prazo
  const rank = (t: (typeof e.p.steps)[number]) => (t.status === 'concluido' ? '0' : `1${t.dueDate ?? '9'}`)
  const sorted = [...e.p.steps].sort((a, b) => rank(a).localeCompare(rank(b)))
  const steps = sorted.length > max ? sorted.slice(0, max - 1) : sorted
  if (!steps.length) return <small>Sem etapas ainda. Abra o projeto para pôr a primeira.</small>
  return (
    <ol className="mgp-steps" aria-label={`Etapas de ${titleOf(e)}`}>
      {steps.map((t) => {
        const st = effectiveStatus(t, today)
        const done = st === 'concluido'
        return (
          <li key={t.id} className={done ? 'is-done' : st === 'atrasado' ? 'is-late' : undefined}>
            <span>{t.title}</span>
            <small>{done ? 'feita' : t.dueDate ? `${st === 'atrasado' ? 'atrasada, era' : 'até'} ${dayMonth(t.dueDate)}` : 'sem prazo'}</small>
          </li>
        )
      })}
      {steps.length < e.p.steps.length && (
        <li>
          <button type="button" onClick={onOpen}>
            Ver mais {e.p.steps.length - steps.length}
          </button>
        </li>
      )}
    </ol>
  )
}

function ProjectCard({ e, today, onOpen }: { e: ProjectEntry; today: string; onOpen: () => void }) {
  return (
    <article className="mgp-proj" aria-label={`Projeto: ${titleOf(e)}`} style={{ '--p': colorOf(pillarOf(e)) } as React.CSSProperties}>
      <div className="mgp-ph">
        <span className="mgp-title">
          <button type="button" aria-label={`Abrir ${titleOf(e)}`} onClick={onOpen}>
            {titleOf(e)}
          </button>
          <PeekPencil tipo="projeto" id={e.project.id} title={titleOf(e)} />
        </span>
        <span className="mgp-k">{kickerOf(e)}</span>
        <small>{stepsLabel(e)}</small>
      </div>
      <ProjectSteps e={e} today={today} onOpen={onOpen} />
    </article>
  )
}
const stepsLabel = (e: ProjectEntry) => `${e.p.done} de ${e.p.total} ${e.p.total === 1 ? 'etapa' : 'etapas'}`

/** Em destaque (23/12, opção A): a meta de prazo mais próximo. */
function GoalHero({ e, src, today, onOpen }: { e: GoalEntry; src: ListProps['src']; today: string; onOpen: () => void }) {
  const due = dueOf(e)!
  return (
    <article className="mgp-hero" aria-label={`Meta: ${titleOf(e)}`} style={{ '--p': colorOf(pillarOf(e)) } as React.CSSProperties}>
      <Ring e={e} />
      <div className="mgp-t">
        <small>
          {due < today ? 'O prazo passou' : 'Prazo mais próximo'} · {dayMonth(due)} · {kickerOf(e)}
        </small>
        <span className="mgp-title">
          <button type="button" aria-label={`Abrir ${titleOf(e)}`} onClick={onOpen}>
            {titleOf(e)}
          </button>
          <PeekPencil tipo="meta" id={e.goal.id} title={titleOf(e)} />
        </span>
        <span>
          <b>{e.p.label}</b>
        </span>
        <small>{[goalPace(e.goal, e.p, today), describeMeasure(e.goal, src)].filter(Boolean).join(' · ')}</small>
        <GoalSteps goal={e.goal} />
      </div>
      <GoalPoints e={e} />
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
        <span className="flex items-center gap-1.5">
          <button type="button" className="pend-title" onClick={() => onOpen(e)}>
            {titleOf(e)}
          </button>
          <PeekPencil tipo={e.kind} id={e.kind === 'meta' ? e.goal.id : e.project.id} title={titleOf(e)} />
        </span>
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
  const updateGoal = useUpdate('goals')
  const updateProject = useUpdate('projects')
  type E = (typeof entries)[number]
  const st = (e: E) => effectiveStatus({ status: statusOf(e), dueDate: dueOf(e) }, today)
  const columns: NCol<E>[] = [
    textCol('name', 'Nome', titleOf, {
      fixed: true,
      group: undefined,
      filter: undefined,
      cell: (e) => (
        <span className="flex items-center gap-1.5">
          <button type="button" className="pend-title text-left" onClick={() => onOpen(e)}>
            {titleOf(e)}
          </button>
          <PeekPencil tipo={e.kind} id={idOf(e)} title={titleOf(e)} />
        </span>
      ),
    }),
    textCol('kind', 'Tipo', (e) => (e.kind === 'meta' ? 'Meta' : 'Projeto')),
    textCol('pillar', 'Pilar', (e) => (pillarOf(e) ? PILLARS[pillarOf(e)!].name : ''), { pick: pillarPick<E>(pillarOf, (e, pillar) => (e.kind === 'meta' ? updateGoal.mutate({ id: e.goal.id, patch: { pillar } }) : updateProject.mutate({ id: e.project.id, patch: { pillar } }))) }),
    textCol('progress', 'Progresso', (e) => (e.kind === 'meta' ? e.p.label : `${e.p.done} de ${e.p.total} etapas`), { group: undefined, filter: undefined }),
    textCol('measure', 'Como mede', (e) => (e.kind === 'meta' ? sourceLabel(e.goal) : 'etapas')),
    textCol('due', 'Prazo', (e) => dueOf(e) ?? '', { group: undefined, filter: undefined, cell: (e) => (dueOf(e) ? dayMonth(dueOf(e)!) : '—') }),
    textCol('status', 'Status', (e) => STATUSES[st(e)].label, { cell: (e) => <StatusBadge status={st(e)} /> }),
  ]
  return (
    <NotionTable
      props="metas"
      label="Metas e projetos"
      rows={entries}
      columns={columns}
      rowKey={idOf}
      rowStyle={(e) => ({ '--p': colorOf(pillarOf(e)) }) as React.CSSProperties}
      searchText={(e) => `${titleOf(e)} ${pillarOf(e) ? PILLARS[pillarOf(e)!].name : ''}`}
      countLabel={(n) => `${entries.filter((e) => e.kind === 'meta').length} metas · ${entries.filter((e) => e.kind === 'projeto').length} projetos · ${n} no total`}
    />
  )
}

