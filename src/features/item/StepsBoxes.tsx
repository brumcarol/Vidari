import { useNavigate } from '@tanstack/react-router'
import { useCollection, useInsert, useUpdate } from '@/data/hooks'
import { Checkbox } from '@/design-system/components'
import { stepsOf } from '@/domain/goals'
import type { HouseStep } from '@/domain/entities'
import { dateWithWeekday } from '@/lib/format'
import { nowISO } from '@/lib/id'
import { cn } from '@/lib/cn'
import { StepsBar } from '../calendar/ItemDialog'
import { usePreference } from '../prefs/usePreference'

const EMPTY: never[] = []

/** As etapas do projeto de uma pendência (ou do próprio projeto), com a caixinha para marcar. A pendência aberta fica destacada. */
export function ProjectStepsBox({ projectId, current }: { projectId: string; current?: string }) {
  const tasks = useCollection('tasks').data ?? EMPTY
  const project = useCollection('projects').data?.find((p) => p.id === projectId)
  const upd = useUpdate('tasks')
  const navigate = useNavigate()
  const steps = stepsOf(tasks, projectId)
  if (!project || !steps.length) return null
  const done = steps.filter((t) => t.status === 'concluido').length
  return (
    <section className="item-panel item-steps flex flex-col gap-1.5" aria-label={`Etapas de ${project.title}`}>
      <b className="text-xs text-muted">
        Etapas do projeto {project.title} · {done} de {steps.length}
      </b>
      <StepsBar done={done} total={steps.length} />
      <ul className="item-steps-list">
        {steps.map((t) => (
          <li key={t.id} className={cn(t.status === 'concluido' && 'is-done', t.id === current && 'is-current')}>
            <Checkbox checked={t.status === 'concluido'} label={`Concluir: ${t.title}`} onChange={(v) => upd.mutate({ id: t.id, patch: { status: v ? 'concluido' : 'pendente', completedAt: v ? nowISO() : null } })} />
            <button type="button" className="item-step-name" onClick={() => navigate({ to: '/ver/$tipo/$id', params: { tipo: 'tarefa', id: t.id }, search: t.dueDate ? { data: t.dueDate } : {} } as never)}>
              {t.title}
            </button>
            <span className="text-muted">{t.dueDate ? dateWithWeekday(t.dueDate) : 'sem prazo'}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Passo a passo de uma tarefa da casa que ainda não está na rotina: as caixinhas ficam guardadas até “Recomeçar”. */
export function LooseStepsBox({ id, steps }: { id: string; steps: HouseStep[] }) {
  const pref = usePreference<{ done: string[] }>(`passos:${id}`, { done: [] })
  const shown = steps.filter((s) => s.title.trim())
  if (!shown.length) return null
  const done = new Set(pref.value.done)
  const n = shown.filter((s) => done.has(s.id)).length
  const set = (sid: string, v: boolean) => pref.save({ done: v ? [...pref.value.done, sid] : pref.value.done.filter((x) => x !== sid) })
  return (
    <section className="item-panel item-steps flex flex-col gap-1.5" aria-label="Passo a passo">
      <b className="text-xs text-muted">
        Passo a passo · {n} de {shown.length}
      </b>
      <StepsBar done={n} total={shown.length} />
      <ul className="item-steps-list">
        {shown.map((s) => (
          <li key={s.id} className={done.has(s.id) ? 'is-done' : undefined}>
            <Checkbox checked={done.has(s.id)} label={`Passo feito: ${s.title}`} onChange={(v) => set(s.id, v)} />
            <span className="item-step-name">{s.title}</span>
          </li>
        ))}
      </ul>
      {n > 0 && (
        <button type="button" className="btn btn-ghost btn-sm self-start" onClick={() => pref.save({ done: [] })}>
          Recomeçar
        </button>
      )}
    </section>
  )
}

/**
 * As etapas de um compromisso (pedido de 08/12, noite, 6B): a caixinha marca a etapa naquele dia
 * (o “feito” do dia, em event_logs), então quando ele repete cada dia começa vazio.
 */
export function EventStepsBox({ eventId, date }: { eventId: string; date: string }) {
  const event = useCollection('events').data?.find((e) => e.id === eventId)
  const logs = useCollection('event_logs').data ?? EMPTY
  const insert = useInsert('event_logs')
  const upd = useUpdate('event_logs')
  const steps = (event?.steps ?? []).filter((s) => s.title)
  if (!event || !steps.length) return null
  const log = logs.find((l) => l.eventId === eventId && l.date === date && !l.deletedAt)
  const doneIds = new Set(log?.stepsDone ?? [])
  const done = steps.filter((s) => doneIds.has(s.id)).length
  const toggle = (id: string, v: boolean) => {
    const next = steps.map((s) => s.id).filter((k) => (k === id ? v : doneIds.has(k)))
    if (log) upd.mutate({ id: log.id, patch: { stepsDone: next } })
    else insert.mutate({ eventId, date, done: false, stepsDone: next })
  }
  return (
    <section className="item-panel item-steps flex flex-col gap-1.5" aria-label={`Etapas de ${event.title}`}>
      <b className="text-xs text-muted">
        Etapas · {done} de {steps.length}
        {event.recurrence ? ` · ${dateWithWeekday(date)}` : ''}
      </b>
      <StepsBar done={done} total={steps.length} />
      <ul className="item-steps-list">
        {steps.map((s) => (
          <li key={s.id} className={cn(doneIds.has(s.id) && 'is-done')}>
            <Checkbox checked={doneIds.has(s.id)} label={`Etapa feita: ${s.title}`} onChange={(v) => toggle(s.id, v)} />
            <span className="item-step-name">{s.title}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}
