import { useMemo, useState, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import { useCollection } from '@/data/hooks'
import { Checkbox } from '@/design-system/components'
import { toMinutes, type CalendarData, type CalendarItem } from '@/domain/calendar'
import type { MiniRoutine, RoutineBlock, RoutineLog } from '@/domain/entities'
import { durationLabel, leafKeys, routineMinutes, stepTree, toggleStep, type StepNode } from '@/domain/mini-routines'
import { useToggleRoutine } from '@/domain/day'
import { cn } from '@/lib/cn'
import { leafCount, leafDoneCount, StepsChecklist } from '../routine/StepsChecklist'
import { pillarStyle } from './shared'
import { ItemChips, RoutineChips } from '../common/EditChips'

/** Passos feitos num dia: com a atividade marcada inteira, todos. */
export function stepsDoneOf(log: RoutineLog | null | undefined, nodes: StepNode[]) {
  if (log?.done) return leafKeys(nodes)
  return log?.stepsDone ?? []
}

export interface DayGroup {
  label: string
  items: CalendarItem[]
}

/** Separa os itens do dia em Manhã (até 12h), Tarde (12h–18h), Noite (18h em diante) e Sem horário. Hábitos ficam de fora (vão como pílulas). */
export function groupDay(items: CalendarItem[]): DayGroup[] {
  const sorted = items.filter((i) => i.kind !== 'habit').sort((a, b) => (a.start ?? '99').localeCompare(b.start ?? '99'))
  // sem horário, mas com período escolhido (tarefas da casa): vai para o fim do período
  const periodOf = (i: CalendarItem) => {
    if (!i.start) return i.period ?? null
    const m = toMinutes(i.start)
    return m < 12 * 60 ? 'manha' : m < 18 * 60 ? 'tarde' : 'noite'
  }
  const groups: DayGroup[] = [
    { label: 'Manhã', items: sorted.filter((i) => periodOf(i) === 'manha') },
    { label: 'Tarde', items: sorted.filter((i) => periodOf(i) === 'tarde') },
    { label: 'Noite', items: sorted.filter((i) => periodOf(i) === 'noite') },
    { label: 'Sem horário', items: sorted.filter((i) => !periodOf(i)) },
  ]
  return groups.filter((g) => g.items.length > 0)
}

/**
 * O dia em lista, dividido em Manhã, Tarde, Noite e Sem horário, com check.
 * A atividade da rotina que tem passos (e mini rotinas) abre e fecha aqui mesmo.
 * Os hábitos do dia vêm no fim, como pílulas.
 */
export function DayList({
  items,
  data,
  date,
  today,
  conflictWith,
  onToggle,
  onOpenItem,
}: {
  items: CalendarItem[]
  data: CalendarData
  date: string
  today: string
  /** para cada item em conflito, os nomes dos outros no mesmo horário */
  conflictWith: Map<string, string[]>
  onToggle: (item: CalendarItem, date: string, done: boolean) => void
  onOpenItem: (item: CalendarItem, date: string) => void
}) {
  const minisData = useCollection('mini_routines').data
  const minis = useMemo(() => minisData ?? [], [minisData])
  const toggleRoutine = useToggleRoutine()
  const future = date > today
  const groups = groupDay(items)
  const habits = items.filter((i) => i.kind === 'habit')
  const blockOf = (it: CalendarItem) => (it.kind === 'routine' ? data.routine.find((b) => b.id === it.id) : undefined)
  const logOf = (b: RoutineBlock) => data.routineLogs.find((l) => l.routineBlockId === b.id && l.date === date) ?? null

  if (items.length === 0) return <p className="m-0 text-sm text-muted">Nada neste dia.</p>

  return (
    <div className="flex flex-col gap-3">
      {groups.map((g) => (
        <section key={g.label} className="day-group" aria-label={g.label}>
          <h3 className="day-group-title">{g.label}</h3>
          <div className="flex flex-col gap-1.5">
            {g.items.map((it) => {
              const b = blockOf(it)
              const conflict = conflictWith.has(it.key) ? <ConflictTag others={conflictWith.get(it.key)} /> : null
              if (b?.steps?.length) {
                return (
                  <RoutineRow
                    key={it.key}
                    it={it}
                    b={b}
                    log={logOf(b)}
                    minis={minis}
                    disabled={future}
                    conflict={conflict}
                    onOpen={() => onOpenItem(it, date)}
                    onToggle={(done, stepsDone) => toggleRoutine(b.id, date, logOf(b)?.id ?? null, done, stepsDone)}
                  />
                )
              }
              return (
                <div key={it.key} className={cn('week-item day-list-item', it.done && 'is-done', conflictWith.has(it.key) && 'is-conflict')} style={pillarStyle(it.pillar)}>
                  {it.checkable ? <Checkbox checked={it.done} onChange={(v) => onToggle(it, date, v)} label={`Concluir: ${it.title}`} /> : <span className="week-item-dot" aria-hidden="true" />}
                  <span className="day-list-time">{it.start ?? '—'}</span>
                  <span className="flex min-w-0 flex-col">
                    <button type="button" className="week-item-title text-left" onClick={() => onOpenItem(it, date)}>
                      {it.title}
                    </button>
                    <span className="day-list-meta">
                      <span>
                        {it.start && it.end ? `${it.start}–${it.end} · ` : ''}
                        {it.origin}
                      </span>
                      {conflict}
                    </span>
                    <ItemChips kind={it.kind} id={it.id} data={data} />
                  </span>
                </div>
              )
            })}
          </div>
        </section>
      ))}
      {habits.length > 0 && (
        <section className="day-group" aria-label="Hábitos de hoje">
          <h3 className="day-group-title">{date === today ? 'Hábitos de hoje' : 'Hábitos do dia'}</h3>
          <div className="flex flex-wrap gap-1.5">
            {habits.map((h) => (
              <span key={h.key} className={cn('habit-pill', h.done && 'is-done')} style={pillarStyle(h.pillar)} title={h.origin}>
                <Checkbox checked={h.done} disabled={future} onChange={(v) => onToggle(h, date, v)} label={`Concluir: ${h.title}`} />
                <button type="button" className="habit-pill-name" onClick={() => onOpenItem(h, date)}>
                  {h.title}
                </button>
              </span>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

function ConflictTag({ others }: { others?: string[] }) {
  if (!others?.length) return null
  return (
    <span className="day-tag is-conflict" title={`No mesmo horário que ${others.map((o) => `“${o}”`).join(' e ')}`}>
      conflito
      <span className="sr-only"> com {others.join(' e ')}</span>
    </span>
  )
}

/** Atividade da rotina com passos: check da atividade inteira, duração e a lista de passos que abre e fecha. */
function RoutineRow({
  it,
  b,
  log,
  minis,
  disabled,
  conflict,
  onOpen,
  onToggle,
}: {
  it: CalendarItem
  b: RoutineBlock
  log: RoutineLog | null
  minis: MiniRoutine[]
  disabled: boolean
  conflict: ReactNode
  onOpen: () => void
  onToggle: (done: boolean, stepsDone: string[]) => void
}) {
  const [open, setOpen] = useState(false)
  const nodes = useMemo(() => stepTree(b.steps, minis), [b.steps, minis])
  const done = new Set(stepsDoneOf(log, nodes))
  const total = leafCount(nodes)
  const dur = durationLabel(routineMinutes(b, nodes))
  const isDone = !!log?.done
  return (
    <div className={cn('week-item day-list-item has-steps', isDone && 'is-done', conflict && 'is-conflict')} style={pillarStyle(it.pillar)}>
      <div className="day-list-head">
        <Checkbox checked={isDone} disabled={disabled} onChange={(v) => onToggle(v, v ? leafKeys(nodes) : [])} label={`Feito: ${b.title}`} />
        <span className="day-list-time">{it.start ?? '—'}</span>
        <span className="day-list-main flex min-w-0 flex-col">
          <button type="button" className="week-item-title text-left" onClick={onOpen}>
            {it.title}
          </button>
          <span className="day-list-meta">
            <span>{it.origin}</span>
            {conflict}
          </span>
          <RoutineChips block={b} />
        </span>
        <span className="ml-auto flex shrink-0 items-center gap-1.5">
          {dur && <span className="dur-chip">{dur}</span>}
          {total > 0 && (
            <button type="button" className="step-toggle" aria-expanded={open} aria-label={`${open ? 'Fechar' : 'Ver'} os passos de ${b.title}`} onClick={() => setOpen(!open)}>
              {leafDoneCount(nodes, done)} de {total}
              <ChevronDown className={cn('h-3.5 w-3.5 transition-transform', open && 'rotate-180')} aria-hidden />
            </button>
          )}
        </span>
      </div>
      {open && total > 0 && (
        <StepsChecklist
          nodes={nodes}
          done={done}
          disabled={disabled}
          label={`Passos de ${b.title}`}
          onToggle={(n, v) => {
            const r = toggleStep(nodes, stepsDoneOf(log, nodes), n, v)
            onToggle(r.done, r.stepsDone)
          }}
        />
      )}
    </div>
  )
}
