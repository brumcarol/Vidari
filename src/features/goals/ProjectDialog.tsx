import { useState } from 'react'
import { Plus } from 'lucide-react'
import { Button, Checkbox, Dialog, SelectField, StatusBadge, TextArea, TextField } from '@/design-system/components'
import { useInsert, useRemove, useUpdate } from '@/data/hooks'
import type { Goal, Project, Task } from '@/domain/entities'
import { projectProgress } from '@/domain/goals'
import { useToggleTask } from '@/domain/hooks'
import { PILLAR_KEYS, PILLARS, pillarVar, type PillarKey } from '@/domain/pillars'
import { effectiveStatus, STATUSES, STORED_STATUS_KEYS, type StoredStatus } from '@/domain/statuses'
import { dayMonth, todayISO } from '@/lib/format'
import { AndOpenButton, FlowAnother, useCreateFlow } from '../common/createFlow'

const PILLAR_OPTIONS = [{ value: '', label: 'Sem pilar' }, ...PILLAR_KEYS.map((k) => ({ value: k, label: PILLARS[k].name }))]
const STATUS_OPTIONS = STORED_STATUS_KEYS.map((k) => ({ value: k, label: STATUSES[k].label }))

/** Mini página do projeto. As etapas são pendências (área "Metas e projetos"): aparecem nas Pendências e no Calendário. */
export function ProjectDialog({ project, draftGoalId, goals, tasks, onOpenChange }: { project: Project | null; draftGoalId: string | null | undefined; goals: Goal[]; tasks: Task[]; onOpenChange: (o: boolean) => void }) {
  const open = !!project || draftGoalId !== undefined
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={project ? project.title : 'Novo projeto'} eyebrow={project ? 'Projeto' : 'Metas e projetos'} accent={project?.pillar ? pillarVar(project.pillar) : undefined}>
      {open && <Form key={project?.id ?? 'novo'} project={project} draftGoalId={draftGoalId ?? null} goals={goals} tasks={tasks} onDone={() => onOpenChange(false)} />}
    </Dialog>
  )
}

function Form({ project, draftGoalId, goals, tasks, onDone }: { project: Project | null; draftGoalId: string | null; goals: Goal[]; tasks: Task[]; onDone: () => void }) {
  const flow = useCreateFlow('projeto')
  const today = todayISO()
  const insert = useInsert('projects')
  const update = useUpdate('projects')
  const remove = useRemove('projects')
  const insertTask = useInsert('tasks')
  const toggle = useToggleTask()
  const goal0 = goals.find((g) => g.id === draftGoalId)
  const [title, setTitle] = useState(project?.title ?? '')
  const [pillar, setPillar] = useState<string>(project?.pillar ?? goal0?.pillar ?? '')
  const [status, setStatus] = useState<StoredStatus>(project?.status ?? 'em_andamento')
  const [goalId, setGoalId] = useState(project?.goalId ?? draftGoalId ?? '')
  const [start, setStart] = useState(project?.startDate ?? '')
  const [due, setDue] = useState(project?.dueDate ?? '')
  const [notes, setNotes] = useState(project?.notes ?? '')
  const [stepTitle, setStepTitle] = useState('')
  const [stepDate, setStepDate] = useState('')
  const [error, setError] = useState<string | null>(null)
  const prog = project ? projectProgress(project, tasks, today) : null

  const addStep = () => {
    const t = stepTitle.trim()
    if (!project || !t) return
    insertTask.mutate({ title: t, area: 'projetos', pillar: (pillar || null) as PillarKey | null, status: 'pendente', projectId: project.id, goalId: goalId || null, dueDate: stepDate || null, position: Date.now() })
    setStepTitle('')
    setStepDate('')
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const t = title.trim()
    if (!t) return setError('Dê um nome ao projeto.')
    if (start && due && due < start) return setError('O prazo precisa ser depois do início.')
    const data = { title: t, pillar: (pillar || null) as PillarKey | null, status, goalId: goalId || null, startDate: start || null, dueDate: due || null, notes: notes.trim() || null }
    if (project) update.mutate({ id: project.id, patch: data })
    else return flow.after(insert.mutate(data), onDone, 'Projeto criado')
    onDone()
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <TextField label="Projeto" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={300} autoFocus={!project} required />
      <div className="grid grid-cols-1 gap-3 tablet:grid-cols-3">
        <SelectField label="Pilar" value={pillar} onChange={(e) => setPillar(e.target.value)} options={PILLAR_OPTIONS} />
        <SelectField label="Status" value={status} onChange={(e) => setStatus(e.target.value as StoredStatus)} options={STATUS_OPTIONS} />
        <SelectField label="Meta" value={goalId} onChange={(e) => setGoalId(e.target.value)} options={[{ value: '', label: 'Sem meta' }, ...goals.map((g) => ({ value: g.id, label: g.title }))]} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <TextField label="Início" type="date" value={start} onChange={(e) => setStart(e.target.value)} hint="Opcional" />
        <TextField label="Prazo" type="date" value={due} onChange={(e) => setDue(e.target.value)} hint="Opcional" />
      </div>
      <TextArea label="Notas" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={20000} />

      {project && prog ? (
        <fieldset className="m-0 flex flex-col gap-1.5 border-0 p-0">
          <legend className="field-label mb-1">
            Etapas · {prog.done} de {prog.total}
          </legend>
          {prog.steps.map((t) => {
            const done = t.status === 'concluido'
            return (
              <div key={t.id} className={done ? 'pend-row is-done' : 'pend-row'} style={{ '--p': t.pillar ? pillarVar(t.pillar) : 'var(--v-no-pillar)' } as React.CSSProperties}>
                <Checkbox checked={done} onChange={(v) => toggle(t, v)} label={`Concluir etapa: ${t.title}`} />
                <b className="min-w-0 flex-1 text-sm font-semibold">{t.title}</b>
                {t.dueDate && <span className="text-xs text-muted">{dayMonth(t.dueDate)}</span>}
                {!done && <StatusBadge status={effectiveStatus(t, today)} />}
              </div>
            )
          })}
          <div className="flex flex-wrap items-end gap-2">
            <input
              className="input min-w-0 flex-1"
              aria-label="Nova etapa"
              placeholder="Nova etapa…"
              value={stepTitle}
              maxLength={500}
              onChange={(e) => setStepTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  addStep()
                }
              }}
            />
            <input className="input w-auto" type="date" aria-label="Prazo da etapa" value={stepDate} onChange={(e) => setStepDate(e.target.value)} />
            <Button variant="secondary" size="sm" onClick={addStep} disabled={!stepTitle.trim()}>
              <Plus /> Etapa
            </Button>
          </div>
          <p className="m-0 text-xs text-muted">Cada etapa é uma pendência: aparece em Pendências (Metas e projetos) e, com prazo, no Calendário.</p>
        </fieldset>
      ) : (
        <p className="m-0 text-xs text-muted">Depois de criar, abra o projeto para pôr as etapas.</p>
      )}

      {error && (
        <p role="alert" className="m-0 text-sm text-[color:var(--v-status-atrasado)]">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {project && (
          <Button
            variant="ghost"
            className="mr-auto"
            onClick={() => {
              remove.mutate(project, 'Projeto excluído')
              onDone()
            }}
          >
            Excluir
          </Button>
        )}
        {!project && <FlowAnother flow={flow} />}
        <Button variant="secondary" onClick={onDone}>
          Cancelar
        </Button>
        {!project && <AndOpenButton flow={flow} />}
        <Button type="submit">{project ? 'Salvar' : 'Criar projeto'}</Button>
      </div>
    </form>
  )
}
