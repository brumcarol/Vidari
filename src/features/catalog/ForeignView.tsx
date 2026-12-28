import { roomLabel } from '@/domain/house'
import { useCallback, useMemo, useState } from 'react'
import { Info } from 'lucide-react'
import { useInsert, useUpdate } from '@/data/hooks'
import { Card, Checkbox } from '@/design-system/components'
import { calendarItemsOn, type CalendarData, type CalendarItem } from '@/domain/calendar'
import { useToggleCalendarItem, useToggleTaskOn } from '@/domain/calendar-hooks'
import { nextEventDate } from '@/domain/catalog'
import { CALENDAR_VIEWS, type Task, type TaskArea } from '@/domain/entities'
import { effectiveStatus, STATUSES, statusVar } from '@/domain/statuses'
import { describeHabit } from '@/domain/habits'
import { habitDueOn, weekStartOf } from '@/domain/habits'
import { PILLAR_KEYS, PILLARS, pillarVar, type PillarKey } from '@/domain/pillars'
import { describeRoutine, describeRoutineFull, routineDueOn } from '@/domain/routine'
import { AREA_LABELS, describeRepeat, nextOccurrence, pendingGroups, taskDoneOn } from '@/domain/tasks'
import { addDaysISO, dateWithWeekday, formatHM } from '@/lib/format'
import type { ViewTypeId } from '@/views/types'
import { DayView } from '../calendar/DayView'
import { ItemPencil } from '../calendar/ItemPencil'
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
import { EventChips, HabitChips, ItemChips, RoutineChips, TaskChips } from '../common/EditChips'
import { ItemBlocks } from '../common/ItemBlocks'
import { ListStyleSwitch, listStyleOf } from '../common/ListStyle'
import { NotionTable, type NCol, type NotionSettings } from '../common/NotionTable'
import { CoverCardsView, CoversView, DonutView, FeedView, ColorListView, FormView, GalleryGrid, GBlocks, GroupLanes, ITEM_VIEW_IDS, MoodView, PostersGrid, PosterFullView, RichCards, SheetView, type GItem } from './ItemViews'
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
  onEditTask,
  items,
  newItem,
  area = 'pendencias',
  notionList,
}: {
  id: ViewTypeId
  data: CalendarData
  today: string
  options: Record<string, unknown>
  setOptions: (patch: Record<string, unknown>) => void
  /** abre a tarefa do jeito da página (ex.: Caixa de entrada edita sem organizar) */
  onOpenTask?: (id: string) => void
  /** o lápis; sem isto, abre o editar de tarefa */
  onEditTask?: (id: string) => void
  /** as coisas da página (filmes, livros, hobbies…), para Planilha, Cartão com capa, Pôsteres e as outras */
  items?: GItem[]
  /** o Formulário cria uma coisa da página (sem isso, cria uma tarefa em `area`) */
  newItem?: { title: string; withDate?: boolean; create: (v: { title: string; date: string | null; pillar: PillarKey | null }) => void }
  area?: TaskArea
  /** só a Lista Notion (a página tem a sua lista colorida e a troca fica nela) */
  notionList?: boolean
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
  const insertTask = useInsert('tasks')
  const itemsOn = useCallback((iso: string) => calendarItemsOn(data, iso, null), [data])
  const countOn = useCallback((iso: string) => itemsOn(iso).filter((i) => i.kind !== 'routine' && i.kind !== 'habit').length, [itemsOn])
  const doneOn = useCallback((iso: string) => itemsOn(iso).filter((i) => i.done).length, [itemsOn])
  const openItem = (i: CalendarItem, iso: string) => (i.kind === 'task' && onOpenTask ? onOpenTask(i.id) : setTarget({ kind: i.kind, id: i.id, date: iso }))
  /** tocar abre a paginazinha; o lápis abre o editar (a Caixa de entrada tem o jeito dela de abrir) */
  const peekTask = (t: Task) => (onOpenTask ? onOpenTask(t.id) : setTarget({ kind: 'task', id: t.id, date: t.dueDate ?? today }))
  const editTask = (t: Task) => (onEditTask ? onEditTask(t.id) : setEditing(t))
  // só tarefas: as visualizações de tarefas funcionam por inteiro
  const taskOnly = data.tasks.length > 0 && !data.events.length && !data.routine.length && !data.habits.length
  const hasTasks = data.tasks.length > 0

  const taskProps: PendingViewProps = {
    groups: pendingGroups(data.tasks, data.taskLogs, 'todas', today),
    tasks: data.tasks,
    logs: data.taskLogs,
    today,
    onToggle: toggleTaskOn,
    onOpen: peekTask,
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
      rows.push({ id: `r:${b.id}`, name: b.title, sub: b.houseTaskId ? `Casa · ${describeRoutineFull(b)}` : `Rotina · ${describeRoutine(b)}`, pillar: b.pillar ?? null, isDone: (iso) => d.has(iso), isDue: (iso) => routineDueOn(b, iso) })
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
    const all = Object.fromEntries(PILLAR_KEYS.map((k) => [k, 0])) as Record<PillarKey, number>
    for (let i = 0; i < 7; i++)
      for (const it of itemsOn(addDaysISO(start, i))) {
        if (!it.pillar) continue
        all[it.pillar]++
        if (it.done) v[it.pillar]++
      }
    return { done: v, planned: all }
  }, [itemsOn, today])

  // as coisas desta página no formato das visões gerais (quando a página não manda as dela)
  const derived = useMemo<GItem[]>(() => {
    const out: GItem[] = []
    const pc = (p: PillarKey | null | undefined) => (p ? pillarVar(p) : 'var(--v-no-pillar)')
    const roomOf = (b: { houseTaskId?: string | null }) => {
      const rid = b.houseTaskId ? data.houseTasks?.find((t) => t.id === b.houseTaskId)?.roomId : null
      return (rid && data.houseRooms?.find((r) => r.id === rid)?.color) || null
    }
    const fmtWhen = (d: string | null, time?: string | null) => (d ? [d === today ? 'hoje' : dateWithWeekday(d), time].filter(Boolean).join(' · ') : null)
    for (const t of data.tasks) {
      if (t.status === 'cancelado' || (t.area === 'inbox' && !taskOnly)) continue
      const d = nextOccurrence(t, today) ?? t.dueDate ?? null
      const st = effectiveStatus(t, today)
      out.push({
        key: `t:${t.id}`, props: { scope: 'tarefa', id: t.id },
        title: t.title,
        color: pc(t.pillar),
        pillar: t.pillar ?? null,
        status: { label: STATUSES[st].label, color: statusVar(st) },
        edit: <TaskChips task={t} hide={['area']} />,
        facts: [
          { label: 'Página', value: AREA_LABELS[t.area] },
          { label: 'Quando', value: fmtWhen(d, t.dueTime) ?? 'sem prazo' },
          ...(describeRepeat(t) ? [{ label: 'Repete', value: describeRepeat(t)! }] : []),
        ],
        when: fmtWhen(d, t.dueTime),
        note: t.notes ?? null,
        done: taskDoneOn(t, d ?? today, data.taskLogs),
        onToggle: (v) => toggleTaskOn(t, d ?? today, v),
        onOpen: () => peekTask(t),
        onEdit: () => editTask(t),
      })
    }
    for (const e of data.events) {
      const d = nextEventDate(e, today)
      if (!d && e.date < today) continue
      out.push({
        key: `e:${e.id}`, props: { scope: 'compromisso', id: e.id },
        title: e.title,
        color: pc(e.pillar),
        pillar: e.pillar ?? null,
        status: { label: 'Compromisso' },
        edit: <EventChips event={e} />,
        facts: [
          { label: 'Quando', value: fmtWhen(d ?? e.date, e.allDay ? null : e.startTime) ?? '' },
          ...(e.location ? [{ label: 'Onde', value: e.location }] : []),
        ],
        when: fmtWhen(d ?? e.date, e.allDay ? null : e.startTime),
        onOpen: () => setTarget({ kind: 'event', id: e.id, date: d ?? e.date }),
        onEdit: () => setTarget({ kind: 'event', id: e.id, date: d ?? e.date, edit: true }),
      })
    }
    for (const h of data.habits.filter((x) => !x.archived)) {
      const done = data.habitLogs.some((l) => l.habitId === h.id && l.date === today && l.done)
      out.push({
        key: `h:${h.id}`, props: { scope: 'habito', id: h.id },
        title: h.name,
        color: pc(h.pillar),
        pillar: h.pillar ?? null,
        status: { label: done ? 'Feito hoje' : 'Hábito' },
        edit: <HabitChips habit={h} />,
        facts: [{ label: 'Frequência', value: describeHabit(h) }],
        done,
        onToggle: habitDueOn(h, today)
          ? (v) => {
              const it = itemsOn(today).find((i) => i.kind === 'habit' && i.id === h.id)
              if (it) toggle(it, today, v)
            }
          : undefined,
        onOpen: () => setTarget({ kind: 'habit', id: h.id, date: today }),
        onEdit: () => setTarget({ kind: 'habit', id: h.id, date: today, edit: true }),
      })
    }
    for (const b of data.routine) {
      const it = itemsOn(today).find((i) => i.kind === 'routine' && i.id === b.id)
      out.push({
        key: `r:${b.id}`, props: { scope: 'atividade', id: b.id },
        title: b.title,
        // da casa: a cor do cômodo (mesmo quando não é hoje)
        color: roomOf(b) ?? it?.color ?? pc(b.pillar),
        pillar: b.pillar ?? null,
        status: { label: 'Rotina' },
        edit: <RoutineChips block={b} />,
        facts: [{ label: 'Quando', value: b.houseTaskId ? describeRoutineFull(b) : describeRoutine(b) }],
        done: it?.done,
        onToggle: it?.checkable ? (v) => toggle(it, today, v) : undefined,
        onOpen: () => setTarget({ kind: 'routine', id: b.id, date: today }),
        onEdit: () => setTarget({ kind: 'routine', id: b.id, date: today, edit: true }),
      })
    }
    return out
  }, [data, today, taskOnly, itemsOn, toggle, toggleTaskOn, onOpenTask]) // eslint-disable-line react-hooks/exhaustive-deps
  const gItems = items ?? derived
  const emptyText = items ? 'Nada aqui ainda.' : 'Nada nesta página ainda.'
  const createTask = (v: { title: string; date: string | null; pillar: PillarKey | null }) =>
    insertTask.mutate({ title: v.title, area, pillar: v.pillar, status: 'pendente', priority: null, dueDate: v.date, dueTime: null, recurrence: null, views: [...CALENDAR_VIEWS], notes: null, completedAt: null, position: 0 })
  /** visões que, numa página de coisas (filmes, livros…), usam as coisas dela */
  const ON_ITEMS: readonly string[] = ['table', 'cards', 'blocks', 'gallery', 'moodboard', 'list', 'kanban', 'pillars', 'agenda']
  const cardsBar = (render: (l: typeof gItems) => React.ReactNode) => <SheetView layout="cards" items={gItems} empty={emptyText} stored={options.ntc as NotionSettings | undefined} onStore={(ntc) => setOptions({ ntc })} renderCards={render} />
  const itemBody = (): React.ReactNode => {
    switch (id) {
      case 'sheet':
      case 'table':
        return <SheetView items={gItems} empty={emptyText} stored={options.nt as NotionSettings | undefined} onStore={(nt) => setOptions({ nt })} />
      case 'covercards':
        return cardsBar((l) => <CoverCardsView items={l} empty={emptyText} />)
      case 'posters':
        return cardsBar((l) => <PostersGrid items={l} empty={emptyText} />)
      case 'gallery':
        return cardsBar((l) => <GalleryGrid items={l} empty={emptyText} />)
      case 'posterfull':
        return cardsBar((l) => <PosterFullView items={l} empty={emptyText} />)
      case 'covers':
        return cardsBar((l) => <CoversView items={l} empty={emptyText} />)
      case 'moodboard':
        return cardsBar((l) => <MoodView items={l} empty={emptyText} />)
      case 'list':
        return (
          <div className="flex flex-col gap-3">
            <ListStyleSwitch value={listStyleOf(options)} onChange={(v) => setOptions({ listStyle: v })} />
            {listStyleOf(options) === 'notion' ? <SheetView layout="list" items={gItems} empty={emptyText} stored={options.ntl as NotionSettings | undefined} onStore={(ntl) => setOptions({ ntl })} /> : cardsBar((l) => <ColorListView items={l} empty={emptyText} />)}
          </div>
        )
      case 'feed':
      case 'agenda':
        return cardsBar((l) => <FeedView items={l} empty={emptyText} />)
      case 'donut':
        return <DonutView items={gItems} empty={emptyText} unit={items ? 'itens' : 'coisas'} />
      case 'form':
        // numa página de coisas sem como criar a coisa aqui, nada de criar pendência por engano
        if (items && !newItem) return <p className="m-0 py-6 text-center text-sm text-muted">Use o botão de criar desta página.</p>
        return <FormView title={newItem?.title ?? `Nova pendência (${AREA_LABELS[area]})`} withDate={newItem?.withDate ?? true} onCreate={newItem?.create ?? createTask} />
      case 'cards':
        return cardsBar((l) => <RichCards items={l} empty={emptyText} />)
      case 'blocks':
        return cardsBar((l) => <GBlocks items={l} empty={emptyText} />)
      case 'kanban':
        return <GroupLanes items={gItems} by="status" empty={emptyText} />
      case 'pillars':
        return <GroupLanes items={gItems} by="pillar" empty={emptyText} />
      default:
        return null
    }
  }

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
  const itemView = (ITEM_VIEW_IDS as readonly string[]).includes(id) && !(id === 'posters' && !items && hasTasks)
  // Galeria, Pôsteres, Capas e Moodboard sem a moldura branca (como em Filmes)
  if (itemView || (items && ON_ITEMS.includes(id))) body = ['gallery', 'posters', 'covers', 'moodboard', 'posterfull', 'covercards', 'feed'].includes(id) ? itemBody() : <Card>{itemBody()}</Card>
  // Calendário (o antigo Mensal junto): numa página só de tarefas, as tarefas pelo prazo; nas outras, o mês com tudo
  else if ((id === 'calendar' || id === 'month') && taskOnly)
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
  } else if (id === 'timeline') body = <TimelineView itemsOn={itemsOn} date={date} today={today} onDate={setDate} onOpenItem={openItem} onOpenDay={setOpenDay} onToggle={toggle} />
  else if (id === 'list' && notionList)
    body = <ItemsTable layout="list" data={data} itemsOn={itemsOn} today={today} onToggle={toggle} onOpen={openItem} stored={options.ntl as NotionSettings | undefined} onStore={(ntl) => setOptions({ ntl })} />
  else if (id === 'list')
    body = (
      <div className="flex flex-col gap-3">
        <ListStyleSwitch value={listStyleOf(options)} onChange={(v) => setOptions({ listStyle: v })} />
        {listStyleOf(options) === 'notion' ? (
          <ItemsTable layout="list" data={data} itemsOn={itemsOn} today={today} onToggle={toggle} onOpen={openItem} stored={options.ntl as NotionSettings | undefined} onStore={(ntl) => setOptions({ ntl })} />
        ) : (
          <AgendaView data={data} itemsOn={itemsOn} today={today} onToggle={toggle} onOpenItem={openItem} onOpenDay={setOpenDay} onOpenMoon={setMoonAt} />
        )}
      </div>
    )
  else if (id === 'agenda') body = <AgendaView data={data} itemsOn={itemsOn} today={today} onToggle={toggle} onOpenItem={openItem} onOpenDay={setOpenDay} onOpenMoon={setMoonAt} />
  else if (id === 'year') body = <YearView year={year} today={today} onYear={setYear} valueOf={countOn} describe={(n) => (n === 0 ? 'nada marcado' : n === 1 ? '1 item' : `${n} itens`)} onOpenDay={setOpenDay} unit="itens" note="Cada dia fica mais escuro quanto mais coisas marcadas ele tem (sem contar rotina e hábitos)." />
  else if (id === 'heatmap')
    body = (
      <Card>
        <HeatmapYear year={year} today={today} onYear={setYear} valueOf={doneOn} describe={(n) => (n === 0 ? 'nada feito' : n === 1 ? '1 coisa feita' : `${n} coisas feitas`)} color="var(--v-brand)" unit="feitas" label="Mapa de calor do que foi feito" />
      </Card>
    )
  else if (id === 'moonwheel') body = <MoonWheelView date={date} today={today} onDate={setDate} itemsOn={itemsOn} onOpenDay={setOpenDay} onOpenMoon={setMoonAt} onOpenItem={openItem} onToggle={toggle} phases={options.phases === 4 ? 4 : 8} onPhases={(n) => setOptions({ phases: n })} />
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
          onEdit={(c) => setTarget({ kind: c.key.startsWith('e:') ? 'event' : 'task', id: c.key.slice(2), date: c.date, edit: true })}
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
        onEdit={(key) => setTarget({ kind: key[0] === 'h' ? 'habit' : key[0] === 'r' ? 'routine' : 'task', id: key.slice(2), date: today, edit: true })}
      />
    ) : (
      fallback('A corrente acompanha o que se repete (hábitos, rotina e tarefas repetidas), e esta página não tem nada assim.')
    )
  else if (id === 'balance')
    body = (
      <Card>
        <PillarRadar values={balance.done} planned={balance.planned} label="Equilíbrio dos pilares nesta semana" />
        <p className="mb-0 mt-2 text-xs text-muted">Cada anel é um pilar: quanto do que estava marcado para esta semana já foi feito.</p>
      </Card>
    )
  else if (id === 'table') body = <ItemsTable data={data} itemsOn={itemsOn} today={today} onToggle={toggle} onOpen={openItem} stored={options.nt as NotionSettings | undefined} onStore={(nt) => setOptions({ nt })} />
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
              sub: [iso === today ? 'hoje' : dateWithWeekday(iso), formatHM(item.start)].filter(Boolean).join(' · '),
              done: item.done,
              checkable: item.checkable,
              onToggle: (v: boolean) => toggle(item, iso, v),
              onOpen: () => openItem(item, iso),
              onEdit: () => setTarget({ kind: item.kind, id: item.id, date: iso, edit: true }),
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
const KIND = { event: 'Compromisso', task: 'Tarefa', routine: 'Rotina', habit: 'Hábito', workout: 'Treino', meal: 'Refeição', shop: 'Lista de compras', visit: 'Visita', care: 'Saúde', spirit: 'Espiritualidade', fav: 'Favoritos do Mês', plan: 'Planejamento', central: 'Datas' } as const
const dayLabel = (iso: string, today: string) => (iso === today ? 'Hoje' : iso === addDaysISO(today, 1) ? 'Amanhã' : capitalize(longDayFmt.format(noon(iso))))

function ItemsTable({ data, itemsOn, today, onToggle, onOpen, stored, onStore, layout }: { layout?: 'table' | 'list'; data: CalendarData; itemsOn: (iso: string) => CalendarItem[]; today: string; onToggle: (i: CalendarItem, iso: string, v: boolean) => void; onOpen: (i: CalendarItem, iso: string) => void; stored?: NotionSettings; onStore?: (s: NotionSettings) => void }) {
  const rows = upcoming(itemsOn, today).slice(0, 200)
  if (!rows.length) return <p className="m-0 text-sm text-muted">Nada com data nos próximos 30 dias.</p>
  type Row = (typeof rows)[number]
  const columns: NCol<Row>[] = [
    {
      key: 'name',
      label: 'Item',
      fixed: true,
      sort: (r) => r.item.title.toLocaleLowerCase('pt-BR'),
      cell: ({ iso, item }) => (
        <>
          <span className="name-block">
            <button type="button" className="pend-title" onClick={() => onOpen(item, iso)}>
              {item.title}
            </button>
            <ItemPencil item={item} date={iso} className="ml-auto" />
          </span>
          <ItemChips kind={item.kind} id={item.id} data={data} />
        </>
      ),
    },
    {
      key: 'when',
      label: 'Quando',
      sort: (r) => `${r.iso} ${r.item.start ?? '99'}`,
      group: (r) => ({ key: r.iso, label: dayLabel(r.iso, today), order: Number(r.iso.replaceAll('-', '')) }),
      cell: (r) => (
        <span className="whitespace-nowrap">
          {dayLabel(r.iso, today)}
          {r.item.start ? ` · ${formatHM(r.item.start)}` : ''}
        </span>
      ),
    },
    { key: 'kind', label: 'Tipo', sort: (r) => KIND[r.item.kind], group: (r) => ({ key: r.item.kind, label: KIND[r.item.kind] }), filter: (r) => ({ key: r.item.kind, label: KIND[r.item.kind] }), cell: (r) => KIND[r.item.kind] },
    {
      key: 'pillar',
      label: 'Pilar',
      sort: (r) => (r.item.pillar ? PILLARS[r.item.pillar].name : 'zz'),
      group: (r) => ({ key: r.item.pillar ?? '—', label: r.item.pillar ? PILLARS[r.item.pillar].name : 'Sem pilar' }),
      filter: (r) => ({ key: r.item.pillar ?? '—', label: r.item.pillar ? PILLARS[r.item.pillar].name : 'Sem pilar' }),
      cell: (r) => (r.item.pillar ? PILLARS[r.item.pillar].name : '—'),
    },
  ]
  // na Casa: agrupar, filtrar e classificar por cômodo
  if (data.houseRooms?.length) {
    const roomName = new Map<string, string>()
    for (const b of data.routine) {
      const rid = b.houseTaskId ? data.houseTasks?.find((t) => t.id === b.houseTaskId)?.roomId : null
      const r = rid ? data.houseRooms.find((x) => x.id === rid) : null
      if (r) roomName.set(b.id, roomLabel(r))
    }
    const roomOf = (r: Row) => (r.item.kind === 'routine' ? roomName.get(r.item.id) : undefined) ?? 'Sem cômodo'
    const order = (name: string) => {
      const i = data.houseRooms!.findIndex((x) => roomLabel(x) === name)
      return i < 0 ? 999 : i
    }
    columns.push({
      key: 'room',
      label: 'Cômodo',
      sort: (r) => String(order(roomOf(r))).padStart(3, '0'),
      group: (r) => ({ key: roomOf(r), label: roomOf(r), order: order(roomOf(r)) }),
      filter: (r) => ({ key: roomOf(r), label: roomOf(r) }),
      cell: (r) => roomOf(r),
    })
  }
  return (
    <NotionTable
      layout={layout}
      label={layout === 'list' ? 'Lista' : 'Tabela'}
      rows={rows}
      columns={columns}
      rowKey={(r) => `${r.iso}-${r.item.key}`}
      rowStyle={(r) => itemStyle(r.item)}
      rowClass={(r) => r.item.done && 'is-done'}
      lead={(r) => (r.item.checkable ? <Checkbox checked={r.item.done} onChange={(v) => onToggle(r.item, r.iso, v)} label={`Concluir: ${r.item.title}`} /> : null)}
      searchText={(r) => `${r.item.title} ${KIND[r.item.kind]} ${r.item.pillar ? PILLARS[r.item.pillar].name : ''}`}
      countLabel={(n) => (n === 1 ? '1 item' : `${n} itens`)}
      stored={stored}
      onStore={onStore}
    />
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
              <ItemPencil item={item} date={iso} className="ml-auto" />
            </span>
          </div>
          <div className="rich-card-body">
            <span className="text-xs text-muted">
              {dayLabel(iso, today)}
              {item.start ? ` · ${formatHM(item.start)}` : ''}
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

