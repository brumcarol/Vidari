import { DESTINATIONS } from '../inbox/inbox'
import { Capsule } from '../common/Capsule'
import { DragHandle, useDragReorder } from '../common/Reorder'
import { TASK_ORDER_OUTSIDE } from '@/domain/hooks'
import { useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, CalendarDays, ChevronLeft, ChevronRight, CircleDot, Diamond, Equal, FileText, Plus, Repeat, Type } from 'lucide-react'
import { NotionTable, type NCol, type NotionSettings } from '../common/NotionTable'
import { Checkbox, StatusBadge } from '@/design-system/components'
import { PRIORITY_LABELS, TASK_PRIORITIES, type Task, type TaskLog, type TaskPriority } from '@/domain/entities'
import { monthEndOf, monthStartOf } from '@/domain/habits'
import { PILLAR_KEYS, PILLARS, pillarVar, type PillarKey } from '@/domain/pillars'
import { effectiveStatus, STATUSES, STORED_STATUS_KEYS, statusVar, type DisplayStatus, type StoredStatus } from '@/domain/statuses'
import { AREA_LABELS, describeRepeat, isLate, priorityRank, taskDoneOn, taskOccursOn, type PendingEntry, type PendingGroup } from '@/domain/tasks'
import { addDaysISO, dateWithWeekday, inWeekOrder, weekLead } from '@/lib/format'
import { cn } from '@/lib/cn'
import { capitalize, monthFmt, noon, pillarStyle } from '../calendar/shared'
import { PickChip, TaskChips } from '../common/EditChips'
import { deepText } from '@/lib/search'
import { ItemBlocks } from '../common/ItemBlocks'
import { BlockCard, BlockGrid } from '../common/BlockCard'
import { pageByKey } from '@/config/navigation'
import { chosenPageColor, useGlobalTokens } from '@/design-system/theme/decor'
import { TaskPencil } from '../calendar/ItemPencil'
import { usePeek } from '../item/peek'
import { ListStyleSwitch } from '../common/ListStyle'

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
  /** criar só com o nome (a linha "+ Nova pendência" da tabela) */
  onQuickNew?: (title: string) => void
  /** opções guardadas nesta visualização (Foco do dia, Matriz…) */
  options: Record<string, unknown>
  setOptions: (patch: Record<string, unknown>) => void
}

export const shortDate = (iso: string) => dateWithWeekday(iso)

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

export function ListView(props: PendingViewProps) {
  const { groups, today, onToggle, onOpen, onPatch, options, setOptions } = props
  const notion = options.listStyle === 'notion'
  const styleSwitch = <ListStyleSwitch value={notion ? 'notion' : 'cor'} onChange={(v) => setOptions({ listStyle: v })} />
  // jeito Notion: a mesma lista das outras páginas, com Classificar, Agrupar, Filtro, Propriedades e a contagem no pé
  if (notion)
    return (
      <div className="flex flex-col gap-3">
        {styleSwitch}
        <TableView {...props} layout="list" />
      </div>
    )
  if (!groups.some((g) => g.entries.length))
    return (
      <div className="flex flex-col gap-3">
        {styleSwitch}
        <Empty text="Nenhuma pendência aqui. Aproveite!" />
      </div>
    )
  return (
    <div className="flex flex-col gap-4">
      {styleSwitch}
      {groups.map((g) => (
        <section key={g.key} aria-label={g.label}>
          <h3 className={cn('group-label', g.tone === 'late' && 'is-late')}>
            {g.label} · {g.entries.length}
          </h3>
          {g.entries.length === 0 ? (
            <p className="m-0 text-sm text-muted">Nada marcado.</p>
          ) : (
            <ListRows entries={g.entries} today={today} onToggle={onToggle} onOpen={onOpen} onPatch={onPatch} />
          )}
        </section>
      ))}
    </div>
  )
}


/** As linhas de um grupo, com o ⋮⋮ para mudar a ordem (vale também no bloco da página principal). */
function ListRows({ entries, today, onToggle, onOpen, onPatch }: { entries: PendingEntry[] } & Pick<PendingViewProps, 'today' | 'onToggle' | 'onOpen' | 'onPatch'>) {
  const items = entries.map((e) => ({ id: e.task.id, position: e.task.position, e }))
  const reorder = useDragReorder('tasks', items, { groupOf: (x) => `${x.e.done}|${x.e.date ?? ''}`, outside: TASK_ORDER_OUTSIDE })
  return (
    <div className="flex flex-col gap-1.5" {...reorder.listProps}>
      {entries.map((e) => {
        const rp = reorder.rowProps(e.task.id)
        return (
          <div key={`${e.task.id}-${e.date}`} data-reorder-id={e.task.id} className={cn('pend-row', e.done && 'is-done', rp.className)} style={pillarStyle(e.task.pillar)}>
            <DragHandle {...reorder.handleProps(e.task.id, e.task.title)} />
            <Checkbox checked={e.done} onChange={(v) => onToggle(e.task, e.date ?? today, v)} label={`Concluir: ${e.task.title}`} />
            <span className="flex min-w-0 flex-1 flex-col">
              <button type="button" className="pend-title" onClick={() => onOpen(e.task)}>
                {e.task.title}
              </button>
              <span className="text-xs text-muted">{[AREA_LABELS[e.task.area], describeRepeat(e.task)].filter(Boolean).join(' · ')}</span>
              <TaskChips task={e.task} onPatch={onPatch} />
            </span>
            {/* data e horário só quando a coisa tem dia e hora marcados (prévia aprovada) */}
            {e.date && e.task.dueTime && (
              <small className="pend-when">
                {e.date === today ? 'hoje' : shortDate(e.date)} · {e.task.dueTime}
              </small>
            )}
            <TaskPencil task={e.task} date={e.date} />
          </div>
        )
      })}
    </div>
  )
}

/* ---------------- Tabela (jeito Notion) ---------------- */

const VIEW_SHORT = { mes: 'Mensal', semana: 'Semanal', dia: 'Diária' } as const
const PRIO_ORDER: Record<string, number> = { alta: 0, media: 1, baixa: 2, '': 3 }

/** Quando: atrasadas antes de hoje, depois hoje, próximos 7 dias, mais adiante, sem prazo e concluídas. */
export function whenGroup(e: PendingEntry, today: string): { key: string; label: string; order: number; tone?: 'late' } {
  if (e.done || e.task.status === 'concluido') return { key: 'done', label: 'Concluídas', order: 5 }
  if (isLate(e.task, today)) return { key: 'late', label: 'Atrasadas', order: 0, tone: 'late' }
  if (!e.date) return { key: 'none', label: 'Sem prazo', order: 4 }
  if (e.date <= today) return { key: 'today', label: 'Hoje', order: 1 }
  if (e.date <= addDaysISO(today, 7)) return { key: 'week', label: 'Próximos 7 dias', order: 2 }
  return { key: 'later', label: 'Mais adiante', order: 3 }
}

export function TableView({ groups, today, onToggle, onOpen, onPatch, onQuickNew, options, setOptions, layout = 'table' }: PendingViewProps & { layout?: 'table' | 'list' }) {
  const rows = useMemo(() => uniqueEntries(groups), [groups])
  const statusOf = (e: PendingEntry) => effectiveStatus(e.task, today)
  const columns: NCol<PendingEntry>[] = [
    {
      key: 'title',
      label: 'Nome',
      icon: Type,
      fixed: true,
      className: 'min-w-[12rem] whitespace-normal',
      sort: (e) => fold(e.task.title),
      // o nome num bloco na cor da coisa, com o quadradinho dentro (prévia aprovada)
      cell: (e) => (
        <span className="name-block">
          <Checkbox checked={e.done} onChange={(v) => onToggle(e.task, e.date ?? today, v)} label={`Concluir: ${e.task.title}`} />
          <button type="button" className="pend-title text-left" onClick={() => onOpen(e.task)}>
            {e.task.title}
          </button>
          <TaskPencil task={e.task} date={e.date} />
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      icon: CircleDot,
      sort: (e) => DISPLAY_ORDER.indexOf(statusOf(e)),
      group: (e) => ({ key: statusOf(e), label: STATUSES[statusOf(e)].label, order: DISPLAY_ORDER.indexOf(statusOf(e)), tone: statusOf(e) === 'atrasado' ? 'late' : undefined }),
      filter: (e) => ({ key: statusOf(e), label: STATUSES[statusOf(e)].label }),
      footer: (list) => {
        const n = list.filter((e) => statusOf(e) === 'atrasado').length
        return n ? `${n} ${n === 1 ? 'atrasada' : 'atrasadas'}` : ''
      },
      cell: (e) => {
        const t = e.task
        const status = statusOf(e)
        return (
          <PickChip
            label={`Status de ${t.title}`}
            className="is-status"
            style={{ '--c': statusVar(status) } as React.CSSProperties}
            display={status === 'atrasado' ? 'Atrasada' : STATUSES[t.status].label}
            value={t.status}
            options={STORED_STATUS_KEYS.map((k) => ({ value: k, label: STATUSES[k].label, dot: statusVar(k) }))}
            onPick={(st) => onPatch(t, { status: st, completedAt: st === 'concluido' ? new Date().toISOString() : null })}
          />
        )
      },
    },
    {
      key: 'when',
      label: 'Prazo',
      icon: CalendarDays,
      sort: (e) => e.date ?? e.task.dueDate ?? '9999',
      group: (e) => whenGroup(e, today),
      filter: (e) => {
        const g = whenGroup(e, today)
        return { key: g.key, label: g.label }
      },
      cell: (e) => {
        const t = e.task
        return (
          <input
            type="date"
            className={cn('cell-select', statusOf(e) === 'atrasado' && 'is-late')}
            aria-label={`Prazo de ${t.title}`}
            value={t.dueDate ?? ''}
            onChange={(ev) => onPatch(t, { dueDate: ev.target.value || null, ...(ev.target.value ? {} : { recurrence: null, dueTime: null }) })}
          />
        )
      },
    },
    {
      key: 'priority',
      label: 'Prioridade',
      icon: ArrowUp,
      sort: (e) => priorityRank(e.task.priority),
      group: (e) => ({ key: e.task.priority ?? '', label: e.task.priority ? PRIORITY_LABELS[e.task.priority] : 'Sem prioridade', order: PRIO_ORDER[e.task.priority ?? ''] }),
      filter: (e) => ({ key: e.task.priority ?? '', label: e.task.priority ? PRIORITY_LABELS[e.task.priority] : 'Sem prioridade' }),
      footer: (list) => {
        const n = list.filter((e) => e.task.priority === 'alta').length
        return n ? `${n} ${n === 1 ? 'alta' : 'altas'}` : ''
      },
      cell: (e) => (
        <PickChip<TaskPriority | null>
          label={`Prioridade de ${e.task.title}`}
          display={e.task.priority ? PRIORITY_LABELS[e.task.priority] : '—'}
          value={e.task.priority ?? null}
          className={e.task.priority ? `is-prio-${e.task.priority}` : 'is-empty'}
          options={[...TASK_PRIORITIES.map((pr) => ({ value: pr as TaskPriority | null, label: PRIORITY_LABELS[pr] })), { value: null, label: 'Sem prioridade' }]}
          onPick={(pr) => onPatch(e.task, { priority: pr })}
        />
      ),
    },
    {
      key: 'pillar',
      label: 'Pilar',
      icon: Diamond,
      sort: (e) => (e.task.pillar ? PILLARS[e.task.pillar].name : '~'),
      group: (e) => ({ key: e.task.pillar ?? '', label: e.task.pillar ? PILLARS[e.task.pillar].name : 'Sem pilar', order: e.task.pillar ? PILLAR_KEYS.indexOf(e.task.pillar) : 99 }),
      filter: (e) => ({ key: e.task.pillar ?? '', label: e.task.pillar ? PILLARS[e.task.pillar].name : 'Sem pilar' }),
      cell: (e) => (
        <select className="cell-select" style={e.task.pillar ? ({ '--c': pillarVar(e.task.pillar) } as React.CSSProperties) : undefined} aria-label={`Pilar de ${e.task.title}`} value={e.task.pillar ?? ''} onChange={(ev) => onPatch(e.task, { pillar: (ev.target.value || null) as PillarKey | null })}>
          <option value="">Sem pilar</option>
          {PILLAR_KEYS.map((k) => (
            <option key={k} value={k}>
              {PILLARS[k].name}
            </option>
          ))}
        </select>
      ),
    },
    {
      key: 'area',
      label: 'Página',
      icon: FileText,
      sort: (e) => AREA_LABELS[e.task.area],
      group: (e) => ({ key: e.task.area, label: AREA_LABELS[e.task.area] }),
      filter: (e) => ({ key: e.task.area, label: AREA_LABELS[e.task.area] }),
      cell: (e) => <PickChip label={`Página de ${e.task.title}`} display={AREA_LABELS[e.task.area]} value={e.task.area} options={DESTINATIONS.map((d) => ({ value: d.value, label: d.label }))} onPick={(a) => onPatch(e.task, { area: a })} tint />,
    },
    {
      key: 'repeat',
      label: 'Repete',
      icon: Repeat,
      group: (e) => ({ key: e.task.recurrence ? 'sim' : 'nao', label: e.task.recurrence ? 'Repete' : 'Não repete' }),
      isEmpty: (e) => !describeRepeat(e.task),
      cell: (e) => (describeRepeat(e.task) ? <Capsule text={describeRepeat(e.task)!} /> : <span className="nt-empty">—</span>),
    },
    {
      key: 'views',
      label: 'No Calendário',
      icon: CalendarDays,
      hiddenByDefault: true,
      cell: (e) => <span className="text-muted">{!e.task.views?.length || e.task.views.length === 3 ? 'Automático' : e.task.views.map((v) => VIEW_SHORT[v]).join(', ')}</span>,
    },
  ]
  return (
    <div className="flex flex-col gap-3">
      <NotionTable
        props="tarefa"
        layout={layout}
        label="Pendências"
        rows={rows}
        columns={columns}
        rowKey={(e) => e.task.id}
        rowStyle={(e) => pillarStyle(e.task.pillar)}
        rowClass={(e) => e.done && 'is-done'}
        searchText={(e) => deepText(e.task)}
        countLabel={(n) => (n === 1 ? '1 pendência' : `${n} pendências`)}
        defaults={{ group: 'when' }}
        stored={((layout === 'list' ? options.ntl : options.nt) as NotionSettings | undefined) ?? undefined}
        onStore={(nt) => setOptions(layout === 'list' ? { ntl: nt } : { nt })}
        onNew={onQuickNew}
        newLabel="Novo"
      />
      {layout === 'table' && <p className="m-0 text-xs text-muted">Toque no nome de uma coluna para classificar; Classificar, Agrupar, Filtro e Propriedades ficam em cima. Status, prazo, prioridade e pilar mudam direto na linha. Atrasada aparece sozinha quando o prazo passa.</p>}
    </div>
  )
}

const DISPLAY_ORDER: DisplayStatus[] = ['atrasado', 'em_andamento', 'pendente', 'pausado', 'concluido', 'cancelado']
const fold = (x: string) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

/* ---------------- Kanban (por status) e Board (por página) ---------------- */

/** Sem coluna Pausado: as pausadas ficam em Pendente, com a etiqueta "pausada". */
const KANBAN: StoredStatus[] = ['pendente', 'em_andamento', 'concluido']

export function TaskCard({ e, today, onOpen, onPatch, onToggle, draggable, extra }: { e: PendingEntry; today: string; onOpen: (t: Task) => void; onPatch?: PendingViewProps['onPatch']; onToggle?: PendingViewProps['onToggle']; draggable?: boolean; extra?: React.ReactNode }) {
  const status = effectiveStatus(e.task, today)
  return (
    <article
      className={cn('k-card', e.done && 'is-done')}
      style={pillarStyle(e.task.pillar)}
      draggable={draggable}
      onDragStart={draggable ? (ev) => ev.dataTransfer.setData('text/plain', e.task.id) : undefined}
    >
      <div className="flex items-start gap-2">
        {onToggle && <Checkbox checked={e.done} onChange={(v) => onToggle(e.task, e.date ?? today, v)} label={`Concluir: ${e.task.title}`} />}
        <button type="button" className="pend-title flex-1" onClick={() => onOpen(e.task)}>
          {e.task.title}
        </button>
        <TaskPencil task={e.task} date={e.date} />
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {e.task.status === 'pausado' && <span className="tag tag-paused">pausada</span>}
        {status === 'atrasado' && e.task.dueDate && <span className="late-pill">venceu {shortDate(e.task.dueDate)}</span>}
        {describeRepeat(e.task) && <span className="text-xs font-semibold text-muted">{describeRepeat(e.task)}</span>}
        <TaskChips task={e.task} onPatch={onPatch} />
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
  onPatch,
  onToggle,
}: {
  /** `color`: a coluna fica clarinha nessa cor (Por pilar, Por página) */
  cols: { key: K; label: React.ReactNode; entries: PendingEntry[]; color?: string }[]
  entryKey: string
  label: string
  onDropTo: (task: Task, key: K) => void
  today: string
  onOpen: (t: Task) => void
  onNew?: (k: K) => void
  onPatch: PendingViewProps['onPatch']
  onToggle?: PendingViewProps['onToggle']
}) {
  const [over, setOver] = useState<K | null>(null)
  const all = cols.flatMap((c) => c.entries)
  return (
    <div className="kanban" aria-label={label}>
      {cols.map((c) => (
        <section
          key={c.key}
          className={cn('k-col', over === c.key && 'is-over', c.color && 'is-tinted')}
          style={c.color ? ({ '--lane': c.color } as React.CSSProperties) : undefined}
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
              onPatch={onPatch}
              onToggle={onToggle}
              draggable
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

export function KanbanView({ groups, today, onOpen, onPatch, onNew, onToggle }: PendingViewProps) {
  const list = uniqueEntries(groups)
  const cols = KANBAN.map((s) => ({
    key: s,
    label: <StatusBadge status={s} />,
    entries: list.filter((e) => e.task.status === s || (s === 'pendente' && e.task.status === 'pausado')),
  }))
  return (
    <>
      <Columns cols={cols} entryKey="k" label="Kanban por status" today={today} onOpen={onOpen} onPatch={onPatch} onToggle={onToggle} onDropTo={(t, s) => t.status !== s && onPatch(t, statusPatch(s))} onNew={(s) => onNew({ status: s })} />
      <p className="m-0 text-xs text-muted">Arraste um card para outra coluna (ou toque no status do card) para mudar. Atrasado não é coluna: aparece como selo vermelho no prazo. As pausadas ficam em Pendente com a etiqueta “pausada”. Canceladas ficam fora do kanban.</p>
    </>
  )
}

/** Cor de cada página no Por página: a escolhida para ela; senão a do pilar; senão uma fixa. */
const AREA_DEFAULT: Partial<Record<Task['area'], string>> = { pendencias: 'var(--v-brand)', casa: '#7a5338', projetos: '#3f6fa8', inbox: 'var(--v-no-pillar)' }
function useAreaColor() {
  const tokens = useGlobalTokens()
  return (a: Task['area']) => {
    const key = a === 'projetos' ? 'metas' : a
    const page = pageByKey(key)
    return (page && chosenPageColor(page, tokens)) ?? ((PILLAR_KEYS as readonly string[]).includes(a) ? pillarVar(a as PillarKey) : (AREA_DEFAULT[a] ?? 'var(--v-brand)'))
  }
}

export function BoardView({ groups, today, onOpen, onPatch, onNew, onToggle }: PendingViewProps) {
  const colorOf = useAreaColor()
  const list = uniqueEntries(groups)
  const areas = [...new Set(list.map((e) => e.task.area))].sort((a, b) => AREA_LABELS[a].localeCompare(AREA_LABELS[b], 'pt-BR'))
  if (!areas.length) return <Empty />
  const cols = areas.map((a) => ({ key: a, label: <b className="text-sm">{AREA_LABELS[a]}</b>, entries: list.filter((e) => e.task.area === a), color: colorOf(a) }))
  return (
    <>
      <Columns
        cols={cols}
        entryKey="b"
        label="Board por página"
        today={today}
        onOpen={onOpen}
        onPatch={onPatch}
        onToggle={onToggle}
        onDropTo={(t, a) => t.area !== a && a !== 'inbox' && onPatch(t, { area: a })}
        onNew={(a) => onNew({ area: a })}
      />
      <p className="m-0 text-xs text-muted">Uma coluna clarinha na cor de cada página. Arraste um card para mudar a página dele.</p>
    </>
  )
}

/* ---------------- Blocos ---------------- */

export function BlocksView({ groups, today, onOpen, onToggle }: PendingViewProps) {
  const list = uniqueEntries(groups)
  const peek = usePeek((s) => s.open)
  return (
    <ItemBlocks
      label="Pendências em blocos"
      empty="Nada por aqui com esses filtros."
      items={list.map((e) => ({
        key: e.task.id, props: { scope: 'tarefa', id: e.task.id },
        title: e.task.title,
        pillar: e.task.pillar ?? null,
        sub: [e.date ? (e.date === today ? 'hoje' : shortDate(e.date)) : null, e.task.dueTime].filter(Boolean).join(' · ') || null,
        done: e.done,
        checkable: true,
        onToggle: (v) => onToggle(e.task, e.date ?? today, v),
        onOpen: () => onOpen(e.task),
        onEdit: () => peek({ tipo: 'tarefa', id: e.task.id, data: e.date ?? undefined, edit: true }),
      }))}
    />
  )
}

/* ---------------- Cards, Galeria, Moodboard e Pôsteres ---------------- */

/** Andamento da barrinha dos Cards: feita = cheia, em andamento = metade. */
export const progressOf = (done: boolean, status: string) => (done || status === 'concluido' ? 100 : status === 'em_andamento' ? 50 : 8)

export function CardsView({ groups, today, onOpen, onToggle, onPatch }: PendingViewProps) {
  const list = uniqueEntries(groups)
  if (!list.length) return <Empty />
  return (
    <BlockGrid label="Pendências em cartões">
      {list.map((e) => (
        <BlockCard
          key={e.task.id}
          color={e.task.pillar ? pillarVar(e.task.pillar) : 'var(--v-no-pillar, var(--v-brand))'}
          kicker={`${e.task.pillar ? PILLARS[e.task.pillar].name : 'Sem pilar'} · ${AREA_LABELS[e.task.area]}`}
          title={e.task.title}
          onOpen={() => onOpen(e.task)}
          done={e.done}
          actions={
            <>
              <TaskPencil task={e.task} date={e.date} />
              <Checkbox checked={e.done} onChange={(v) => onToggle(e.task, e.date ?? today, v)} label={`Concluir: ${e.task.title}`} />
            </>
          }
          meta={taskMeta(e.task, e.date, today)}
        >
          <span className="rich-card-bar" role="img" aria-label={`Andamento: ${progressOf(e.done, e.task.status)}%`}>
            <i style={{ width: `${progressOf(e.done, e.task.status)}%` }} />
          </span>
          <TaskChips task={e.task} onPatch={onPatch} />
        </BlockCard>
      ))}
    </BlockGrid>
  )
}

export function GalleryView({ groups, today, onOpen, onPatch }: PendingViewProps) {
  const list = uniqueEntries(groups)
  if (!list.length) return <Empty />
  return (
    <div className="gallery-grid">
      {list.map((e) => (
        <article key={e.task.id} className={cn('g-card', e.done && 'is-done')} style={pillarStyle(e.task.pillar)}>
          <span className="g-band">
            <span>{e.task.pillar ? PILLARS[e.task.pillar].name : AREA_LABELS[e.task.area]}</span>
          </span>
          <span className="g-body">
            <button type="button" className="pend-title text-left" onClick={() => onOpen(e.task)}>
              {e.task.title}
            </button>
            <TaskPencil task={e.task} date={e.date} />
            <span className="text-xs text-muted">{taskMeta(e.task, e.date, today)}</span>
            <TaskChips task={e.task} onPatch={onPatch} />
          </span>
        </article>
      ))}
    </div>
  )
}

export function MoodboardView({ groups, today, onOpen, onToggle, onPatch }: PendingViewProps) {
  const list = uniqueEntries(groups)
  if (!list.length) return <Empty />
  return (
    <div className="moodboard">
      {list.map((e, i) => (
        <article key={e.task.id} className={cn('mood-card', `is-${e.task.priority ?? 'none'}`, i % 3 === 1 && 'is-tall', e.done && 'is-done')} style={pillarStyle(e.task.pillar)}>
          <span className="mood-head">
            <Checkbox checked={e.done} onChange={(v) => onToggle(e.task, e.date ?? today, v)} label={`Concluir: ${e.task.title}`} />
            <button type="button" className="pend-title flex-1 text-left" onClick={() => onOpen(e.task)}>
              {e.task.title}
            </button>
            <TaskPencil task={e.task} date={e.date} />
          </span>
          {e.task.notes && <span className="mood-notes">{e.task.notes}</span>}
          <span className="text-xs">{taskMeta(e.task, e.date, today)}</span>
          <TaskChips task={e.task} onPatch={onPatch} />
        </article>
      ))}
    </div>
  )
}

export function PostersView({ groups, onOpen, onPatch }: PendingViewProps) {
  const list = uniqueEntries(groups)
  if (!list.length) return <Empty />
  return (
    <div className="posters-grid">
      {list.map((e) => (
        <article key={e.task.id} className={cn('poster', e.done && 'is-done')} style={pillarStyle(e.task.pillar)}>
          <span className="poster-top">{AREA_LABELS[e.task.area]}</span>
          <button type="button" className="poster-title" onClick={() => onOpen(e.task)}>
            {e.task.title}
          </button>
          <TaskPencil task={e.task} date={e.date} />
          <span className="poster-foot">
            <TaskChips task={e.task} onPatch={onPatch} hide={['area']} />
          </span>
        </article>
      ))}
    </div>
  )
}

/* ---------------- Calendário (por prazo) ---------------- */

export function CalendarGridView({ tasks, logs, today, onOpen, onNew }: PendingViewProps) {
  const [month, setMonth] = useState(monthStartOf(today))
  const first = month
  const last = monthEndOf(first)
  const lead = weekLead(first)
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
        {inWeekOrder(['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']).map((w) => (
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
