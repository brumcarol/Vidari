import { useCallback, useMemo, useState } from 'react'
import { Info } from 'lucide-react'
import { useUpdate } from '@/data/hooks'
import { Card, Checkbox } from '@/design-system/components'
import { calendarItemsOn, type CalendarData, type CalendarItem } from '@/domain/calendar'
import { useToggleCalendarItem, useToggleTaskOn } from '@/domain/calendar-hooks'
import { nextEventDate } from '@/domain/catalog'
import type { Task } from '@/domain/entities'
import { habitDueOn, weekStartOf } from '@/domain/habits'
import { PILLAR_KEYS, PILLARS, type PillarKey } from '@/domain/pillars'
import { describeRoutine, routineDueOn } from '@/domain/routine'
import { AREA_LABELS, describeRepeat, nextOccurrence, pendingGroups } from '@/domain/tasks'
import { addDaysISO, dateWithWeekday } from '@/lib/format'
import type { ViewTypeId } from '@/views/types'
import { DayView } from '../calendar/DayView'
import { ItemDialog, type ItemTarget } from '../calendar/ItemDialog'
import { MonthView } from '../calendar/MonthView'
import { WeekView } from '../calendar/WeekView'
import { capitalize, longDayFmt, noon, itemStyle } from '../calendar/shared'
import { DayDialog } from '../day/DayDialog'
import { MoonDialog } from '../moon/MoonDialog'
import { TaskDialog, type TaskDraft } from '../pending/TaskDialog'
import { BlocksView, BoardView, CalendarGridView, CardsView, GalleryView, KanbanView, ListView, MoodboardView, PostersView, TableView, type PendingViewProps } from '../pending/views'
import { BulletView, FocusView, MatrixView, PillarColumnsView } from '../pending/views-more'
import { AgendaView } from './Agenda'
import { ItemChips } from '../common/EditChips'
import { ItemBlocks } from '../common/ItemBlocks'
import { ChainView, type ChainRow } from './Chain'
import { CountdownView, type CountdownCandidate } from './Countdown'
import { MoonWheelView } from './MoonWheel'
import { PillarRadar } from './Radar'
import { TimelineView } from './Timeline'
import { HeatmapYear, YearView } from './YearView'

/** Visualizações que organizam tarefas (status, prioridade, prazo). */
const TASK_VIEWS = new Set<ViewTypeId>(['kanban', 'board', 'gallery', 'moodboard', 'posters', 'matrix', 'focus', 'bullet', 'pillars'])
const TASK_LISTS: Partial<Record<ViewTypeId, (p: PendingViewProps) => React.JSX.Element>> = {
  list: ListView,
  table: TableView,
  cards: CardsView,
  kanban: KanbanView,
  board: BoardView,
  gallery: GalleryView,
  moodboard: MoodboardView,
  posters: PostersView,
  matrix: MatrixView,
  pillars: PillarColumnsView,
  blocks: BlocksView,
  focus: FocusView,
  bullet: BulletView,
}

/**
 * Uma visualização "de outra página" usando os dados DESTA página (nunca cópias).
 * Quando a visualização não combina com os dados (ex.: Kanban numa página sem tarefas),
 * avisa e mostra os itens com data em lista.
 */
export function ForeignView({
  id,
  data,
  today,
  options,
  setOptions,
  onOpenTask,
}: {
  id: ViewTypeId
  data: CalendarData
  today: string
  options: Record<string, unknown>
  setOptions: (patch: Record<string, unknown>) => void
  /** abre a tarefa do jeito da página (ex.: Caixa de entrada edita sem organizar) */
  onOpenTask?: (id: string) => void
}) {
  const [date, setDate] = useState(today)
  const [year, setYear] = useState(Number(today.slice(0, 4)))
  const [target, setTarget] = useState<ItemTarget | null>(null)
  const [openDay, setOpenDay] = useState<string | null>(null)
  const [moonAt, setMoonAt] = useState<Date | null>(null)
  const [editing, setEditing] = useState<Task | null>(null)
  const [draft, setDraft] = useState<TaskDraft | null>(null)
  const toggle = useToggleCalendarItem(data.tasks)
  const toggleTaskOn = useToggleTaskOn()
  const updateTask = useUpdate('tasks')
  const itemsOn = useCallback((iso: string) => calendarItemsOn(data, iso, null), [data])
  const countOn = useCallback((iso: string) => itemsOn(iso).filter((i) => i.kind !== 'routine' && i.kind !== 'habit').length, [itemsOn])
  const doneOn = useCallback((iso: string) => itemsOn(iso).filter((i) => i.done).length, [itemsOn])
  const openItem = (i: CalendarItem, iso: string) => (i.kind === 'task' && onOpenTask ? onOpenTask(i.id) : setTarget({ kind: i.kind, id: i.id, date: iso }))
  // só tarefas: as visualizações de tarefas funcionam por inteiro
  const taskOnly = data.tasks.length > 0 && !data.events.length && !data.routine.length && !data.habits.length
  const hasTasks = data.tasks.length > 0

  const taskProps: PendingViewProps = {
    groups: pendingGroups(data.tasks, data.taskLogs, 'todas', today),
    tasks: data.tasks,
    logs: data.taskLogs,
    today,
    onToggle: toggleTaskOn,
    onOpen: (t) => (onOpenTask ? onOpenTask(t.id) : setEditing(t)),
    onPatch: (t, patch) => updateTask.mutate({ id: t.id, patch }),
    onNew: (d) => setDraft({ ...d, area: d.area && d.area !== 'inbox' ? d.area : undefined }),
    options,
    setOptions,
  }

  const candidates = useMemo<CountdownCandidate[]>(() => {
    const out: CountdownCandidate[] = []
    for (const e of data.events) {
      const d = nextEventDate(e, today)
      if (d) out.push({ key: `e:${e.id}`, title: e.title, date: d, pillar: e.pillar ?? null, origin: 'Compromisso' })
    }
    for (const t of data.tasks) {
      if (t.status === 'cancelado' || t.status === 'concluido') continue
      const d = nextOccurrence(t, today)
      if (d && d >= today) out.push({ key: `t:${t.id}`, title: t.title, date: d, pillar: t.pillar ?? null, origin: [AREA_LABELS[t.area], describeRepeat(t)].filter(Boolean).join(' · ') })
    }
    return out.sort((a, b) => a.date.localeCompare(b.date))
  }, [data.events, data.tasks, today])

  const chainRows = useMemo<ChainRow[]>(() => {
    const rows: ChainRow[] = []
    for (const h of data.habits.filter((x) => !x.archived)) {
      const d = new Set(data.habitLogs.filter((l) => l.habitId === h.id && l.done).map((l) => l.date))
      rows.push({ id: `h:${h.id}`, name: h.name, sub: 'Hábito', pillar: h.pillar ?? null, isDone: (iso) => d.has(iso), isDue: (iso) => habitDueOn(h, iso) })
    }
    for (const b of data.routine.filter((x) => !x.onlyDate)) {
      const d = new Set(data.routineLogs.filter((l) => l.routineBlockId === b.id && l.done).map((l) => l.date))
      rows.push({ id: `r:${b.id}`, name: b.title, sub: `Rotina · ${describeRoutine(b)}`, pillar: b.pillar ?? null, isDone: (iso) => d.has(iso), isDue: (iso) => routineDueOn(b, iso) })
    }
    for (const t of data.tasks.filter((x) => !!x.recurrence)) {
      rows.push({
        id: `t:${t.id}`,
        name: t.title,
        sub: [AREA_LABELS[t.area], describeRepeat(t)].filter(Boolean).join(' · '),
        pillar: t.pillar ?? null,
        isDone: (iso) => itemsOn(iso).some((i) => i.kind === 'task' && i.id === t.id && i.done),
        isDue: (iso) => itemsOn(iso).some((i) => i.kind === 'task' && i.id === t.id),
      })
    }
    return rows
  }, [data, itemsOn])

  const balance = useMemo(() => {
    const start = weekStartOf(today)
    const v = Object.fromEntries(PILLAR_KEYS.map((k) => [k, 0])) as Record<PillarKey, number>
    for (let i = 0; i < 7; i++) for (const it of itemsOn(addDaysISO(start, i))) if (it.done && it.pillar) v[it.pillar]++
    return v
  }, [itemsOn, today])

  const fallback = (why: string) => (
    <div className="flex flex-col gap-3">
      <p className="foreign-note" role="note">
        <Info aria-hidden="true" />
        <span>{why}</span>
      </p>
      <AgendaView data={data} itemsOn={itemsOn} today={today} onToggle={toggle} onOpenItem={openItem} onOpenDay={setOpenDay} onOpenMoon={setMoonAt} />
    </div>
  )

  let body: React.ReactNode
  const TaskView = TASK_LISTS[id]
  // Calendário (o antigo Mensal junto): numa página só de tarefas, as tarefas pelo prazo; nas outras, o mês com tudo
  if ((id === 'calendar' || id === 'month') && taskOnly)
    body = (
      <Card>
        <CalendarGridView {...taskProps} />
      </Card>
    )
  else if (id === 'calendar' || id === 'month') body = <MonthView data={data} date={date} today={today} onDate={setDate} onOpenDay={setOpenDay} onOpenMoon={setMoonAt} onToggle={toggle} onOpenItem={openItem} />
  else if (TaskView && (taskOnly || (TASK_VIEWS.has(id) && hasTasks))) {
    body = (
      <Card>
        {!taskOnly && <p className="foreign-note mb-3" role="note"><Info aria-hidden="true" /><span>Esta visualização organiza tarefas: aqui aparecem só as tarefas desta página.</span></p>}
        <TaskView {...taskProps} />
      </Card>
    )
  } else if (TASK_VIEWS.has(id)) body = fallback('Esta visualização organiza tarefas, e esta página não tem tarefas. Mostrando os itens com data dos próximos 30 dias.')
  else if (id === 'week') body = <WeekView data={data} date={date} today={today} onDate={setDate} onOpenDay={setOpenDay} onOpenMoon={setMoonAt} onToggle={toggle} onOpenItem={openItem} />
  else if (id === 'day') {
    const s = typeof options.dayStart === 'number' ? options.dayStart : 7 * 60
    const e = typeof options.dayEnd === 'number' ? options.dayEnd : 23 * 60
    body = <DayView data={data} date={date} today={today} dayStart={s} dayEnd={e} onChangeWindow={(a, b) => setOptions({ dayStart: a, dayEnd: b })} onDate={setDate} onOpenMoon={setMoonAt} onToggle={toggle} onOpenItem={openItem} />
  } else if (id === 'timeline') body = <TimelineView itemsOn={itemsOn} date={date} today={today} onDate={setDate} onOpenItem={openItem} onOpenDay={setOpenDay} />
  else if (id === 'agenda' || id === 'list') body = <AgendaView data={data} itemsOn={itemsOn} today={today} onToggle={toggle} onOpenItem={openItem} onOpenDay={setOpenDay} onOpenMoon={setMoonAt} />
  else if (id === 'year') body = <YearView year={year} today={today} onYear={setYear} valueOf={countOn} describe={(n) => (n === 0 ? 'nada marcado' : n === 1 ? '1 item' : `${n} itens`)} onOpenDay={setOpenDay} unit="itens" note="Cada dia fica mais escuro quanto mais coisas marcadas ele tem (sem contar rotina e hábitos)." />
  else if (id === 'heatmap')
    body = (
      <Card>
        <HeatmapYear year={year} today={today} onYear={setYear} valueOf={doneOn} describe={(n) => (n === 0 ? 'nada feito' : n === 1 ? '1 coisa feita' : `${n} coisas feitas`)} color="var(--v-brand)" unit="feitas" label="Mapa de calor do que foi feito" />
      </Card>
    )
  else if (id === 'moonwheel') body = <MoonWheelView date={date} today={today} onDate={setDate} itemsOn={itemsOn} onOpenDay={setOpenDay} onOpenMoon={setMoonAt} onOpenItem={openItem} />
  else if (id === 'countdown')
    body = (
      <Card>
        <CountdownView
          candidates={candidates}
          marked={Array.isArray(options.marked) ? (options.marked as string[]) : []}
          onMarked={(keys) => setOptions({ marked: keys })}
          showMoon={options.moon !== false}
          onShowMoon={(v) => setOptions({ moon: v })}
          today={today}
          onOpen={(c) => setTarget({ kind: c.key.startsWith('e:') ? 'event' : 'task', id: c.key.slice(2), date: c.date })}
        />
      </Card>
    )
  else if (id === 'chain')
    body = chainRows.length ? (
      <ChainView
        rows={chainRows}
        today={today}
        onToggle={(key, iso, v) => {
          const it = itemsOn(iso).find((i) => `${i.kind[0]}:${i.id}` === key)
          if (it) toggle(it, iso, v)
        }}
        onOpen={(key) => setTarget({ kind: key[0] === 'h' ? 'habit' : key[0] === 'r' ? 'routine' : 'task', id: key.slice(2), date: today })}
      />
    ) : (
      fallback('A corrente acompanha o que se repete (hábitos, rotina e tarefas repetidas), e esta página não tem nada assim.')
    )
  else if (id === 'balance')
    body = (
      <Card>
        <PillarRadar values={balance} label="Equilíbrio dos pilares nesta semana (coisas feitas)" />
        <p className="mb-0 mt-2 text-xs text-muted">Conta o que foi feito nesta semana em cada pilar: {PILLAR_KEYS.map((k) => `${PILLARS[k].name} ${balance[k]}`).join(', ')}.</p>
      </Card>
    )
  else if (id === 'table') body = <ItemsTable data={data} itemsOn={itemsOn} today={today} onToggle={toggle} onOpen={openItem} />
  else if (id === 'blocks')
    body = (
      <Card>
        <ItemBlocks
          label="Próximos 30 dias em blocos"
          empty="Nada com data nos próximos 30 dias."
          items={upcoming(itemsOn, today)
            .slice(0, 120)
            .map(({ iso, item }) => ({
              key: `${iso}-${item.key}`,
              title: item.title,
              pillar: item.pillar,
              color: item.color,
              sub: [iso === today ? 'hoje' : dateWithWeekday(iso), item.start].filter(Boolean).join(' · '),
              done: item.done,
              checkable: item.checkable,
              onToggle: (v: boolean) => toggle(item, iso, v),
              onOpen: () => openItem(item, iso),
            }))}
        />
      </Card>
    )
  else if (id === 'cards') body = <ItemsCards data={data} itemsOn={itemsOn} today={today} onToggle={toggle} onOpen={openItem} />
  else body = fallback('A Evolução acompanha hábitos, e esta página não tem hábitos. Mostrando os itens com data dos próximos 30 dias.')

  return (
    <>
      {body}
      <ItemDialog target={target} onClose={() => setTarget(null)} onOpenDay={setOpenDay} />
      <DayDialog date={openDay} onOpenChange={(o) => !o && setOpenDay(null)} />
      {moonAt && <MoonDialog open onOpenChange={(o) => !o && setMoonAt(null)} date={moonAt} />}
      <TaskDialog task={editing} draft={draft} onOpenChange={(o) => {
        if (!o) {
          setEditing(null)
          setDraft(null)
        }
      }} />
    </>
  )
}

/** Próximos 30 dias, um registro por dia em que o item aparece. */
function upcoming(itemsOn: (iso: string) => CalendarItem[], today: string) {
  const out: { iso: string; item: CalendarItem }[] = []
  for (let i = 0; i < 30; i++) {
    const iso = addDaysISO(today, i)
    for (const item of itemsOn(iso)) out.push({ iso, item })
  }
  return out
}
const KIND = { event: 'Compromisso', task: 'Tarefa', routine: 'Rotina', habit: 'Hábito' } as const
const dayLabel = (iso: string, today: string) => (iso === today ? 'Hoje' : iso === addDaysISO(today, 1) ? 'Amanhã' : capitalize(longDayFmt.format(noon(iso))))

function ItemsTable({ data, itemsOn, today, onToggle, onOpen }: { data: CalendarData; itemsOn: (iso: string) => CalendarItem[]; today: string; onToggle: (i: CalendarItem, iso: string, v: boolean) => void; onOpen: (i: CalendarItem, iso: string) => void }) {
  const rows = upcoming(itemsOn, today).slice(0, 200)
  return (
    <Card>
      <div className="overflow-x-auto">
        <table className="pend-table">
          <thead>
            <tr>
              <th scope="col">Item</th>
              <th scope="col">Quando</th>
              <th scope="col">Tipo</th>
              <th scope="col">Pilar</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ iso, item }) => (
              <tr key={`${iso}-${item.key}`} style={itemStyle(item)}>
                <td>
                  <span className="name-block">
                    {item.checkable && <Checkbox checked={item.done} onChange={(v) => onToggle(item, iso, v)} label={`Concluir: ${item.title}`} />}
                    <button type="button" className="pend-title" onClick={() => onOpen(item, iso)}>
                      {item.title}
                    </button>
                  </span>
                  <ItemChips kind={item.kind} id={item.id} data={data} />
                </td>
                <td className="whitespace-nowrap">
                  {dayLabel(iso, today)}
                  {item.start ? ` · ${item.start}` : ''}
                </td>
                <td>{KIND[item.kind]}</td>
                <td>{item.pillar ? PILLARS[item.pillar].name : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!rows.length && <p className="m-0 text-sm text-muted">Nada com data nos próximos 30 dias.</p>}
    </Card>
  )
}

function ItemsCards({ data, itemsOn, today, onToggle, onOpen }: { data: CalendarData; itemsOn: (iso: string) => CalendarItem[]; today: string; onToggle: (i: CalendarItem, iso: string, v: boolean) => void; onOpen: (i: CalendarItem, iso: string) => void }) {
  const rows = upcoming(itemsOn, today).slice(0, 120)
  if (!rows.length) return <p className="m-0 text-sm text-muted">Nada com data nos próximos 30 dias.</p>
  return (
    <ul className="cards-grid">
      {rows.map(({ iso, item }) => (
        <li key={`${iso}-${item.key}`} className={`rich-card${item.done ? ' is-done' : ''}`} style={itemStyle(item)}>
          <div className="rich-card-head">
            <span className="rich-card-kicker">
              <span>{item.pillar ? PILLARS[item.pillar].name : 'Sem pilar'}</span>
              <span>{KIND[item.kind]}</span>
            </span>
            <span className="flex items-start gap-2">
              {item.checkable && <Checkbox checked={item.done} onChange={(v) => onToggle(item, iso, v)} label={`Concluir: ${item.title}`} />}
              <button type="button" className="rich-card-title" onClick={() => onOpen(item, iso)}>
                {item.title}
              </button>
            </span>
          </div>
          <div className="rich-card-body">
            <span className="text-xs text-muted">
              {dayLabel(iso, today)}
              {item.start ? ` · ${item.start}` : ''}
            </span>
            {item.checkable && (
              <span className="rich-card-bar" aria-hidden="true">
                <i style={{ width: item.done ? '100%' : '8%' }} />
              </span>
            )}
            <ItemChips kind={item.kind} id={item.id} data={data} />
          </div>
        </li>
      ))}
    </ul>
  )
}

