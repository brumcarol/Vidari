import { useState } from 'react'
import { Plus, X } from 'lucide-react'
import { Button, Dialog, Segmented, SelectField, TextArea, TextField } from '@/design-system/components'
import { useInsert, useRemove, useUpdate } from '@/data/hooks'
import type { Goal, GoalMeasure, GoalMeasureKind, GoalMilestone, GoalPeriod, Project } from '@/domain/entities'
import { describeMeasure, goalPace, goalProgress, measureOf, type GoalSources } from '@/domain/goals'
import { PILLAR_KEYS, PILLARS, pillarVar, type PillarKey } from '@/domain/pillars'
import { STATUSES, STORED_STATUS_KEYS, type StoredStatus } from '@/domain/statuses'
import { TASK_AREAS } from '@/domain/entities'
import { AREA_LABELS } from '@/domain/tasks'

const AREAS = TASK_AREAS.filter((a) => a !== 'inbox')
import { newId } from '@/lib/id'
import { AndOpenButton, FlowAnother, useCreateFlow } from '../common/createFlow'

const PILLAR_OPTIONS = [{ value: '', label: 'Sem pilar' }, ...PILLAR_KEYS.map((k) => ({ value: k, label: PILLARS[k].name }))]
const STATUS_OPTIONS = STORED_STATUS_KEYS.map((k) => ({ value: k, label: STATUSES[k].label }))
const KIND_OPTIONS: { value: Exclude<GoalMeasureKind, 'manual'>; label: string }[] = [
  { value: 'habito', label: 'Dias de um hábito feito' },
  { value: 'rotina', label: 'Vezes de uma atividade da rotina' },
  { value: 'tarefas', label: 'Pendências concluídas' },
  { value: 'casa', label: 'Tarefas da Rotina da casa feitas' },
  { value: 'livros', label: 'Livros lidos' },
  { value: 'filmes', label: 'Filmes finalizados' },
  { value: 'series', label: 'Séries finalizadas' },
  { value: 'lugares', label: 'Lugares visitados' },
  { value: 'hobby', label: 'Dias praticando um hobby' },
  { value: 'reserva', label: 'Saldo de uma reserva (Finanças)' },
  { value: 'investimento', label: 'Valor de um investimento (Finanças)' },
]
const PER_OPTIONS: { value: GoalPeriod; label: string }[] = [
  { value: 'total', label: 'Até o prazo' },
  { value: 'semana', label: 'Por semana' },
  { value: 'mes', label: 'Por mês' },
]
const num = (s: string) => {
  const t = s.trim().replace(/\./g, '').replace(',', '.')
  if (!t) return null
  const n = Number(t)
  return Number.isFinite(n) ? n : NaN
}
const show = (n: number | null | undefined) => (n == null || Number.isNaN(n) ? '' : String(n).replace('.', ','))

/** Mini página da meta: por que, como mede, prazo, pontos de checagem, reflexões e os projetos ligados. */
export function GoalDialog({ goal, creating, src, projects, onOpenChange, onOpenProject, onNewProject }: { goal: Goal | null; creating: boolean; src: GoalSources; projects: Project[]; onOpenChange: (o: boolean) => void; onOpenProject: (p: Project) => void; onNewProject: (goalId: string) => void }) {
  const open = !!goal || creating
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={goal ? goal.title : 'Nova meta'} eyebrow={goal ? 'Meta' : 'Metas e projetos'} accent={goal?.pillar ? pillarVar(goal.pillar) : undefined}>
      {open && <Form key={goal?.id ?? 'nova'} goal={goal} src={src} projects={projects} onDone={() => onOpenChange(false)} onOpenProject={onOpenProject} onNewProject={onNewProject} />}
    </Dialog>
  )
}

function Form({ goal, src, projects, onDone, onOpenProject, onNewProject }: { goal: Goal | null; src: GoalSources; projects: Project[]; onDone: () => void; onOpenProject: (p: Project) => void; onNewProject: (goalId: string) => void }) {
  const flow = useCreateFlow('meta')
  const insert = useInsert('goals')
  const update = useUpdate('goals')
  const remove = useRemove('goals')
  const m0 = goal ? measureOf(goal) : ({ kind: 'manual' } as GoalMeasure)
  const [title, setTitle] = useState(goal?.title ?? '')
  const [pillar, setPillar] = useState<string>(goal?.pillar ?? '')
  const [status, setStatus] = useState<StoredStatus>(goal?.status ?? 'em_andamento')
  const [why, setWhy] = useState(goal?.why ?? '')
  const [auto, setAuto] = useState<'manual' | 'auto'>(m0.kind === 'manual' ? 'manual' : 'auto')
  const [kind, setKind] = useState<Exclude<GoalMeasureKind, 'manual'>>(m0.kind === 'manual' ? 'habito' : m0.kind)
  const [refId, setRefId] = useState(m0.refId ?? '')
  const [area, setArea] = useState(m0.area ?? '')
  const [per, setPer] = useState<GoalPeriod>(m0.per ?? 'total')
  const [target, setTarget] = useState(show(goal?.target))
  const [unit, setUnit] = useState(goal?.unit ?? '')
  const [current, setCurrent] = useState(show(goal?.current))
  const [start, setStart] = useState(goal?.startDate ?? '')
  const [due, setDue] = useState(goal?.targetDate ?? '')
  const [milestones, setMilestones] = useState<GoalMilestone[]>(goal?.milestones ?? [])
  // o que está escrito em cada ponto (texto): dá para digitar vírgula e apagar sem perder o valor
  const [msText, setMsText] = useState<Record<string, string>>(() => Object.fromEntries((goal?.milestones ?? []).map((m) => [m.id, show(m.value)])))
  const [reflections, setReflections] = useState(goal?.reflections ?? '')
  const [error, setError] = useState<string | null>(null)

  const refOptions =
    kind === 'habito'
      ? src.habits.filter((h) => !h.archived).map((h) => ({ value: h.id, label: h.name }))
      : kind === 'rotina'
        ? src.routine.filter((b) => !b.onlyDate && !b.houseTaskId).map((b) => ({ value: b.id, label: b.title }))
        : kind === 'casa'
          ? [{ value: '', label: 'Todas as tarefas da casa' }, ...src.houseTasks.map((t) => ({ value: t.id, label: t.title }))]
          : kind === 'hobby'
            ? (src.hobbies ?? []).map((h) => ({ value: h.id, label: h.name }))
            : kind === 'reserva'
              ? (src.reserves ?? []).filter((r) => !r.deletedAt).map((r) => ({ value: r.id, label: r.name }))
              : kind === 'investimento'
                ? (src.investments ?? []).filter((r) => !r.deletedAt && !r.archived).map((r) => ({ value: r.id, label: r.name }))
                : []

  const buildMeasure = (): GoalMeasure =>
    auto === 'manual' ? { kind: 'manual' } : { kind, refId: kind === 'habito' || kind === 'rotina' || kind === 'casa' || kind === 'hobby' || kind === 'reserva' || kind === 'investimento' ? refId || null : null, area: kind === 'tarefas' ? area || null : null, per }

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const t = title.trim()
    if (!t) return setError('Dê um nome à meta.')
    const tg = num(target)
    const cur = num(current)
    if (Number.isNaN(tg) || (tg !== null && tg <= 0)) return setError('A meta precisa ser um número maior que zero, ex.: 12.')
    if (Number.isNaN(cur)) return setError('O valor atual precisa ser um número.')
    if (auto === 'auto' && (kind === 'habito' || kind === 'rotina' || kind === 'hobby' || kind === 'reserva' || kind === 'investimento') && !refId) return setError(kind === 'habito' ? 'Escolha o hábito.' : kind === 'hobby' ? 'Escolha o hobby.' : kind === 'reserva' ? 'Escolha a reserva.' : kind === 'investimento' ? 'Escolha o investimento.' : 'Escolha a atividade da rotina.')
    const badMs = milestones.find((x) => (msText[x.id] ?? '').trim() || x.label.trim() ? !(x.value > 0) : false)
    if (badMs) return setError(`O ponto de checagem${badMs.label ? ` “${badMs.label}”` : ''} precisa de um número maior que zero.`)
    const highMs = tg !== null ? milestones.find((x) => x.value > tg) : undefined
    if (highMs) return setError(`O ponto de checagem ${show(highMs.value)} passa da meta (${show(tg)}). Diminua o ponto ou aumente a meta.`)
    if (start && due && due < start) return setError('O prazo precisa ser depois do início.')
    const data = {
      title: t,
      pillar: (pillar || null) as PillarKey | null,
      status,
      why: why.trim() || null,
      measure: buildMeasure(),
      target: tg,
      unit: unit.trim() || null,
      current: auto === 'manual' ? cur : (goal?.current ?? null),
      startDate: start || null,
      targetDate: due || null,
      milestones: milestones.filter((x) => Number.isFinite(x.value)).sort((a, b) => a.value - b.value),
      reflections: reflections.trim() || null,
    }
    if (goal) update.mutate({ id: goal.id, patch: data })
    else return flow.after(insert.mutate({ ...data, progress: 0 }), onDone, 'Meta criada')
    onDone()
  }

  const preview = goal ? goalProgress({ ...goal, measure: buildMeasure(), target: num(target) || null, current: num(current) || null, unit: unit || null }, src) : null
  const linked = goal ? projects.filter((p) => p.goalId === goal.id) : []

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <TextField label="Meta" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={300} autoFocus={!goal} required />
      <div className="grid grid-cols-1 gap-3 tablet:grid-cols-2">
        <SelectField label="Pilar" value={pillar} onChange={(e) => setPillar(e.target.value)} options={PILLAR_OPTIONS} />
        <SelectField label="Status" value={status} onChange={(e) => setStatus(e.target.value as StoredStatus)} options={STATUS_OPTIONS} />
      </div>
      <TextArea label="Por que é importante" value={why} onChange={(e) => setWhy(e.target.value)} maxLength={4000} />

      <fieldset className="m-0 flex flex-col gap-2.5 rounded-xl border border-line p-3">
        <legend className="field-label px-1">Como mede</legend>
        <Segmented
          label="Como mede"
          value={auto}
          onChange={setAuto}
          options={[
            { value: 'auto', label: 'Conta sozinho' },
            { value: 'manual', label: 'Valor manual' },
          ]}
        />
        {auto === 'auto' && (
          <>
            <SelectField label="O que conta" value={kind} onChange={(e) => (setKind(e.target.value as typeof kind), setRefId(''))} options={KIND_OPTIONS} />
            {kind === 'tarefas' ? (
              <SelectField label="De qual página" value={area} onChange={(e) => setArea(e.target.value)} options={[{ value: '', label: 'Todas as páginas' }, ...AREAS.map((a) => ({ value: a, label: AREA_LABELS[a] }))]} />
            ) : kind === 'livros' || kind === 'filmes' || kind === 'series' || kind === 'lugares' ? null : (
              <SelectField label={kind === 'habito' ? 'Hábito' : kind === 'rotina' ? 'Atividade da rotina' : kind === 'hobby' ? 'Hobby' : kind === 'reserva' ? 'Reserva' : kind === 'investimento' ? 'Investimento' : 'Tarefa da casa'} value={refId} onChange={(e) => setRefId(e.target.value)} options={[...(kind === 'casa' ? [] : [{ value: '', label: 'Escolha…' }]), ...refOptions]} />
            )}
            {kind !== 'reserva' && kind !== 'investimento' && (<div className="field">
              <span className="field-label">Conta</span>
              <Segmented label="Período da contagem" value={per} onChange={setPer} options={PER_OPTIONS} />
            </div>)}
          </>
        )}
        <div className="grid grid-cols-2 gap-3 tablet:grid-cols-3">
          <TextField label={per === 'semana' && auto === 'auto' ? 'Meta por semana' : per === 'mes' && auto === 'auto' ? 'Meta por mês' : 'Meta (número)'} inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} hint="ex.: 12" />
          <TextField label="Unidade" value={unit} onChange={(e) => setUnit(e.target.value)} maxLength={30} hint="ex.: livros, R$, dias" />
          {auto === 'manual' && <TextField label="Valor atual" inputMode="decimal" value={current} onChange={(e) => setCurrent(e.target.value)} />}
        </div>
        {goal && preview && (
          <p className="m-0 text-xs text-muted">
            Agora: <b className="text-ink">{preview.label}</b> · {describeMeasure({ measure: buildMeasure() }, src)}
          </p>
        )}
      </fieldset>

      <div className="grid grid-cols-2 gap-3">
        <TextField label="Início" type="date" value={start} onChange={(e) => setStart(e.target.value)} hint="Opcional" />
        <TextField label="Prazo" type="date" value={due} onChange={(e) => setDue(e.target.value)} hint={goal && preview ? (goalPace({ ...goal, targetDate: due || null }, preview) ?? 'Opcional') : 'Opcional'} />
      </div>

      <fieldset className="m-0 flex flex-col gap-1.5 border-0 p-0">
        <legend className="field-label mb-1">Pontos de checagem</legend>
        <p className="m-0 text-xs text-muted">Pontos no meio do caminho para comemorar (ex.: meta de 12 livros, um ponto no 6 chamado “metade”).</p>
        {milestones.map((ms, i) => (
          <div key={ms.id} className="flex items-center gap-2">
            <input className="input w-24" inputMode="decimal" aria-label={`Valor do ponto de checagem ${i + 1}`} placeholder="ex.: 6" value={msText[ms.id] ?? ''} onChange={(e) => (setMsText({ ...msText, [ms.id]: e.target.value }), setMilestones(milestones.map((x) => (x.id === ms.id ? { ...x, value: num(e.target.value) ?? NaN } : x))))} />
            <input className="input flex-1" aria-label={`Nome do ponto de checagem ${i + 1}`} placeholder="ex.: metade do caminho" value={ms.label} maxLength={200} onChange={(e) => setMilestones(milestones.map((x) => (x.id === ms.id ? { ...x, label: e.target.value } : x)))} />
            {preview?.current != null && Number.isFinite(ms.value) && preview.current >= ms.value && <span className="tag">feito</span>}
            <button type="button" className="icon-btn" aria-label={`Tirar o ponto de checagem ${i + 1}`} onClick={() => setMilestones(milestones.filter((x) => x.id !== ms.id))}>
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
        <Button variant="ghost" size="sm" className="self-start" onClick={() => setMilestones([...milestones, { id: newId().slice(0, 8), label: '', value: NaN }])}>
          <Plus /> Ponto de checagem
        </Button>
      </fieldset>

      <TextArea label="Reflexões" value={reflections} onChange={(e) => setReflections(e.target.value)} maxLength={20000} hint="Espaço livre para escrever como está indo." />

      {goal && (
        <div className="flex flex-col gap-1.5">
          <span className="field-label">Projetos ligados</span>
          {linked.length === 0 && <p className="m-0 text-xs text-muted">Nenhum projeto ligado a esta meta.</p>}
          {linked.map((p) => (
            <button key={p.id} type="button" className="pend-title self-start" onClick={() => onOpenProject(p)}>
              {p.title}
            </button>
          ))}
          <Button variant="ghost" size="sm" className="self-start" onClick={() => onNewProject(goal.id)}>
            <Plus /> Projeto para esta meta
          </Button>
        </div>
      )}

      {error && (
        <p role="alert" className="m-0 text-sm text-[color:var(--v-status-atrasado)]">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {goal && (
          <Button
            variant="ghost"
            className="mr-auto"
            onClick={() => {
              remove.mutate(goal, 'Meta excluída')
              onDone()
            }}
          >
            Excluir
          </Button>
        )}
        {!goal && <FlowAnother flow={flow} />}
        <Button variant="secondary" onClick={onDone}>
          Cancelar
        </Button>
        {!goal && <AndOpenButton flow={flow} />}
        <Button type="submit">{goal ? 'Salvar' : 'Criar meta'}</Button>
      </div>
    </form>
  )
}
