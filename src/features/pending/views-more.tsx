import { useMemo, useState } from 'react'
import { X } from 'lucide-react'
import { Checkbox } from '@/design-system/components'
import { calendarItemsOn } from '@/domain/calendar'
import { useCalendarData, useToggleEvent } from '@/domain/calendar-hooks'
import { QUADRANTS, quadrantOf, type Quadrant } from '@/domain/catalog'
import type { Task } from '@/domain/entities'
import { PILLAR_KEYS, PILLARS, pillarVar, type PillarKey } from '@/domain/pillars'
import { STATUSES } from '@/domain/statuses'
import { dayLabel, isLate, taskDoneOn, taskOccursOn } from '@/domain/tasks'
import { addDaysISO } from '@/lib/format'
import { cn } from '@/lib/cn'
import { TaskChips } from '../common/EditChips'
import { pillarStyle } from '../calendar/shared'
import { Nav } from '../habits/views'
import { Columns, PriorityBadge, shortDate, TaskCard, taskMeta, uniqueEntries, type PendingViewProps } from './views'
import type { CalendarItem } from '@/domain/calendar'
import { ItemPencil, TaskPencil } from '../calendar/ItemPencil'
import { usePeek } from '../item/peek'

const Empty = ({ text = 'Nada por aqui com esses filtros.' }: { text?: string }) => <p className="m-0 py-6 text-center text-sm text-muted">{text}</p>
const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [])
const record = (v: unknown): Record<string, string> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, string>) : {})

/* ---------------- Matriz importante × urgente ---------------- */

export function MatrixView({ groups, today, onOpen, onPatch, options, setOptions }: PendingViewProps) {
  const list = uniqueEntries(groups).filter((e) => !e.done && !STATUSES[e.task.status].closed)
  const chosen = record(options.quadrants)
  const [over, setOver] = useState<Quadrant | null>(null)
  const move = (t: Task, q: Quadrant) => {
    // guarda só o que foi mudado à mão; voltar ao automático apaga a escolha
    const next = { ...chosen }
    delete next[t.id]
    const auto = quadrantOf(t, today)
    if (q !== auto) next[t.id] = q
    setOptions({ quadrants: next })
  }
  if (!list.length) return <Empty />
  return (
    <>
      <div className="matrix" aria-label="Matriz importante × urgente">
        <span className="matrix-axis matrix-axis-top" aria-hidden="true">
          <span>Urgente</span>
          <span>Sem pressa</span>
        </span>
        {(['q1', 'q2', 'q3', 'q4'] as const).map((key) => {
          const q = QUADRANTS.find((x) => x.key === key)!
          const entries = list.filter((e) => quadrantOf(e.task, today, chosen) === key)
          return (
            <section
              key={key}
              className={cn('matrix-q', `is-${key}`, over === key && 'is-over')}
              aria-label={`${q.label}: ${q.hint}`}
              onDragOver={(ev) => {
                ev.preventDefault()
                setOver(key)
              }}
              onDragLeave={() => setOver((o) => (o === key ? null : o))}
              onDrop={(ev) => {
                ev.preventDefault()
                setOver(null)
                const t = list.find((x) => x.task.id === ev.dataTransfer.getData('text/plain'))?.task
                if (t) move(t, key)
              }}
            >
              <header className="flex items-baseline justify-between gap-2">
                <span>
                  <b className="font-display text-lg">{q.label}</b> <span className="text-xs text-muted">{q.hint}</span>
                </span>
                <span className="text-xs font-bold tabular-nums text-muted">{entries.length}</span>
              </header>
              {entries.map((e) => (
                <TaskCard
                  key={e.task.id}
                  e={e}
                  today={today}
                  onOpen={onOpen}
                  onPatch={onPatch}
                  draggable
                  extra={
                    <select className="cell-select self-start text-xs" aria-label={`Mover “${e.task.title}” para`} value={key} onChange={(ev) => move(e.task, ev.target.value as Quadrant)}>
                      {QUADRANTS.map((x) => (
                        <option key={x.key} value={x.key}>
                          {x.label}
                        </option>
                      ))}
                    </select>
                  }
                />
              ))}
            </section>
          )
        })}
      </div>
      <p className="m-0 text-xs text-muted">
        Sozinha, a matriz considera <b>importante</b> a prioridade Alta e <b>urgente</b> o que está atrasado ou vence até amanhã. Arraste um card (ou use a lista no card) para mudar de quadro: a
        escolha fica guardada.
      </p>
    </>
  )
}

/* ---------------- Foco do dia ---------------- */

export function FocusView({ tasks, logs, today, onToggle, onOpen, onPatch, options, setOptions }: PendingViewProps) {
  const saved = (options.focus ?? {}) as { date?: string; ids?: unknown }
  const ids = useMemo(() => (saved.date === today ? strings(saved.ids) : []), [saved.date, saved.ids, today])
  const [showRest, setShowRest] = useState(false)
  const [picking, setPicking] = useState(false)
  const open = useMemo(
    () =>
      tasks
        .filter((t) => t.area !== 'inbox' && t.status !== 'cancelado' && (!STATUSES[t.status].closed || ids.includes(t.id)))
        .map((t) => ({ t, rank: isLate(t, today) ? 0 : taskOccursOn(t, today) ? 1 : t.dueDate ? 2 : 3 }))
        .sort((a, b) => a.rank - b.rank || (a.t.dueDate ?? '9').localeCompare(b.t.dueDate ?? '9'))
        .map((x) => x.t),
    [tasks, today, ids],
  )
  const focus = ids.map((id) => open.find((t) => t.id === id)).filter((t): t is Task => !!t)
  const rest = open.filter((t) => !ids.includes(t.id))
  const save = (next: string[]) => setOptions({ focus: { date: today, ids: next } })
  const choosing = picking || focus.length === 0

  return (
    <div className="flex flex-col gap-4">
      <ol className="focus-list" aria-label="As 3 coisas mais importantes de hoje">
        {[0, 1, 2].map((i) => {
          const t = focus[i]
          return (
            <li
              key={i}
              className={cn('focus-slot', !t && 'is-empty', t && i === 0 && 'is-top', t && taskDoneOn(t, today, logs) && 'is-done')}
              style={t ? (i === 0 && !t.pillar ? ({ '--p': 'var(--v-brand)' } as React.CSSProperties) : pillarStyle(t.pillar)) : undefined}
            >
              <span className="focus-num" aria-hidden="true">
                {i + 1}
              </span>
              {t ? (
                <>
                  <Checkbox checked={taskDoneOn(t, today, logs)} onChange={(v) => onToggle(t, today, v)} label={`Concluir: ${t.title}`} />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <button type="button" className="pend-title text-left" onClick={() => onOpen(t)}>
                      {t.title}
                    </button>
                    <TaskPencil task={t} />
                    <span className="text-xs text-muted">{taskMeta(t, t.dueDate ?? null, today)}</span>
                    <TaskChips task={t} onPatch={onPatch} />
                  </span>
                  <button type="button" className="icon-btn" aria-label={`Tirar do foco: ${t.title}`} onClick={() => save(ids.filter((x) => x !== t.id))}>
                    <X className="h-4 w-4" />
                  </button>
                </>
              ) : (
                <span className="text-sm text-muted">Escolha uma pendência abaixo.</span>
              )}
            </li>
          )
        })}
      </ol>

      {choosing && focus.length < 3 ? (
        <section aria-label="Escolher o foco">
          <h3 className="mb-1 mt-0 text-sm font-bold">Escolha até 3 para hoje</h3>
          {rest.length === 0 ? (
            <Empty text="Nenhuma pendência aberta." />
          ) : (
            <ul className="m-0 flex list-none flex-col gap-1 p-0">
              {rest.slice(0, 30).map((t) => (
                <li key={t.id} className="agenda-item" style={pillarStyle(t.pillar)}>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => save([...ids, t.id])}>
                    Escolher
                  </button>
                  <span className="flex min-w-0 flex-col">
                    <b className="text-sm font-semibold">{t.title}</b>
                    <span className="text-[0.6875rem] text-muted">
                      {isLate(t, today) ? `atrasada desde ${shortDate(t.dueDate!)}` : taskMeta(t, t.dueDate ?? null, today)}
                    </span>
                  </span>
                  <PriorityBadge priority={t.priority} />
                </li>
              ))}
            </ul>
          )}
          {focus.length > 0 && (
            <button type="button" className="btn btn-ghost btn-sm mt-2" onClick={() => setPicking(false)}>
              Pronto
            </button>
          )}
        </section>
      ) : (
        <div className="flex flex-wrap gap-2">
          {focus.length < 3 && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setPicking(true)}>
              Escolher mais
            </button>
          )}
          <button type="button" className="btn btn-ghost btn-sm" aria-expanded={showRest} onClick={() => setShowRest((v) => !v)}>
            {showRest ? 'Esconder o resto' : `Ver o resto (${rest.length})`}
          </button>
        </div>
      )}
      {showRest && !choosing && (
        <ul className="m-0 flex list-none flex-col gap-1 p-0 opacity-80">
          {rest.map((t) => (
            <li key={t.id} className="agenda-item" style={pillarStyle(t.pillar)}>
              <button type="button" className="pend-title text-left" onClick={() => onOpen(t)}>
                {t.title}
              </button>
              <TaskPencil task={t} />
            </li>
          ))}
        </ul>
      )}
      <p className="m-0 text-xs text-muted">O foco vale só para hoje: amanhã você escolhe de novo. O resto continua nas outras visualizações.</p>
    </div>
  )
}

/* ---------------- Diário de bolinhas ---------------- */

export function BulletView({ tasks, logs, today, onToggle, onOpen, onPatch }: PendingViewProps) {
  const [date, setDate] = useState(today)
  const { data } = useCalendarData()
  const toggleEvent = useToggleEvent()
  const peek = usePeek((st) => st.open)
  const live = tasks.filter((t) => t.area !== 'inbox' && t.status !== 'cancelado')
  const dayTasks = live.filter((t) => taskOccursOn(t, date) && !(date === today && isLate(t, today)))
  // o que venceu antes e ainda não foi feito "passa" para hoje
  const moved = date === today ? live.filter((t) => isLate(t, today)) : []
  const events = calendarItemsOn({ ...data, tasks: [], routine: [], habits: [] }, date, null)
  type Line = { key: string; sym: string; symLabel: string; title: string; meta: string; done: boolean; open: () => void; toggle: () => void; pillar: PillarKey | null; task?: Task; event?: CalendarItem }
  const lines: Line[] = [
    ...moved.map((t) => ({
      key: `m-${t.id}`,
      sym: '>',
      symLabel: 'passou de outro dia',
      title: t.title,
      meta: `venceu ${shortDate(t.dueDate!)}`,
      done: false,
      open: () => onOpen(t),
      toggle: () => onToggle(t, t.dueDate!, true),
      pillar: t.pillar ?? null,
      task: t,
    })),
    ...dayTasks.map((t) => {
      const done = taskDoneOn(t, date, logs)
      return { key: `t-${t.id}`, sym: done ? '×' : '•', symLabel: done ? 'tarefa feita' : 'tarefa', title: t.title, meta: taskMeta(t, date, today), done, open: () => onOpen(t), toggle: () => onToggle(t, date, !done), pillar: t.pillar ?? null, task: t }
    }),
    ...events.map((e) => ({
      key: `e-${e.id}`,
      sym: '○',
      symLabel: e.done ? 'compromisso feito' : 'compromisso',
      title: e.title,
      meta: [e.start, e.origin].filter(Boolean).join(' · '),
      done: e.done,
      open: () => peek({ tipo: 'compromisso', id: e.id, data: date }),
      toggle: () => toggleEvent(e.id, date, e.logId, !e.done),
      pillar: e.pillar,
      event: e,
    })),
  ]
  return (
    <div className="flex flex-col gap-3">
      <Nav
        label={dayLabel(date, today)}
        onPrev={() => setDate(addDaysISO(date, -1))}
        onNext={() => setDate(addDaysISO(date, 1))}
        prevLabel="Dia anterior"
        nextLabel="Próximo dia"
        extra={
          date !== today && (
            <button type="button" className="btn btn-secondary btn-sm ml-auto" onClick={() => setDate(today)}>
              Hoje
            </button>
          )
        }
      />
      <p className="m-0 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted" aria-label="Legenda">
        <span>
          <b className="bj-sym-inline">•</b> tarefa
        </span>
        <span>
          <b className="bj-sym-inline">×</b> feita
        </span>
        <span>
          <b className="bj-sym-inline">○</b> compromisso
        </span>
        <span>
          <b className="bj-sym-inline">&gt;</b> passou de outro dia
        </span>
      </p>
      {lines.length === 0 ? (
        <Empty text="Página em branco neste dia." />
      ) : (
        <ul className="bj" aria-label={`Diário de ${dayLabel(date, today)}`}>
          {lines.map((l) => (
            <li key={l.key} className={cn('bj-line', l.done && 'is-done', !l.pillar && 'no-pillar')} style={pillarStyle(l.pillar)}>
              <button type="button" className="bj-sym" aria-label={`${l.symLabel}: ${l.done ? 'desmarcar' : 'marcar como feito'} “${l.title}”`} onClick={l.toggle}>
                {l.sym}
              </button>
              <span className="flex min-w-0 flex-1 flex-col">
                <button type="button" className="bj-title text-left" onClick={l.open}>
                  {l.title}
                </button>
                <span className="text-[0.6875rem] text-muted">{l.meta}</span>
                {l.task && <TaskChips task={l.task} onPatch={onPatch} />}
              </span>
              {l.task && <TaskPencil task={l.task} date={date} />}
              {l.event && <ItemPencil item={l.event} date={date} />}
            </li>
          ))}
        </ul>
      )}
      <p className="m-0 text-xs text-muted">Toque no símbolo para marcar como feito. Os compromissos do Calendário aparecem aqui para você ver o dia inteiro.</p>
    </div>
  )
}

/* ---------------- Por pilar ---------------- */

export function PillarColumnsView({ groups, today, onOpen, onPatch, onToggle }: PendingViewProps) {
  const list = uniqueEntries(groups)
  if (!list.length) return <Empty />
  const cols = [
    ...PILLAR_KEYS.map((k) => ({ key: k as PillarKey | 'none', label: <b className="text-sm">{PILLARS[k].name}</b>, entries: list.filter((e) => e.task.pillar === k), color: pillarVar(k) })),
    { key: 'none' as const, label: <b className="text-sm">Sem pilar</b>, entries: list.filter((e) => !e.task.pillar), color: 'var(--v-no-pillar)' },
  ]
  return (
    <>
      <Columns cols={cols} entryKey="p" label="Pendências por pilar" today={today} onOpen={onOpen} onPatch={onPatch} onToggle={onToggle} onDropTo={(t, k) => (t.pillar ?? 'none') !== k && onPatch(t, { pillar: k === 'none' ? null : k })} />
      <p className="m-0 text-xs text-muted">Uma coluna para cada pilar. Arraste um card para mudar o pilar dele.</p>
    </>
  )
}
