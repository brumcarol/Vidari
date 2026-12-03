import { useMemo, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { useCollection } from '@/data/hooks'
import { Checkbox } from '@/design-system/components'
import type { CalendarData, CalendarItem } from '@/domain/calendar'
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

/**
 * O dia em lista, na ordem dos horários: tudo da diária, com check.
 * A atividade da rotina que tem passos (e mini rotinas) abre e fecha aqui mesmo.
 */
export function DayList({
  items,
  data,
  date,
  today,
  onToggle,
  onOpenItem,
}: {
  items: CalendarItem[]
  data: CalendarData
  date: string
  today: string
  onToggle: (item: CalendarItem, date: string, done: boolean) => void
  onOpenItem: (item: CalendarItem, date: string) => void
}) {
  const minisData = useCollection('mini_routines').data
  const minis = useMemo(() => minisData ?? [], [minisData])
  const toggleRoutine = useToggleRoutine()
  const future = date > today
  const sorted = [...items].sort((a, b) => (a.start ?? '99').localeCompare(b.start ?? '99'))
  const blockOf = (it: CalendarItem) => (it.kind === 'routine' ? data.routine.find((b) => b.id === it.id) : undefined)
  const logOf = (b: RoutineBlock) => data.routineLogs.find((l) => l.routineBlockId === b.id && l.date === date) ?? null
  const doneCount = sorted.filter((i) => i.done).length
  const checkable = sorted.filter((i) => i.checkable).length

  return (
    <section className="card">
      <header className="card-head">
        <h2 className="card-title">O dia em lista</h2>
        <span className="text-xs font-semibold text-muted">
          {doneCount} de {checkable} feitos
        </span>
      </header>
      {sorted.length === 0 ? (
        <p className="m-0 text-sm text-muted">Nada neste dia.</p>
      ) : (
        <div className="flex flex-col gap-1.5">
          {sorted.map((it) => {
            const b = blockOf(it)
            if (b?.steps?.length) {
              return (
                <RoutineRow
                  key={it.key}
                  it={it}
                  b={b}
                  log={logOf(b)}
                  minis={minis}
                  disabled={future}
                  onOpen={() => onOpenItem(it, date)}
                  onToggle={(done, stepsDone) => toggleRoutine(b.id, date, logOf(b)?.id ?? null, done, stepsDone)}
                />
              )
            }
            return (
              <div key={it.key} className={cn('week-item day-list-item', it.done && 'is-done')} style={pillarStyle(it.pillar)}>
                {it.checkable ? <Checkbox checked={it.done} onChange={(v) => onToggle(it, date, v)} label={`Concluir: ${it.title}`} /> : <span className="week-item-dot" aria-hidden="true" />}
                <span className="day-list-time">{it.start ?? ''}</span>
                <span className="flex min-w-0 flex-col">
                  <button type="button" className="week-item-title text-left" onClick={() => onOpenItem(it, date)}>
                    {it.title}
                  </button>
                  <span className="text-[0.6875rem] text-muted">{it.origin}</span>
                  <ItemChips kind={it.kind} id={it.id} data={data} />
                </span>
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}

/** Atividade da rotina com passos: check da atividade inteira, duração e a lista de passos que abre e fecha. */
function RoutineRow({
  it,
  b,
  log,
  minis,
  disabled,
  onOpen,
  onToggle,
}: {
  it: CalendarItem
  b: RoutineBlock
  log: RoutineLog | null
  minis: MiniRoutine[]
  disabled: boolean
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
    <div className={cn('week-item day-list-item has-steps', isDone && 'is-done')} style={pillarStyle(it.pillar)}>
      <div className="day-list-head">
        <Checkbox checked={isDone} disabled={disabled} onChange={(v) => onToggle(v, v ? leafKeys(nodes) : [])} label={`Feito: ${b.title}`} />
        <span className="day-list-time">{it.start ?? ''}</span>
        <span className="flex min-w-0 flex-col">
          <button type="button" className="week-item-title text-left" onClick={onOpen}>
            {it.title}
          </button>
          <span className="text-[0.6875rem] text-muted">{it.origin}</span>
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
