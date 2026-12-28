import { useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { Check, FolderKanban, Minus, Pencil, Plus, Target } from 'lucide-react'
import { Button, Checkbox } from '@/design-system/components'
import { useUpdate } from '@/data/hooks'
import type { Goal, Project } from '@/domain/entities'
import { describeMeasure, goalPace, goalProgress, measureOf, projectProgress, sourceLabel, stepsOf } from '@/domain/goals'
import { pillarVar, PILLARS } from '@/domain/pillars'
import { STATUSES } from '@/domain/statuses'
import { effectiveStatus } from '@/domain/statuses'
import { dateWithWeekday, relativeDay, todayISO } from '@/lib/format'
import { nowISO } from '@/lib/id'
import { GoalDialog } from '../goals/GoalDialog'
import { GoalFlags, NextCheckpoint } from '../goals/GoalFlags'
import { ProjectDialog } from '../goals/ProjectDialog'
import { useGoals } from '../goals/useGoals'
import { SectionedNote } from '../common/SectionedNote'
import { Empty, ItemBadge, ItemBody, ItemHero, ItemPage, ItemTabs, Panel, Props, Stats, useGoBack } from './ItemShell'

const colorOf = (p: Goal['pillar']) => (p ? pillarVar(p) : 'var(--v-brand)')
const fmtDate = (iso: string | null | undefined, today: string) => (iso ? [dateWithWeekday(iso), relativeDay(iso, today)].filter(Boolean).join(' · ') : null)

function NotFound({ kind, loading, onBack }: { kind: string; loading: boolean; onBack: () => void }) {
  return (
    <ItemPage color="var(--v-brand)" label="Não encontrado">
      <ItemHero back={{ label: 'Metas e projetos', onClick: onBack }} kind={kind} title={loading ? 'Carregando…' : 'Não encontrado'} subtitle={loading ? undefined : 'Pode ter sido excluído. Veja na Lixeira, em Configurações.'} />
    </ItemPage>
  )
}

type GoalTab = 'resumo' | 'projetos' | 'reflexoes'

/** Página completa da meta: barra com os pontos de checagem, ritmo, o que conta sozinho, projetos e reflexões. */
export function GoalPage({ id }: { id: string }) {
  const navigate = useNavigate()
  const { goals, projects, src, isLoading } = useGoals()
  const update = useUpdate('goals')
  const [tab, setTab] = useState<GoalTab>('resumo')
  const [editing, setEditing] = useState(false)
  const [project, setProject] = useState<Project | null>(null)
  const [newProject, setNewProject] = useState<string | null | undefined>(undefined)
  const goBack = useGoBack(() => navigate({ to: '/metas-e-projetos' }))
  const today = todayISO()
  const goal = goals.find((g) => g.id === id)
  if (!goal) return <NotFound kind="Meta" loading={isLoading} onBack={goBack} />
  const p = goalProgress(goal, src, today)
  const pace = goalPace(goal, p, today)
  const linked = projects.filter((x) => x.goalId === goal.id && !x.deletedAt)
  const manual = measureOf(goal).kind === 'manual' && !!goal.target
  const ms = [...(goal.milestones ?? [])].sort((a, b) => a.value - b.value)
  const nextStop = ms.find((m) => m.value > (p.current ?? 0))
  const tabs: { id: GoalTab; label: string }[] = [
    { id: 'resumo', label: 'Resumo' },
    { id: 'projetos', label: `Projetos${linked.length ? ` · ${linked.length}` : ''}` },
    { id: 'reflexoes', label: 'Reflexões' },
  ]
  return (
    <ItemPage color={colorOf(goal.pillar)} label={`Meta: ${goal.title}`}>
      <ItemHero
        back={{ label: 'Metas e projetos', onClick: goBack }}
        kind={['Meta', goal.pillar ? PILLARS[goal.pillar].name : null].filter(Boolean).join(' · ')}
        title={goal.title}
        media={
          <ItemBadge>
            <Target />
          </ItemBadge>
        }
        facts={[{ k: 'Progresso', v: p.label }, ...(goal.targetDate ? [{ k: 'Prazo', v: fmtDate(goal.targetDate, today) }] : []), { k: 'Status', v: STATUSES[goal.status].label }]}
        peekInfo={{
          extra: <PctBar pct={p.pct} label={p.label} name={goal.title} />,
          facts: [
            { k: 'Falta', v: p.target ? `${Math.max(0, p.target - (p.current ?? 0)).toLocaleString('pt-BR')}${goal.unit ? ` ${goal.unit}` : ''}` : null },
            { k: 'Prazo', v: fmtDate(goal.targetDate, today) },
            { k: 'Ritmo', v: pace },
            { k: 'Próxima parada', v: nextStop ? `${nextStop.value}${goal.unit ? ` ${goal.unit}` : ''}${nextStop.label ? ` · ${nextStop.label}` : ''}` : null },
            { k: 'Projetos', v: linked.length ? linked.map((x) => x.title).join(', ') : null },
            { k: 'Status', v: STATUSES[goal.status].label },
            { k: 'Como conta', v: describeMeasure(goal, src) },
            { k: 'Início', v: goal.startDate ? dateWithWeekday(goal.startDate) : null },
          ],
          text: goal.why ?? goal.notes,
        }}
        actions={
          <>
            {manual && (
              <>
                <Button size="sm" variant="secondary" aria-label={`Diminuir 1 em ${goal.title}`} onClick={() => update.mutate({ id: goal.id, patch: { current: Math.max(0, (goal.current ?? 0) - 1) } })}>
                  <Minus />
                </Button>
                <Button size="sm" variant="secondary" aria-label={`Somar 1 em ${goal.title}`} onClick={() => update.mutate({ id: goal.id, patch: { current: (goal.current ?? 0) + 1 } })}>
                  <Plus />
                </Button>
              </>
            )}
            <Button size="sm" onClick={() => setEditing(true)} data-edit>
              <Pencil /> Editar
            </Button>
          </>
        }
      />

      <ItemTabs tabs={tabs} value={tab} onChange={setTab} label={`Partes de ${goal.title}`} />

      <ItemBody
        main={
          <>
            {tab === 'resumo' && (
              <>
                <Panel title="Caminho">
                  <div className="item-goal-track" style={{ '--p': colorOf(goal.pillar) } as React.CSSProperties}>
                    <div className="goal-track">
                      <div className="goal-bar goal-bar-lg" role="progressbar" aria-label={`Progresso de ${goal.title}`} aria-valuenow={p.pct} aria-valuemin={0} aria-valuemax={100}>
                        <i style={{ width: `${p.pct}%` }} />
                      </div>
                      <GoalFlags goal={goal} current={p.current} target={p.target} />
                    </div>
                    <div className="item-goal-legend">
                      <b>{p.pct}%</b>
                      <span>{p.label}</span>
                      {pace && <span className="text-muted">· {pace}</span>}
                    </div>
                    <NextCheckpoint goal={goal} current={p.current} target={p.target} unit={goal.unit} onAdd={() => setEditing(true)} />
                  </div>
                </Panel>
                {goal.why && (
                  <Panel title="Por que é importante">
                    <p className="item-prose">{goal.why}</p>
                  </Panel>
                )}
                <Panel title="Pontos de checagem">
                  {ms.length ? (
                    <ul className="item-history">
                      {ms.map((m) => {
                        const done = (p.current ?? 0) >= m.value
                        return (
                          <li key={m.id}>
                            <b>
                              {m.value}
                              {goal.unit ? ` ${goal.unit}` : ''}
                            </b>
                            <span>
                              {m.label || 'Ponto de checagem'} {done && <span className="item-ok">✓ alcançado</span>}
                            </span>
                          </li>
                        )
                      })}
                    </ul>
                  ) : (
                    <Empty>Nenhum ponto de checagem. Em Editar, “+ Ponto de checagem” marca paradas no meio do caminho para comemorar.</Empty>
                  )}
                </Panel>
              </>
            )}
            {tab === 'projetos' && (
              <Panel title="Projetos ligados">
                {linked.length ? (
                  linked.map((x) => {
                    const pp = projectProgress(x, src.tasks, today)
                    return (
                      <button key={x.id} type="button" className="item-link-card" onClick={() => navigate({ to: '/ver/$tipo/$id', params: { tipo: 'projeto', id: x.id } } as never)}>
                        <span className="sq">
                          <FolderKanban />
                        </span>
                        <span>
                          <b>{x.title}</b>
                          <small>
                            {pp.done} de {pp.total} etapas
                          </small>
                        </span>
                      </button>
                    )
                  })
                ) : (
                  <Empty>Nenhum projeto ligado a esta meta.</Empty>
                )}
                <Button size="sm" variant="secondary" className="self-start" onClick={() => setNewProject(goal.id)}>
                  <Plus /> Novo projeto para esta meta
                </Button>
              </Panel>
            )}
            {tab === 'reflexoes' && <TextNote label="Reflexões" initial={goal.reflections ?? ''} onSave={(reflections) => update.mutate({ id: goal.id, patch: { reflections: reflections || null } })} />}
          </>
        }
        side={
          <Panel title="Detalhes">
            <Props
              rows={[
                { k: 'Como conta', v: describeMeasure(goal, src) },
                { k: 'Ligada a', v: sourceLabel(goal) },
                { k: 'Meta', v: p.target ? `${p.target.toLocaleString('pt-BR')}${goal.unit ? ` ${goal.unit}` : ''}` : null },
                { k: 'Início', v: goal.startDate ? dateWithWeekday(goal.startDate) : null },
                { k: 'Prazo', v: goal.targetDate ? dateWithWeekday(goal.targetDate) : 'sem prazo' },
                { k: 'Pilar', v: goal.pillar ? PILLARS[goal.pillar].name : 'Sem pilar' },
                { k: 'Status', v: STATUSES[goal.status].label },
              ]}
            />
          </Panel>
        }
      />

      <GoalDialog goal={editing ? goal : null} creating={false} src={src} projects={projects} onOpenChange={(o) => !o && setEditing(false)} onOpenProject={(x) => (setEditing(false), setProject(x))} onNewProject={(gid) => (setEditing(false), setNewProject(gid))} />
      <ProjectDialog project={project} draftGoalId={newProject} goals={goals} tasks={src.tasks} onOpenChange={(o) => !o && (setProject(null), setNewProject(undefined))} />
    </ItemPage>
  )
}

/** A barra do caminho no resumo (meta e projeto). */
function PctBar({ pct, label, name }: { pct: number; label: string; name: string }) {
  return (
    <div className="ph-pct">
      <span>
        <b>{pct}%</b> {label}
      </span>
      <div role="progressbar" aria-label={`Progresso de ${name}`} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
        <i style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}

type ProjectTab = 'etapas' | 'notas'

/** Página completa do projeto: as etapas (pendências de verdade), o progresso, a meta ligada e as notas. */
export function ProjectPage({ id }: { id: string }) {
  const navigate = useNavigate()
  const { goals, projects, src, isLoading } = useGoals()
  const update = useUpdate('projects')
  const updTask = useUpdate('tasks')
  const [tab, setTab] = useState<ProjectTab>('etapas')
  const [editing, setEditing] = useState(false)
  const goBack = useGoBack(() => navigate({ to: '/metas-e-projetos' }))
  const today = todayISO()
  const project = projects.find((x) => x.id === id)
  if (!project) return <NotFound kind="Projeto" loading={isLoading} onBack={goBack} />
  const pp = projectProgress(project, src.tasks, today)
  const steps = stepsOf(src.tasks, project.id)
  const goal = goals.find((g) => g.id === project.goalId) ?? null
  const color = colorOf(project.pillar)
  return (
    <ItemPage color={color} label={`Projeto: ${project.title}`}>
      <ItemHero
        back={{ label: 'Metas e projetos', onClick: goBack }}
        kind={['Projeto', project.pillar ? PILLARS[project.pillar].name : null].filter(Boolean).join(' · ')}
        title={project.title}
        media={
          <ItemBadge>
            <FolderKanban />
          </ItemBadge>
        }
        facts={[{ k: 'Etapas', v: `${pp.done} de ${pp.total}` }, ...(project.dueDate ? [{ k: 'Prazo', v: fmtDate(project.dueDate, today) }] : []), { k: 'Status', v: STATUSES[project.status].label }]}
        peekInfo={{
          extra: pp.total ? <PctBar pct={pp.pct} label={`${pp.done} de ${pp.total} etapas`} name={project.title} /> : undefined,
          facts: [
            { k: 'Próxima etapa', v: pp.next?.title ?? null },
            { k: 'Faltam', v: pp.total ? `${pp.total - pp.done} ${pp.total - pp.done === 1 ? 'etapa' : 'etapas'}` : null },
            { k: 'Atrasadas', v: pp.late || null },
            { k: 'Prazo', v: fmtDate(project.dueDate, today) },
            { k: 'Meta', v: goal?.title ?? null },
            { k: 'Status', v: STATUSES[project.status].label },
            { k: 'Início', v: project.startDate ? dateWithWeekday(project.startDate) : null },
          ],
          text: project.notes,
        }}
        actions={
          <Button size="sm" onClick={() => setEditing(true)} data-edit>
            <Pencil /> Editar
          </Button>
        }
      />
      <ItemTabs
        tabs={[
          { id: 'etapas', label: 'Etapas' },
          { id: 'notas', label: 'Notas' },
        ]}
        value={tab}
        onChange={setTab}
        label={`Partes de ${project.title}`}
      />
      <ItemBody
        main={
          <>
            {tab === 'etapas' && (
              <>
                <Stats
                  items={[
                    { n: `${pp.pct}%`, label: 'concluído' },
                    { n: pp.total - pp.done, label: pp.total - pp.done === 1 ? 'etapa falta' : 'etapas faltam' },
                    { n: pp.late, label: pp.late === 1 ? 'atrasada' : 'atrasadas' },
                  ]}
                />
                <Panel title="Etapas">
                  {steps.length ? (
                    <ul className="item-steps-list">
                      {steps.map((t) => {
                        const st = effectiveStatus(t, today)
                        return (
                          <li key={t.id} className={t.status === 'concluido' ? 'is-done' : undefined}>
                            <Checkbox
                              checked={t.status === 'concluido'}
                              label={`Concluir: ${t.title}`}
                              onChange={(v) => updTask.mutate({ id: t.id, patch: { status: v ? 'concluido' : 'pendente', completedAt: v ? nowISO() : null } })}
                            />
                            <button type="button" className="item-step-name" onClick={() => navigate({ to: '/ver/$tipo/$id', params: { tipo: 'tarefa', id: t.id }, search: t.dueDate ? { data: t.dueDate } : {} } as never)}>
                              {t.title}
                            </button>
                            <span className={st === 'atrasado' ? 'item-late' : 'text-muted'}>{t.dueDate ? dateWithWeekday(t.dueDate) : 'sem prazo'}</span>
                          </li>
                        )
                      })}
                    </ul>
                  ) : (
                    <Empty>Nenhuma etapa ainda. Em Editar, crie as etapas: cada uma vira uma pendência e, com prazo, aparece no Calendário.</Empty>
                  )}
                  {pp.next && (
                    <p className="item-empty">
                      <Check className="inline h-3.5 w-3.5" /> Próxima: <b className="text-ink">{pp.next.title}</b>
                      {pp.next.dueDate ? ` · ${dateWithWeekday(pp.next.dueDate)}` : ''}
                    </p>
                  )}
                </Panel>
              </>
            )}
            {tab === 'notas' && <TextNote label="Notas" initial={project.notes ?? ''} onSave={(notes) => update.mutate({ id: project.id, patch: { notes: notes || null } })} />}
          </>
        }
        side={
          <>
            <Panel title="Detalhes">
              <Props
                rows={[
                  { k: 'Início', v: project.startDate ? dateWithWeekday(project.startDate) : null },
                  { k: 'Prazo', v: project.dueDate ? dateWithWeekday(project.dueDate) : 'sem prazo' },
                  { k: 'Pilar', v: project.pillar ? PILLARS[project.pillar].name : 'Sem pilar' },
                  { k: 'Status', v: STATUSES[project.status].label },
                ]}
              />
            </Panel>
            {goal && (
              <Panel title="Faz parte da meta">
                <button type="button" className="item-link-card" onClick={() => navigate({ to: '/ver/$tipo/$id', params: { tipo: 'meta', id: goal.id } } as never)}>
                  <span className="sq">
                    <Target />
                  </span>
                  <span>
                    <b>{goal.title}</b>
                    <small>meta · {goalProgress(goal, src, today).label}</small>
                  </span>
                </button>
              </Panel>
            )}
          </>
        }
      />
      <ProjectDialog project={editing ? project : null} draftGoalId={undefined} goals={goals} tasks={src.tasks} onOpenChange={(o) => !o && setEditing(false)} />
    </ItemPage>
  )
}

/** Texto longo que salva sozinho ao sair do campo (notas, reflexões). */
export function TextNote({ label, initial, onSave }: { label: string; initial: string; onSave: (v: string) => void }) {
  return (
    <Panel title={label}>
      <SectionedNote label={label} initial={initial} onSave={onSave} />
    </Panel>
  )
}
