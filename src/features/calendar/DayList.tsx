import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { formatHM } from '@/lib/format'
import { CalendarHeart, Heart, NotebookPen, MoonStar, Stethoscope, CalendarDays, ChevronDown, Dumbbell, GripVertical, ListChecks, MapPin, Play, Repeat, ShoppingBasket, Sun, Utensils } from 'lucide-react'
import { toast } from '@/design-system/components/Toaster'
import { useCollection } from '@/data/hooks'
import { Checkbox } from '@/design-system/components'
import { isLinkedKind, type CalendarData, type CalendarItem } from '@/domain/calendar'
import { canMoveInDay, groupDay, moveInDay, nowMarks, stepInDay, type DayMove, type DaySlot } from '@/domain/day-order'
import { periodsOn } from '@/domain/practices'
import { useDayPeriods } from './useDayPeriods'
import { DragHandle } from '../common/Reorder'
import type { DayPeriod, MiniRoutine, RoutineBlock, RoutineLog } from '@/domain/entities'
import { durationLabel, leafKeys, routineMinutes, stepTree, toggleStep, type StepNode } from '@/domain/mini-routines'
import { useToggleRoutine } from '@/domain/day'
import { cn } from '@/lib/cn'
import { leafCount, leafDoneCount, StepsChecklist } from '../routine/StepsChecklist'
import { itemStyle, nowMinutes, pillarStyle } from './shared'
import { ItemPencil } from './ItemPencil'
import { DayBox } from '../routine/RoutineDay'
import { startWorkout } from '../health/runStore'
import { Link } from '@tanstack/react-router'
import { useJournalRoutineLink } from '../journal/routine'

/** Passos feitos num dia: com a atividade marcada inteira, todos. */
export function stepsDoneOf(log: RoutineLog | null | undefined, nodes: StepNode[]) {
  if (log?.done) return leafKeys(nodes)
  return log?.stepsDone ?? []
}

/**
 * O dia em lista, dividido em Manhã, Tarde, Noite e Sem horário, com check.
 * Hoje: a linha do "agora", o que está acontecendo com um anel e o que já passou mais apagado.
 * O que não tem horário dá para segurar pelo ⋮⋮ e levar para outro período (ou mudar a ordem).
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
  const periods = useDayPeriods()
  // o turno escolhido para este dia da semana (Montar a rotina) passa na frente do turno de sempre
  const chosen = { ...periods, items: periodsOn(periods.items, date, data.routine) }
  const drag = useDayDrag(items, chosen.items, chosen.after, (m) => chosen.apply(m, data))
  const groups = groupDay(items, chosen.items, drag.active, chosen.after)
  const journalLink = useJournalRoutineLink()
  const blockOf = (it: CalendarItem) => (it.kind === 'routine' ? data.routine.find((b) => b.id === it.id) : undefined)
  const logOf = (b: RoutineBlock) => data.routineLogs.find((l) => l.routineBlockId === b.id && l.date === date) ?? null
  const now = useNow(date === today)
  const marks = now == null ? null : nowMarks(items, now)
  const nowLine = now == null ? null : (
    <p className="day-now" key="agora">
      agora · {String(Math.floor(now / 60)).padStart(2, '0')}:{String(now % 60).padStart(2, '0')}
    </p>
  )

  if (!items.some((i) => i.kind !== 'habit')) return <p className="m-0 text-sm text-muted">Nada neste dia.</p>

  const row = (it: CalendarItem) => {
    const b = blockOf(it)
    const conflict = conflictWith.has(it.key) ? <ConflictTag others={conflictWith.get(it.key)} /> : null
    const movable = canMoveInDay(it)
    // com horário a atividade segue o relógio: a alça fica igual (como na página principal) e só explica
    const handle = movable ? <DragHandle {...drag.handleProps(it)} /> : <FixedHandle title={it.title} timed={!!it.start || (it.kind !== 'plan' && it.kind !== 'fav' && it.kind !== 'central')} />
    const cls = cn(marks?.past.has(it.key) && 'is-past', marks?.current.has(it.key) && 'is-now', drag.rowClass(it.key))
    const at: Record<string, string> = { 'data-move-key': it.key }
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
          handle={handle}
          className={cls}
          rowAttrs={at}
          date={date}
          onOpen={() => onOpenItem(it, date)}
          onToggle={(done, stepsDone) => toggleRoutine(b.id, date, logOf(b)?.id ?? null, done, stepsDone)}
        />
      )
    }
    return (
      <div key={it.key} {...at} className={cn('week-item day-list-item rt-item', it.done && 'is-done', conflictWith.has(it.key) && 'is-conflict', cls)} style={itemStyle(it)}>
        {handle}
        <Lead it={it} />
        {it.checkable ? <Checkbox checked={it.done} onChange={(v) => onToggle(it, date, v)} label={`Concluir: ${it.title}`} /> : <span className="week-item-dot" aria-hidden="true" />}
        <span className="day-list-line">
          <button type="button" className="week-item-title text-left" onClick={() => onOpenItem(it, date)}>
            {it.title}
          </button>
          <span className="day-list-meta">{metaOf(it)}</span>
          <ModuleTag b={b} />
          {conflict}
        </span>
        {marks?.current.has(it.key) && <span className="text-xs font-semibold text-strong">agora</span>}
        {it.kind === 'workout' && !it.done && date === today && (
          <button type="button" className="day-start" aria-label={`Iniciar treino: ${it.title}`} onClick={() => startWorkout(it.id, today)}>
            <Play className="h-3.5 w-3.5" aria-hidden /> Iniciar
          </button>
        )}
        {b && journalLink(b.id) && (
          <Link to={journalLink(b.id) as never} search={(journalLink(b.id)!.endsWith('/dia') ? { d: date } : {}) as never} className="day-start" aria-label={`Abrir: ${it.title}`}>
            Abrir
          </Link>
        )}
        {it.kind !== 'workout' && !isLinkedKind(it.kind) && <ItemPencil item={it} date={date} />}
      </div>
    )
  }

  const box = (g: (typeof groups)[number]) => (
    <DayBox key={g.slot} slot={g.slot} label={g.label} className={cn(drag.over === g.slot && 'is-drop')} data-slot={g.slot} note={`${g.items.length} ${g.items.length === 1 ? 'coisa' : 'coisas'}`}>
      <div className="flex flex-col">
        {g.items.flatMap((it) => [it.key === marks?.before ? nowLine : null, row(it), it.key === marks?.after ? nowLine : null])}
        {drag.active && !g.items.length && <div className="day-dropzone">solte aqui</div>}
      </div>
    </DayBox>
  )
  // de um lado o que tem horário (Manhã, Tarde e Noite), do outro o que é sem horário (28/12)
  return (
    <div className="rd-split" ref={drag.ref}>
      {groups.some((g) => g.slot !== 'sem') && (
        <div className="rd-col" role="group" aria-label="Com horário">
          {groups.filter((g) => g.slot !== 'sem').map(box)}
        </div>
      )}
      {groups.some((g) => g.slot === 'sem') && (
        <div className="rd-col" role="group" aria-label="Sem horário marcado">
          {groups.filter((g) => g.slot === 'sem').map(box)}
        </div>
      )}
    </div>
  )
}

const KIND_ICON: Record<CalendarItem['kind'], typeof Sun> = { event: CalendarDays, task: ListChecks, routine: Sun, habit: Repeat, workout: Dumbbell, meal: Utensils, shop: ShoppingBasket, visit: MapPin, care: Stethoscope, spirit: MoonStar, fav: Heart, plan: NotebookPen, central: CalendarHeart }

/** O começo da linha, como na prévia: a hora e o quadradinho com o desenho, na cor da atividade. */
function Lead({ it }: { it: CalendarItem }) {
  const Ic = KIND_ICON[it.kind]
  return (
    <>
      <time className="rd-t">{it.start ? formatHM(it.start) : ''}</time>
      <span className="rd-e" aria-hidden>
        <Ic />
      </span>
    </>
  )
}

/** As informações curtas embaixo do nome: até que horas e de onde veio. */
function metaOf(it: CalendarItem) {
  return [it.start ? (it.end ? `até ${formatHM(it.end)}` : null) : null, it.origin].filter(Boolean).join(' · ')
}

/** A alça das atividades com horário: igual às outras, mas só explica que elas seguem o relógio. */
function FixedHandle({ title, timed }: { title: string; timed: boolean }) {
  const why = timed ? 'As atividades com horário seguem o relógio. Para mudar, troque o horário em Editar.' : 'Esta tarefa não tem horário e fica no fim da lista.'
  return (
    <button type="button" className="drag-handle" aria-label={timed ? `${title}: tem horário, segue o relógio` : `${title}: sem horário, fica no fim`} title={why} onClick={() => toast({ message: why })}>
      <GripVertical aria-hidden />
    </button>
  )
}

/** Os hábitos do dia, como pílulas com check (no quadro do lado da Diária). */
export function DayHabits({ items, date, today, onToggle, onOpenItem }: { items: CalendarItem[]; date: string; today: string; onToggle: (item: CalendarItem, date: string, done: boolean) => void; onOpenItem: (item: CalendarItem, date: string) => void }) {
  const habits = items.filter((i) => i.kind === 'habit')
  if (!habits.length) return <p className="m-0 text-sm text-muted">Nenhum hábito neste dia.</p>
  return (
    <div className="flex flex-wrap gap-1.5">
      {habits.map((h) => (
        <span key={h.key} className={cn('habit-pill', h.done && 'is-done')} style={pillarStyle(h.pillar)} title={h.origin}>
          <Checkbox checked={h.done} disabled={date > today} onChange={(v) => onToggle(h, date, v)} label={`Concluir: ${h.title}`} />
          <button type="button" className="habit-pill-name" onClick={() => onOpenItem(h, date)}>
            {h.title}
          </button>
          <ItemPencil item={h} date={date} />
        </span>
      ))}
    </div>
  )
}

/** A hora de agora, que anda de minuto em minuto (só quando é hoje). */
function useNow(on: boolean) {
  const [now, setNow] = useState(() => nowMinutes())
  useEffect(() => {
    if (!on) return
    setNow(nowMinutes())
    const t = window.setInterval(() => setNow(nowMinutes()), 30_000)
    return () => window.clearInterval(t)
  }, [on])
  return on ? now : null
}

/** Segurar pelo ⋮⋮ e levar para outro período ou outro lugar; no teclado, ↑ ↓ (passa de um período para o outro nas pontas). */
function useDayDrag(items: CalendarItem[], chosen: Record<string, DayPeriod>, after: Record<string, string>, apply: (m: DayMove) => void) {
  const ref = useRef<HTMLDivElement | null>(null)
  const [drag, setDrag] = useState<{ key: string; slot: DaySlot | null; index: number; mark: { key: string; side: 'before' | 'after' } | null } | null>(null)

  const dropAt = (x: number, y: number, key: string) => {
    const sections = Array.from(ref.current?.querySelectorAll<HTMLElement>('section[data-slot]') ?? [])
    if (!sections.length) return null
    // o período debaixo do dedo (ou o mais perto)
    const dist = (el: HTMLElement) => {
      const r = el.getBoundingClientRect()
      return (y < r.top ? r.top - y : y > r.bottom ? y - r.bottom : 0) + (x < r.left ? r.left - x : x > r.right ? x - r.right : 0)
    }
    const sec = sections.reduce((a, b) => (dist(b) < dist(a) ? b : a))
    const slot = sec.dataset.slot as DaySlot
    const rows = Array.from(sec.querySelectorAll<HTMLElement>('[data-move-key]')).filter((el) => el.dataset.moveKey !== key)
    const i = rows.findIndex((el) => {
      const r = el.getBoundingClientRect()
      return y < r.top + r.height / 2
    })
    if (i >= 0) return { slot, index: i, mark: { key: rows[i]!.dataset.moveKey!, side: 'before' as const } }
    const last = rows[rows.length - 1]
    return { slot, index: rows.length, mark: last ? { key: last.dataset.moveKey!, side: 'after' as const } : null }
  }

  const handleProps = (it: CalendarItem) => ({
    label: `Mudar a ordem ou o período: ${it.title}`,
    onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
      if (e.button !== 0) return
      e.preventDefault()
      e.currentTarget.setPointerCapture(e.pointerId)
      setDrag({ key: it.key, slot: null, index: 0, mark: null })
    },
    onPointerMove: (e: PointerEvent<HTMLButtonElement>) => {
      if (drag?.key !== it.key) return
      const at = dropAt(e.clientX, e.clientY, it.key)
      if (at && (at.slot !== drag.slot || at.index !== drag.index || at.mark?.key !== drag.mark?.key || at.mark?.side !== drag.mark?.side)) setDrag({ key: it.key, ...at })
    },
    onPointerUp: () => {
      if (drag?.key !== it.key) return
      setDrag(null)
      if (!drag.slot) return
      const m = moveInDay(groupDay(items, chosen, true, after), it.key, drag.slot, drag.index, after)
      if (m) apply(m)
    },
    onPointerCancel: () => setDrag(null),
    onKeyDown: (e: KeyboardEvent<HTMLButtonElement>) => {
      if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return
      e.preventDefault()
      const all = groupDay(items, chosen, true, after)
      const to = stepInDay(all, it.key, e.key === 'ArrowUp' ? -1 : 1)
      const m = to && moveInDay(all, it.key, to.slot, to.index, after)
      if (!m) return
      apply(m)
      // o ⋮⋮ continua com o foco, mesmo indo para outro período
      requestAnimationFrame(() => ref.current?.querySelector<HTMLElement>(`[data-move-key="${CSS.escape(it.key)}"] .drag-handle`)?.focus())
    },
  })

  const rowClass = (key: string) => cn(drag?.key === key && 'is-dragging', drag?.slot && drag.mark?.key === key && (drag.mark.side === 'before' ? 'drop-before' : 'drop-after'))
  return { ref, handleProps, rowClass, active: !!drag, over: drag?.slot ?? null }
}

/** Etiqueta de onde a atividade vem, quando é da Casa ou da Beleza (elas aparecem aqui, mas não no bloco Rotina da página inicial). */
function ModuleTag({ b }: { b?: RoutineBlock }) {
  const label = b?.houseTaskId ? 'Casa' : b?.beautyTaskId ? 'Beleza' : null
  if (!label) return null
  return <span className={cn('day-tag module-tag', label === 'Casa' ? 'is-casa' : 'is-beleza')}>{label}</span>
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
  handle,
  className,
  rowAttrs,
  date,
  onOpen,
  onToggle,
}: {
  it: CalendarItem
  b: RoutineBlock
  log: RoutineLog | null
  minis: MiniRoutine[]
  disabled: boolean
  conflict: ReactNode
  handle?: ReactNode
  className?: string
  rowAttrs?: Record<string, string>
  date: string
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
    <div {...rowAttrs} className={cn('week-item day-list-item rt-item has-steps', isDone && 'is-done', conflict && 'is-conflict', className)} style={itemStyle(it)}>
      <div className="day-list-head">
        {handle}
        <Lead it={it} />
        <Checkbox checked={isDone} disabled={disabled} onChange={(v) => onToggle(v, v ? leafKeys(nodes) : [])} label={`Feito: ${b.title}`} />
        <span className="day-list-line day-list-main">
          <button type="button" className="week-item-title text-left" onClick={onOpen}>
            {it.title}
          </button>
          <span className="day-list-meta">{metaOf(it)}</span>
          <ModuleTag b={b} />
          {conflict}
        </span>
        <span className="ml-auto flex shrink-0 items-center gap-1.5">
          {dur && <span className="dur-chip">{dur}</span>}
          {total > 0 && (
            <button type="button" className="step-toggle" aria-expanded={open} aria-label={`${open ? 'Fechar' : 'Ver'} os passos de ${b.title}`} onClick={() => setOpen(!open)}>
              {leafDoneCount(nodes, done)} de {total}
              <ChevronDown className={cn('h-3.5 w-3.5 transition-transform', open && 'rotate-180')} aria-hidden />
            </button>
          )}
          <ItemPencil item={it} date={date} />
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
