import { Pentagram } from '@/design-system/icons/ornaments'
import { createContext, useContext, useState, type ReactNode } from 'react'
import * as Popover from '@radix-ui/react-popover'
import { Check } from 'lucide-react'
import { useUpdate } from '@/data/hooks'
import { PRIORITY_LABELS, TASK_PRIORITIES, type CalendarEvent, type Habit, type RoutineBlock, type Task, type TaskPriority } from '@/domain/entities'
import { describeHabit, frequencyOf, isFlexible, targetOf } from '@/domain/habits'
import { PILLAR_KEYS, PILLARS, pillarVar, type PillarKey } from '@/domain/pillars'
import { describeRoutine, routineFrequencyOf, routineIsFlexible, routineTargetOf } from '@/domain/routine'
import { effectiveStatus, STATUSES, STORED_STATUS_KEYS, statusVar, type StoredStatus } from '@/domain/statuses'
import { AREA_LABELS, buildRepeat, readRepeat, REPEAT_OPTIONS, type RepeatKind } from '@/domain/tasks'
import { todayISO, formatHM } from '@/lib/format'
import { cn } from '@/lib/cn'
import { DESTINATIONS } from '../inbox/inbox'
import { autoCapsuleColor, CapsuleColorField, ownCapsuleColor, useCapsuleColors } from './Capsule'
import { lateLabel, OptionsDialog, pickedOption, useTaskOptions, type OptKind } from '../options/taskOptions'

/*
 * Etiquetas que dá para tocar e trocar ali mesmo, em qualquer visualização (borda tracejada).
 * Tocar abre uma listinha (ou o calendário/relógio pequeno). O nome do item continua abrindo a mini página.
 */

type Opt<T> = { value: T; label: string; dot?: string }

const dm = (iso: string) => `${iso.slice(8)}/${iso.slice(5, 7)}`

/** Etiqueta com uma listinha de opções. */
export function PickChip<T extends string | number | boolean | null>({ label, display, value, options, onPick, style, className, editKind, tint }: { label: string; display: ReactNode; value: T; options: Opt<T>[]; onPick: (v: T) => void; style?: React.CSSProperties; className?: string; /** mostra "Editar opções…" no fim da lista */ editKind?: OptKind; /** colorida como as cápsulas: a cor escolhida, senão esta, senão a automática do texto */ tint?: string | null | true }) {
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(false)
  // a cor que ela escolheu para essa resposta (a mesma das cápsulas); etiqueta vazia (“Sem prazo”) não tem cor
  const caps = useCapsuleColors()
  const colorText = typeof display === 'string' && !className?.includes('is-empty') ? display : null
  const own = colorText ? (ownCapsuleColor(caps, colorText) ?? (tint ? (typeof tint === 'string' ? tint : autoCapsuleColor(colorText)) : undefined)) : undefined
  return (
    <>
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <button type="button" className={cn('edit-chip', className, own && 'has-own-color')} style={own ? { ...style, '--c': own } as React.CSSProperties : style} aria-label={`${label}: ${typeof display === 'string' ? display : String(value === true ? 'sim' : value ?? '')}. Trocar`} onClick={(e) => e.stopPropagation()}>
          {display}
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content className="chip-menu" role="menu" aria-label={label} align="start" sideOffset={4} collisionPadding={12} onClick={(e) => e.stopPropagation()}>
          <p className="chip-menu-title">{label}</p>
          {options.map((o) => (
            <button
              key={String(o.value)}
              type="button"
              role="menuitemradio"
              aria-checked={o.value === value}
              onClick={() => {
                setOpen(false)
                if (o.value !== value) onPick(o.value)
              }}
            >
              <span className="chip-menu-opt">
                {o.dot && <i className="chip-menu-dot" style={{ background: o.dot }} aria-hidden />}
                {o.label}
              </span>
              {o.value === value && <Check className="h-3.5 w-3.5" aria-hidden />}
            </button>
          ))}
          {editKind && (
            <button
              type="button"
              role="menuitem"
              className="chip-menu-edit"
              onClick={() => {
                setOpen(false)
                setEditing(true)
              }}
            >
              Editar opções…
            </button>
          )}
          {colorText && <CapsuleColorField text={colorText} />}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
    {editKind && editing && <OptionsDialog kind={editKind} open onOpenChange={setEditing} />}
    </>
  )
}

/** Etiqueta de data ou horário: abre o calendário (ou relógio) pequeno. */
export function InputChip({ label, display, value, type, onChange, clearable, className }: { label: string; display: ReactNode; value: string; type: 'date' | 'time'; onChange: (v: string | null) => void; clearable?: boolean; className?: string }) {
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState(value)
  return (
    <Popover.Root
      open={open}
      onOpenChange={(o) => {
        setOpen(o)
        if (o) setDraft(value)
      }}
    >
      <Popover.Trigger asChild>
        <button type="button" className={cn('edit-chip', className)} aria-label={`${label}: ${typeof display === 'string' ? display : ''}. Trocar`} onClick={(e) => e.stopPropagation()}>
          {display}
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content className="chip-menu" aria-label={label} align="start" sideOffset={4} collisionPadding={12} onClick={(e) => e.stopPropagation()}>
          <p className="chip-menu-title">{label}</p>
          <input type={type} className="input" aria-label={label} value={draft} onChange={(e) => setDraft(e.target.value)} />
          <div className="mt-2 flex gap-1.5">
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                setOpen(false)
                if (draft !== value) onChange(draft || null)
              }}
            >
              Salvar
            </button>
            {clearable && value && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setOpen(false)
                  onChange(null)
                }}
              >
                {type === 'date' ? 'Sem prazo' : 'Sem horário'}
              </button>
            )}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

const pillarOpts = (): Opt<PillarKey | null>[] => [...PILLAR_KEYS.map((k) => ({ value: k as PillarKey | null, label: PILLARS[k].name, dot: pillarVar(k) })), { value: null, label: 'Sem pilar' }]

export function PillarChip({ value, onPick }: { value: PillarKey | null | undefined; onPick: (p: PillarKey | null) => void }) {
  useTaskOptions() // nomes novos dos pilares aparecem na hora
  return (
    <PickChip
      label="Pilar"
      className={cn('is-pillar', !value && 'is-empty')}
      style={value ? ({ '--p': pillarVar(value) } as React.CSSProperties) : undefined}
      editKind="pillar"
      display={
        <>
          <i className="edit-chip-dot" aria-hidden /> {value ? PILLARS[value].name : 'Sem pilar'}
        </>
      }
      value={value ?? null}
      options={pillarOpts()}
      onPick={onPick}
    />
  )
}

/* ---------------- Tarefas ---------------- */

const PRIO_FALLBACK: Record<TaskPriority, string> = { alta: 'var(--v-status-atrasado)', media: '#c0703f', baixa: '#8a8698' }

const AREA_OPTS = DESTINATIONS.map((d) => ({ value: d.value, label: d.label }))

/**
 * Caixa de entrada: nas outras visualizações os itens dela aparecem como tarefas;
 * este contexto diz quais são da caixa, para mostrar só "Organizar" e o pilar.
 */
export const InboxChipsContext = createContext<{ ids: Set<string>; onOrganize: (id: string) => void } | null>(null)

/** Item da Caixa de entrada: Organizar e o pilar. */
export function InboxChips({ task, onOrganize, onPatch }: { task: Task; onOrganize: () => void; onPatch?: (t: Task, patch: Partial<Task>) => void }) {
  const update = useUpdate('tasks')
  return (
    <span className="edit-chips">
      <button type="button" className="edit-chip is-organize" onClick={onOrganize} aria-label={`Organizar: ${task.title}`}>
        Organizar
      </button>
      <PillarChip value={task.pillar} onPick={(p) => (onPatch ? onPatch(task, { pillar: p }) : update.mutate({ id: task.id, patch: { pillar: p } }))} />
    </span>
  )
}

/** Tarefa: pilar, status, prioridade, prazo e página. Sem `onPatch`, salva direto. */
export function TaskChips({ task, onPatch, hide = [] }: { task: Task; onPatch?: (t: Task, patch: Partial<Task>) => void; hide?: ('pillar' | 'status' | 'priority' | 'due' | 'area')[] }) {
  const update = useUpdate('tasks')
  const patch = (p: Partial<Task>) => (onPatch ? onPatch(task, p) : update.mutate({ id: task.id, patch: p }))
  const status = effectiveStatus(task, todayISO())
  const show = (k: (typeof hide)[number]) => !hide.includes(k)
  const inbox = useContext(InboxChipsContext)
  const { value: opts, save: saveOpts } = useTaskOptions()
  const stPick = pickedOption(opts, 'status', task.id, task.status)
  const prPick = pickedOption(opts, 'priority', task.id, task.priority)
  const pickFor = (kind: 'status' | 'priority', id: string | undefined) => {
    const cur = opts.picks[task.id] ?? {}
    if ((cur[kind] ?? undefined) === id) return
    saveOpts({ picks: { ...opts.picks, [task.id]: { ...cur, [kind]: id } } })
  }
  if (inbox?.ids.has(task.id)) return <InboxChips task={task} onOrganize={() => inbox.onOrganize(task.id)} />
  if (task.area === 'inbox') return <PillarChip value={task.pillar} onPick={(p) => patch({ pillar: p })} />
  return (
    <span className="edit-chips">
      {show('pillar') && <PillarChip value={task.pillar} onPick={(p) => patch({ pillar: p })} />}
      {show('status') && (
        <PickChip
          label="Status"
          className="is-status"
          style={{ '--c': stPick && status !== 'atrasado' ? stPick.color : statusVar(status) } as React.CSSProperties}
          display={status === 'atrasado' ? lateLabel(opts) : (stPick?.label ?? STATUSES[task.status].label)}
          value={stPick ? `c:${stPick.id}` : task.status}
          options={[...STORED_STATUS_KEYS.map((k) => ({ value: k as string, label: STATUSES[k].label, dot: statusVar(k) })), ...opts.customStatus.map((c) => ({ value: `c:${c.id}`, label: c.label, dot: c.color }))]}
          editKind="status"
          onPick={(v) => {
            const custom = v.startsWith('c:') ? opts.customStatus.find((c) => `c:${c.id}` === v) : undefined
            const s = (custom?.base ?? v) as StoredStatus
            pickFor('status', custom?.id)
            if (s !== task.status) patch({ status: s, completedAt: s === 'concluido' ? new Date().toISOString() : null })
          }}
        />
      )}
      {show('priority') && (
        <PickChip
          label="Prioridade"
          display={prPick?.label ?? (task.priority ? PRIORITY_LABELS[task.priority] : 'Prioridade')}
          value={prPick ? `c:${prPick.id}` : (task.priority ?? null)}
          options={[...TASK_PRIORITIES.map((p) => ({ value: p as string | null, label: PRIORITY_LABELS[p], dot: `var(--v-prio-${p}, ${PRIO_FALLBACK[p]})` })), ...opts.customPrio.map((c) => ({ value: `c:${c.id}` as string | null, label: c.label, dot: c.color })), { value: null, label: 'Sem prioridade' }]}
          editKind="priority"
          onPick={(v) => {
            const custom = v?.startsWith('c:') ? opts.customPrio.find((c) => `c:${c.id}` === v) : undefined
            const p = (custom?.base ?? v) as TaskPriority | null
            pickFor('priority', custom?.id)
            if (p !== (task.priority ?? null)) patch({ priority: p })
          }}
          style={prPick ? ({ '--c': prPick.color } as React.CSSProperties) : undefined}
          className={cn(!task.priority && 'is-empty', prPick ? 'is-prio-custom' : task.priority && `is-prio-${task.priority}`)}
        />
      )}
      {show('due') && (
        <InputChip
          label="Prazo"
          type="date"
          clearable
          value={task.dueDate ?? ''}
          display={task.dueDate ? dm(task.dueDate) : 'Sem prazo'}
          className={cn(!task.dueDate && 'is-empty', status === 'atrasado' && 'is-late')}
          onChange={(d) => patch({ dueDate: d, ...(d ? {} : { recurrence: null, dueTime: null }) })}
        />
      )}
      {show('area') && <PickChip label="Página" display={AREA_LABELS[task.area]} value={task.area} options={AREA_OPTS} onPick={(a) => patch({ area: a })} />}
    </span>
  )
}

/* ---------------- Compromissos ---------------- */

/** Compromisso: pilar, data, horário e repetição. */
export function EventChips({ event }: { event: CalendarEvent }) {
  const update = useUpdate('events')
  const patch = (p: Partial<CalendarEvent>) => update.mutate({ id: event.id, patch: p })
  const rep = readRepeat(event.recurrence, event.date)
  return (
    <span className="edit-chips">
      <PillarChip value={event.pillar} onPick={(p) => patch({ pillar: p })} />
      <InputChip label="Data" type="date" value={event.date} display={dm(event.date)} onChange={(d) => d && patch({ date: d })} />
      <InputChip
        label="Horário"
        type="time"
        clearable
        value={event.startTime ?? ''}
        display={event.startTime ? `${formatHM(event.startTime)}${event.endTime ? `–${formatHM(event.endTime)}` : ''}` : 'Sem horário'}
        className={cn(!event.startTime && 'is-empty')}
        onChange={(t) => patch({ startTime: t, allDay: !t, ...(t ? {} : { endTime: null }) })}
      />
      <PickChip<RepeatKind>
        label="Repetição"
        display={REPEAT_OPTIONS.find((o) => o.value === rep.kind)!.label}
        value={rep.kind}
        options={REPEAT_OPTIONS}
        onPick={(k) => patch({ recurrence: buildRepeat(k, k === 'semanal' ? rep.weekdays : []) })}
      />
    </span>
  )
}

/* ---------------- Rotina ---------------- */

const FREQ_OPTS: Opt<'diario' | 'semanal' | 'mensal'>[] = [
  { value: 'diario', label: 'Todo dia' },
  { value: 'semanal', label: 'Semanal' },
  { value: 'mensal', label: 'Mensal' },
]

/** Atividade da rotina: pilar, horário, frequência e se é espiritual. */
export function RoutineChips({ block }: { block: RoutineBlock }) {
  const update = useUpdate('routine_blocks')
  const patch = (p: Partial<RoutineBlock>) => update.mutate({ id: block.id, patch: p })
  const freq = routineFrequencyOf(block)
  return (
    <span className="edit-chips">
      <PillarChip value={block.pillar} onPick={(p) => patch({ pillar: p })} />
      <InputChip
        label="Horário"
        type="time"
        clearable
        value={block.startTime ?? ''}
        display={block.startTime ?? 'Sem horário'}
        className={cn(!block.startTime && 'is-empty')}
        onChange={(t) => patch({ startTime: t, ...(t ? {} : { endTime: null }) })}
      />
      {!block.onlyDate && (
        <PickChip
          label="Frequência"
          display={describeRoutine(block)}
          value={freq}
          options={FREQ_OPTS}
          onPick={(f) =>
            patch(
              f === 'diario'
                ? { frequency: 'diario', weekdays: [], monthDays: [], target: null }
                : f === 'semanal'
                  ? { frequency: 'semanal', monthDays: [], target: block.weekdays.length ? null : (block.target ?? 3) }
                  : { frequency: 'mensal', weekdays: [], monthDays: [], target: block.target ?? 1 },
            )
          }
        />
      )}
      {routineIsFlexible(block) && (
        <PickChip
          label={freq === 'mensal' ? 'Vezes no mês' : 'Vezes na semana'}
          display={`Meta: ${routineTargetOf(block)}×/${freq === 'mensal' ? 'mês' : 'sem'}`}
          value={routineTargetOf(block)}
          options={Array.from({ length: freq === 'mensal' ? 10 : 7 }, (_, i) => ({ value: i + 1, label: `${i + 1} ${i ? 'vezes' : 'vez'}` }))}
          onPick={(n) => patch({ target: n })}
        />
      )}
      <PickChip
        label="Espiritual"
        display={block.spiritual ? <>
            <Pentagram className="h-3.5 w-3.5" />
            <span className="sr-only">espiritual</span>
          </> : 'não espiritual'}
        className={cn(!block.spiritual && 'is-empty')}
        value={block.spiritual}
        options={[
          { value: true, label: 'Sim, é espiritual' },
          { value: false, label: 'Não' },
        ]}
        onPick={(v) => patch({ spiritual: v })}
      />
    </span>
  )
}

/* ---------------- Hábitos ---------------- */

/** Hábito: pilar, frequência e meta. */
export function HabitChips({ habit }: { habit: Habit }) {
  const update = useUpdate('habits')
  const patch = (p: Partial<Habit>) => update.mutate({ id: habit.id, patch: p })
  const freq = frequencyOf(habit)
  return (
    <span className="edit-chips">
      <PillarChip value={habit.pillar} onPick={(p) => patch({ pillar: p })} />
      <PickChip
        label="Frequência"
        display={describeHabit(habit)}
        value={freq}
        options={FREQ_OPTS}
        onPick={(f) =>
          patch(
            f === 'diario'
              ? { frequency: 'diario', weekdays: [], target: null }
              : f === 'semanal'
                ? { frequency: 'semanal', target: habit.weekdays.length ? null : (habit.target ?? 3) }
                : { frequency: 'mensal', weekdays: [], target: habit.target ?? 1 },
          )
        }
      />
      {isFlexible(habit) && (
        <PickChip
          label={freq === 'mensal' ? 'Vezes no mês' : 'Vezes na semana'}
          display={`Meta: ${targetOf(habit)}×/${freq === 'mensal' ? 'mês' : 'sem'}`}
          value={targetOf(habit)}
          options={Array.from({ length: freq === 'mensal' ? 10 : 7 }, (_, i) => ({ value: i + 1, label: `${i + 1} ${i ? 'vezes' : 'vez'}` }))}
          onPick={(n) => patch({ target: n })}
        />
      )}
    </span>
  )
}

/* ---------------- Qualquer item do Calendário ---------------- */

export type ItemLists = { events: CalendarEvent[]; tasks: Task[]; routine: RoutineBlock[]; habits: Habit[] }

/** As etiquetas certas para um item do Calendário (compromisso, tarefa, rotina ou hábito). */
export function ItemChips({ kind, id, data }: { kind: 'event' | 'task' | 'routine' | 'habit' | 'workout' | 'meal' | 'shop' | 'visit' | 'care' | 'spirit' | 'fav' | 'plan' | 'central'; id: string; data: ItemLists }) {
  if (kind === 'workout' || kind === 'meal' || kind === 'shop' || kind === 'visit' || kind === 'care' || kind === 'spirit' || kind === 'fav' || kind === 'plan' || kind === 'central') return null
  if (kind === 'event') {
    const e = data.events.find((x) => x.id === id)
    return e ? <EventChips event={e} /> : null
  }
  if (kind === 'task') {
    const t = data.tasks.find((x) => x.id === id)
    return t ? <TaskChips task={t} /> : null
  }
  if (kind === 'routine') {
    const b = data.routine.find((x) => x.id === id)
    return b ? <RoutineChips block={b} /> : null
  }
  const h = data.habits.find((x) => x.id === id)
  return h ? <HabitChips habit={h} /> : null
}
