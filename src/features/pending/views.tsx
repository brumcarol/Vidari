import { useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Equal, Plus } from 'lucide-react'
import { Checkbox, StatusBadge } from '@/design-system/components'
import { PRIORITY_LABELS, TASK_PRIORITIES, type Task, type TaskLog, type TaskPriority } from '@/domain/entities'
import { monthEndOf, monthStartOf } from '@/domain/habits'
import { PILLAR_KEYS, PILLARS, type PillarKey } from '@/domain/pillars'
import { effectiveStatus, STATUSES, STORED_STATUS_KEYS, statusVar, type StoredStatus } from '@/domain/statuses'
import { AREA_LABELS, describeRepeat, priorityRank, taskDoneOn, taskOccursOn, type PendingEntry, type PendingGroup } from '@/domain/tasks'
import { addDaysISO, weekdayOfISO } from '@/lib/format'
import { cn } from '@/lib/cn'
import { capitalize, monthFmt, noon, pillarStyle } from '../calendar/shared'

/** O que todas as visualizações recebem. */
export interface PendingViewProps {
  groups: PendingGroup[]
  tasks: Task[]
  logs: TaskLog[]
  today: string
  onToggle: (task: Task, date: string, done: boolean) => void
  onOpen: (task: Task) => void
  onPatch: (task: Task, patch: Partial<Task>) => void
  onNew: (draft: { status?: StoredStatus; dueDate?: string; area?: Task['area'] }) => void
  /** opções guardadas nesta visualização (Foco do dia, Matriz…) */
  options: Record<string, unknown>
  setOptions: (patch: Record<string, unknown>) => void
}

const dateFmt = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'UTC' })
export const shortDate = (iso: string) => dateFmt.format(noon(iso))

const PRIORITY_ICON = { alta: ArrowUp, media: Equal, baixa: ArrowDown } as const
export function PriorityBadge({ priority }: { priority?: TaskPriority | null }) {
  if (!priority) return null
  const I = PRIORITY_ICON[priority]
  return (
    <span className={cn('prio-badge', `is-${priority}`)} title={`Prioridade ${PRIORITY_LABELS[priority].toLowerCase()}`}>
      <I className="h-3 w-3" />
      {PRIORITY_LABELS[priority]}
    </span>
  )
}

/** "Casa · toda terça · 19:00" */
export function taskMeta(t: Task, date: string | null, today: string) {
  const parts: string[] = [AREA_LABELS[t.area]]
  const rule = describeRepeat(t)
  if (rule) parts.push(rule)
  else if (date && date !== today) parts.push(`prazo ${shortDate(date)}`)
  if (t.dueTime) parts.push(t.dueTime)
  return parts.join(' · ')
}

/** Uma pendência por tarefa (sem repetir as ocorrências), na ordem dos grupos. */
export function uniqueEntries(groups: PendingGroup[]): PendingEntry[] {
  const seen = new Set<string>()
  const out: PendingEntry[] = []
  for (const g of groups)
    for (const e of g.entries)
      if (!seen.has(e.task.id)) {
        seen.add(e.task.id)
        out.push(e)
      }
  return out
}

const Empty = ({ text = 'Nada por aqui com esses filtros.' }: { text?: string }) => <p className="m-0 py-6 text-center text-sm text-muted">{text}</p>

/* ---------------- Lista ---------------- */

export function ListView({ groups, today, onToggle, onOpen }: PendingViewProps) {
  if (!groups.some((g) => g.entries.length)) return <Empty text="Nenhuma pendência aqui. Aproveite!" />
  return (
    <div className="flex flex-col gap-4">
      {groups.map((g) => (
        <section key={g.key} aria-label={g.label}>
          <h3 className={cn('group-label', g.tone === 'late' && 'is-late')}>
            {g.label} · {g.entries.length}
          </h3>
          {g.entries.length === 0 ? (
            <p className="m-0 text-sm text-muted">Nada marcado.</p>
          ) : (
            <div className="flex flex-col gap-1.5">
              {g.entries.map((e) => {
                const status = effectiveStatus(e.task, today)
                return (
                  <div key={`${e.task.id}-${e.date}`} className={cn('pend-row', e.done && 'is-done')} style={pillarStyle(e.task.pillar)}>
                    <Checkbox checked={e.done} onChange={(v) => onToggle(e.task, e.date ?? today, v)} label={`Concluir: ${e.task.title}`} />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <button type="button" className="pend-title" onClick={() => onOpen(e.task)}>
                        {e.task.title}
                      </button>
                      <span className="text-xs text-muted">{taskMeta(e.task, e.date, today)}</span>
                    </span>
                    <PriorityBadge priority={e.task.priority} />
                    {!e.done && status !== 'pendente' && <StatusBadge status={status} className="hidden tablet:inline-flex" />}
                  </div>
                )
              })}
            </div>
          )}
        </section>
      ))}
    </div>
  )
}

/* ---------------- Tabela ---------------- */

type SortKey = 'title' | 'area' | 'pillar' | 'status' | 'priority' | 'dueDate'
const COLUMNS: { key: SortKey | 'repeat' | 'views'; label: string; sortable: boolean }[] = [
  { key: 'title', label: 'Pendência', sortable: true },
  { key: 'area', label: 'Página', sortable: true },
  { key: 'pillar', label: 'Pilar', sortable: true },
  { key: 'status', label: 'Status', sortable: true },
  { key: 'priority', label: 'Prioridade', sortable: true },
  { key: 'dueDate', label: 'Prazo', sortable: true },
  { key: 'repeat', label: 'Repete', sortable: false },
  { key: 'views', label: 'No Calendário', sortable: false },
]
const VIEW_SHORT = { mes: 'Mensal', semana: 'Semanal', dia: 'Diária' } as const

export function TableView({ groups, today, onToggle, onOpen, onPatch }: PendingViewProps) {
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 } | null>(null)
  const [hidden, setHidden] = useState<Set<string>>(new Set())
  const rows = useMemo(() => {
    const list = uniqueEntries(groups)
    if (!sort) return list
    const val = (e: PendingEntry): string | number => {
      const t = e.task
      if (sort.key === 'priority') return priorityRank(t.priority)
      if (sort.key === 'pillar') return t.pillar ? PILLARS[t.pillar].name : '~'
      if (sort.key === 'area') return AREA_LABELS[t.area]
      if (sort.key === 'status') return STATUSES[effectiveStatus(t, today)].label
      if (sort.key === 'dueDate') return t.dueDate ?? '9999'
      return t.title.toLowerCase()
    }
    return [...list].sort((a, b) => {
      const x = val(a)
      const y = val(b)
      return (x < y ? -1 : x > y ? 1 : 0) * sort.dir
    })
  }, [groups, sort, today])
  const show = (k: string) => !hidden.has(k)
  const clickSort = (key: SortKey) => setSort((s) => (s?.key === key ? (s.dir === 1 ? { key, dir: -1 } : null) : { key, dir: 1 }))

  return (
    <div className="flex flex-col gap-3">
      <details className="text-sm">
        <summary className="cursor-pointer font-semibold text-muted">Colunas</summary>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {COLUMNS.filter((c) => c.key !== 'title').map((c) => (
            <button key={c.key} type="button" className="chip" aria-pressed={show(c.key)} onClick={() => setHidden((h) => (h.has(c.key) ? new Set([...h].filter((x) => x !== c.key)) : new Set(h).add(c.key)))}>
              {c.label}
            </button>
          ))}
        </div>
      </details>
      {rows.length === 0 ? (
        <Empty />
      ) : (
        <div className="overflow-x-auto">
          <table className="pend-table">
            <thead>
              <tr>
                <th>
                  <span className="sr-only">Feito</span>
                </th>
                {COLUMNS.filter((c) => show(c.key)).map((c) => (
                  <th key={c.key} aria-sort={sort?.key === c.key ? (sort.dir === 1 ? 'ascending' : 'descending') : undefined}>
                    {c.sortable ? (
                      <button type="button" className="th-sort" onClick={() => clickSort(c.key as SortKey)}>
                        {c.label}
                        {sort?.key === c.key && (sort.dir === 1 ? ' ↑' : ' ↓')}
                      </button>
                    ) : (
                      c.label
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((e) => {
                const t = e.task
                const status = effectiveStatus(t, today)
                return (
                  <tr key={t.id} style={pillarStyle(t.pillar)} className={cn(e.done && 'is-done')}>
                    <td>
                      <Checkbox checked={e.done} onChange={(v) => onToggle(t, e.date ?? today, v)} label={`Concluir: ${t.title}`} />
                    </td>
                    <td className="min-w-[12rem] whitespace-normal">
                      <button type="button" className="pend-title" onClick={() => onOpen(t)}>
                        {t.title}
                      </button>
                    </td>
                    {show('area') && (
                      <td>
                        <span className="tag">{AREA_LABELS[t.area]}</span>
                      </td>
                    )}
                    {show('pillar') && (
                      <td>
                        <select className="cell-select" aria-label={`Pilar de ${t.title}`} value={t.pillar ?? ''} onChange={(ev) => onPatch(t, { pillar: (ev.target.value || null) as PillarKey | null })}>
                          <option value="">Sem pilar</option>
                          {PILLAR_KEYS.map((k) => (
                            <option key={k} value={k}>
                              {PILLARS[k].name}
                            </option>
                          ))}
                        </select>
                      </td>
                    )}
                    {show('status') && (
                      <td>
                        <select
                          className="cell-select is-status"
                          style={{ '--c': statusVar(status) } as React.CSSProperties}
                          aria-label={`Status de ${t.title}`}
                          value={t.status}
                          onChange={(ev) => {
                            const s = ev.target.value as StoredStatus
                            onPatch(t, { status: s, completedAt: s === 'concluido' ? new Date().toISOString() : null })
                          }}
                        >
                          {STORED_STATUS_KEYS.map((s) => (
                            <option key={s} value={s}>
                              {STATUSES[s].label}
                              {s === t.status && status === 'atrasado' ? ' (atrasado)' : ''}
                            </option>
                          ))}
                        </select>
                      </td>
                    )}
                    {show('priority') && (
                      <td>
                        <select className="cell-select" aria-label={`Prioridade de ${t.title}`} value={t.priority ?? ''} onChange={(ev) => onPatch(t, { priority: (ev.target.value || null) as TaskPriority | null })}>
                          <option value="">—</option>
                          {TASK_PRIORITIES.map((p) => (
                            <option key={p} value={p}>
                              {PRIORITY_LABELS[p]}
                            </option>
                          ))}
                        </select>
                      </td>
                    )}
                    {show('dueDate') && (
                      <td>
                        <input
                          type="date"
                          className={cn('cell-select', status === 'atrasado' && 'is-late')}
                          aria-label={`Prazo de ${t.title}`}
                          value={t.dueDate ?? ''}
                          onChange={(ev) => onPatch(t, { dueDate: ev.target.value || null, ...(ev.target.value ? {} : { recurrence: null, dueTime: null }) })}
                        />
                      </td>
                    )}
                    {show('repeat') && <td className="text-xs text-muted">{describeRepeat(t) ?? '—'}</td>}
                    {show('views') && <td className="text-xs text-muted">{!t.views?.length || t.views.length === 3 ? 'Nas 3' : t.views.map((v) => VIEW_SHORT[v]).join(', ')}</td>}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
      <p className="m-0 text-xs text-muted">Clique no nome de uma coluna para ordenar. Pilar, status, prioridade e prazo mudam direto na linha. Atrasado aparece sozinho quando o prazo passa.</p>
    </div>
  )
}

/* ---------------- Kanban (por status) e Board (por página) ---------------- */

/** Sem coluna Pausado: as pausadas ficam em Pendente, com a etiqueta "pausada". */
const KANBAN: StoredStatus[] = ['pendente', 'em_andamento', 'concluido']

export function TaskCard({ e, today, onOpen, draggable, extra }: { e: PendingEntry; today: string; onOpen: (t: Task) => void; draggable?: boolean; extra?: React.ReactNode }) {
  const status = effectiveStatus(e.task, today)
  return (
    <article
      className="k-card"
      style={pillarStyle(e.task.pillar)}
      draggable={draggable}
      onDragStart={draggable ? (ev) => ev.dataTransfer.setData('text/plain', e.task.id) : undefined}
    >
      <button type="button" className="pend-title" onClick={() => onOpen(e.task)}>
        {e.task.title}
      </button>
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="tag">{AREA_LABELS[e.task.area]}</span>
        {e.task.status === 'pausado' && <span className="tag tag-paused">pausada</span>}
        <PriorityBadge priority={e.task.priority} />
        {e.task.dueDate &&
          (status === 'atrasado' ? (
            <span className="late-pill">venceu {shortDate(e.task.dueDate)}</span>
          ) : (
            <span className="text-xs font-semibold text-muted">{describeRepeat(e.task) ?? (e.task.dueDate === today ? 'hoje' : shortDate(e.task.dueDate))}</span>
          ))}
      </div>
      {extra}
    </article>
  )
}

export function Columns<K extends string>({
  cols,
  entryKey,
  label,
  onDropTo,
  today,
  onOpen,
  onNew,
  statusSelect,
  onPatch,
}: {
  cols: { key: K; label: React.ReactNode; entries: PendingEntry[] }[]
  entryKey: string
  label: string
  onDropTo: (task: Task, key: K) => void
  today: string
  onOpen: (t: Task) => void
  onNew?: (k: K) => void
  statusSelect?: boolean
  onPatch: PendingViewProps['onPatch']
}) {
  const [over, setOver] = useState<K | null>(null)
  const all = cols.flatMap((c) => c.entries)
  return (
    <div className="kanban" aria-label={label}>
      {cols.map((c) => (
        <section
          key={c.key}
          className={cn('k-col', over === c.key && 'is-over')}
          onDragOver={(ev) => {
            ev.preventDefault()
            setOver(c.key)
          }}
          onDragLeave={() => setOver((o) => (o === c.key ? null : o))}
          onDrop={(ev) => {
            ev.preventDefault()
            setOver(null)
            const t = all.find((x) => x.task.id === ev.dataTransfer.getData('text/plain'))?.task
            if (t) onDropTo(t, c.key)
          }}
        >
          <header className="flex items-center justify-between gap-2">
            {c.label}
            <span className="text-xs font-bold tabular-nums text-muted">{c.entries.length}</span>
          </header>
          {c.entries.map((e) => (
            <TaskCard
              key={`${entryKey}-${e.task.id}`}
              e={e}
              today={today}
              onOpen={onOpen}
              draggable
              extra={
                statusSelect && (
                  <select className="cell-select self-start text-xs" aria-label={`Mover “${e.task.title}” para`} value={e.task.status} onChange={(ev) => onPatch(e.task, statusPatch(ev.target.value as StoredStatus))}>
                    {STORED_STATUS_KEYS.map((s) => (
                      <option key={s} value={s}>
                        {STATUSES[s].label}
                      </option>
                    ))}
                  </select>
                )
              }
            />
          ))}
          {onNew && (
            <button type="button" className="k-add" onClick={() => onNew(c.key)}>
              <Plus className="h-3.5 w-3.5" /> Adicionar
            </button>
          )}
        </section>
      ))}
    </div>
  )
}

const statusPatch = (s: StoredStatus): Partial<Task> => ({ status: s, completedAt: s === 'concluido' ? new Date().toISOString() : null })

export function KanbanView({ groups, today, onOpen, onPatch, onNew }: PendingViewProps) {
  const list = uniqueEntries(groups)
  const cols = KANBAN.map((s) => ({
    key: s,
    label: <StatusBadge status={s} />,
    entries: list.filter((e) => e.task.status === s || (s === 'pendente' && e.task.status === 'pausado')),
  }))
  return (
    <>
      <Columns cols={cols} entryKey="k" label="Kanban por status" today={today} onOpen={onOpen} onPatch={onPatch} statusSelect onDropTo={(t, s) => t.status !== s && onPatch(t, statusPatch(s))} onNew={(s) => onNew({ status: s })} />
      <p className="m-0 text-xs text-muted">Arraste um card para outra coluna (ou use a lista no card) para mudar o status. Atrasado não é coluna: aparece como selo vermelho no prazo. As pausadas ficam em Pendente com a etiqueta “pausada”. Canceladas ficam fora do kanban.</p>
    </>
  )
}

export function BoardView({ groups, today, onOpen, onPatch, onNew }: PendingViewProps) {
  const list = uniqueEntries(groups)
  const areas = [...new Set(list.map((e) => e.task.area))].sort((a, b) => AREA_LABELS[a].localeCompare(AREA_LABELS[b], 'pt-BR'))
  if (!areas.length) return <Empty />
  const cols = areas.map((a) => ({ key: a, label: <b className="text-sm">{AREA_LABELS[a]}</b>, entries: list.filter((e) => e.task.area === a) }))
  return (
    <>
      <Columns
        cols={cols}
        entryKey="b"
        label="Board por página"
        today={today}
        onOpen={onOpen}
        onPatch={onPatch}
        onDropTo={(t, a) => t.area !== a && a !== 'inbox' && onPatch(t, { area: a })}
        onNew={(a) => onNew({ area: a })}
      />
      <p className="m-0 text-xs text-muted">O board agrupa por página. Arraste um card para mudar a página dele.</p>
    </>
  )
}

/* ---------------- Cards, Galeria, Moodboard e Pôsteres ---------------- */

export function CardsView({ groups, today, onOpen, onToggle }: PendingViewProps) {
  const list = uniqueEntries(groups)
  if (!list.length) return <Empty />
  return (
    <div className="cards-grid">
      {list.map((e) => (
        <article key={e.task.id} className={cn('p-card', e.done && 'is-done')} style={pillarStyle(e.task.pillar)}>
          <div className="flex items-start gap-2">
            <Checkbox checked={e.done} onChange={(v) => onToggle(e.task, e.date ?? today, v)} label={`Concluir: ${e.task.title}`} />
            <button type="button" className="pend-title flex-1" onClick={() => onOpen(e.task)}>
              {e.task.title}
            </button>
          </div>
          <span className="text-xs text-muted">{taskMeta(e.task, e.date, today)}</span>
          <div className="flex flex-wrap items-center gap-1.5">
            <PriorityBadge priority={e.task.priority} />
            <StatusBadge status={effectiveStatus(e.task, today)} />
          </div>
        </article>
      ))}
    </div>
  )
}

export function GalleryView({ groups, today, onOpen }: PendingViewProps) {
  const list = uniqueEntries(groups)
  if (!list.length) return <Empty />
  return (
    <div className="gallery-grid">
      {list.map((e) => (
        <button key={e.task.id} type="button" className={cn('g-card', e.done && 'is-done')} style={pillarStyle(e.task.pillar)} onClick={() => onOpen(e.task)}>
          <span className="g-band">
            <span>{e.task.pillar ? PILLARS[e.task.pillar].name : AREA_LABELS[e.task.area]}</span>
          </span>
          <span className="g-body">
            <b>{e.task.title}</b>
            <span className="text-xs text-muted">{taskMeta(e.task, e.date, today)}</span>
            <span className="flex flex-wrap gap-1.5">
              <PriorityBadge priority={e.task.priority} />
              <StatusBadge status={effectiveStatus(e.task, today)} />
            </span>
          </span>
        </button>
      ))}
    </div>
  )
}

export function MoodboardView({ groups, today, onOpen }: PendingViewProps) {
  const list = uniqueEntries(groups)
  if (!list.length) return <Empty />
  return (
    <div className="moodboard">
      {list.map((e, i) => (
        <button key={e.task.id} type="button" className={cn('mood-card', `is-${e.task.priority ?? 'none'}`, i % 3 === 1 && 'is-tall', e.done && 'is-done')} style={pillarStyle(e.task.pillar)} onClick={() => onOpen(e.task)}>
          <b>{e.task.title}</b>
          {e.task.notes && <span className="mood-notes">{e.task.notes}</span>}
          <span className="text-xs">{taskMeta(e.task, e.date, today)}</span>
        </button>
      ))}
    </div>
  )
}

export function PostersView({ groups, onOpen }: PendingViewProps) {
  const list = uniqueEntries(groups)
  if (!list.length) return <Empty />
  return (
    <div className="posters-grid">
      {list.map((e) => (
        <button key={e.task.id} type="button" className={cn('poster', e.done && 'is-done')} style={pillarStyle(e.task.pillar)} onClick={() => onOpen(e.task)}>
          <span className="poster-top">{AREA_LABELS[e.task.area]}</span>
          <b className="poster-title">{e.task.title}</b>
          <span className="poster-foot">
            {e.task.dueDate ? (describeRepeat(e.task) ?? shortDate(e.task.dueDate)) : 'sem prazo'}
            {e.task.priority && ` · ${PRIORITY_LABELS[e.task.priority]}`}
          </span>
        </button>
      ))}
    </div>
  )
}

/* ---------------- Calendário (por prazo) ---------------- */

export function CalendarGridView({ tasks, logs, today, onOpen, onNew }: PendingViewProps) {
  const [month, setMonth] = useState(monthStartOf(today))
  const first = month
  const last = monthEndOf(first)
  const lead = weekdayOfISO(first)
  const days = Array.from({ length: Number(last.slice(8)) }, (_, i) => addDaysISO(first, i))
  const shift = (d: number) => {
    const [y, m] = first.split('-').map(Number) as [number, number]
    setMonth(new Date(Date.UTC(y, m - 1 + d, 1)).toISOString().slice(0, 10))
  }
  const open = tasks.filter((t) => t.area !== 'inbox' && t.status !== 'cancelado')
  return (
    <div className="flex flex-col gap-2">
      <div className="cal-nav">
        <button type="button" className="icon-btn" onClick={() => shift(-1)} aria-label="Mês anterior">
          <ChevronLeft className="h-5 w-5" />
        </button>
        <h3 className="cal-title text-xl">{capitalize(monthFmt.format(noon(first)))}</h3>
        <button type="button" className="icon-btn" onClick={() => shift(1)} aria-label="Próximo mês">
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>
      <div className="month-grid">
        {['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map((w) => (
          <span key={w} className="month-head">
            {w}
          </span>
        ))}
        {Array.from({ length: lead }, (_, i) => (
          <span key={`v${i}`} />
        ))}
        {days.map((iso) => {
          const items = open.filter((t) => taskOccursOn(t, iso))
          return (
            <div key={iso} className={cn('month-cell pend-cell', iso === today && 'is-today')}>
              <button type="button" className="month-num-btn" onClick={() => onNew({ dueDate: iso })} aria-label={`Nova pendência em ${shortDate(iso)}`}>
                <span className="month-num">{Number(iso.slice(8))}</span>
              </button>
              {items.map((t) => (
                <button key={t.id} type="button" className={cn('month-item text-left', taskDoneOn(t, iso, logs) && 'is-done')} style={pillarStyle(t.pillar)} onClick={() => onOpen(t)}>
                  {t.title}
                </button>
              ))}
            </div>
          )
        })}
      </div>
      <p className="m-0 text-xs text-muted">Cada pendência aparece no dia do prazo (e em cada repetição). Toque no número do dia para criar uma pendência com esse prazo.</p>
    </div>
  )
}
