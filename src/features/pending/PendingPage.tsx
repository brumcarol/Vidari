import { useCallback, useMemo, useState } from 'react'
import * as Popover from '@radix-ui/react-popover'
import { ChevronDown, Plus } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { useCollection, useInsert, useUpdate } from '@/data/hooks'
import { Button, Card, PillGroup } from '@/design-system/components'
import { calendarItemsOn, type CalendarItem } from '@/domain/calendar'
import { useToggleTaskOn } from '@/domain/calendar-hooks'
import { onlyTasks } from '@/domain/catalog'
import { CALENDAR_VIEWS, type Task, type TaskArea } from '@/domain/entities'
import { PILLAR_KEYS, PILLARS } from '@/domain/pillars'
import { AREA_LABELS, describeRepeat, nextOccurrence, PENDING_SCOPES, pendingGroups, type PendingScope } from '@/domain/tasks'
import { todayISO } from '@/lib/format'
import { DayView } from '../calendar/DayView'
import { WeekView } from '../calendar/WeekView'
import { AgendaView } from '../catalog/Agenda'
import { CountdownView, type CountdownCandidate } from '../catalog/Countdown'
import { ForeignView } from '../catalog/ForeignView'
import { allViewOptions, type AnyView } from '../catalog/options'
import { TimelineView } from '../catalog/Timeline'
import { YearView } from '../catalog/YearView'
import { PageHeader } from '../common/PageHeader'
import { usePageViews, ViewsMenu, ViewTabs } from '../common/PageViews'
import { DayDialog } from '../day/DayDialog'
import { DESTINATIONS } from '../inbox/inbox'
import { MoonDialog } from '../moon/MoonDialog'
import { TaskDialog, type TaskDraft } from './TaskDialog'
import { BlocksView, BoardView, CalendarGridView, CardsView, GalleryView, KanbanView, ListView, MoodboardView, PostersView, TableView, type PendingViewProps } from './views'
import { BulletView, FocusView, MatrixView, PillarColumnsView } from './views-more'
import { SearchBox } from '../common/SearchBox'
import { matchesItem } from '@/lib/search'
import { usePeek } from '../item/peek'

const IDS = ['list', 'table', 'kanban', 'board', 'cards', 'gallery', 'moodboard', 'posters', 'calendar', 'week', 'day', 'timeline', 'agenda', 'year', 'matrix', 'focus', 'bullet', 'pillars', 'blocks', 'countdown'] as const
type PView = (typeof IDS)[number] | AnyView
const OPTIONS = allViewOptions(IDS)
const isOwn = (v: PView) => (IDS as readonly string[]).includes(v)
const DEFAULTS: PView[] = ['list', 'table', 'kanban']
/** visualizações que usam os grupos (e por isso mostram os botões de período) */
const LISTS: Partial<Record<PView, (p: PendingViewProps) => React.JSX.Element>> = {
  list: ListView,
  table: TableView,
  kanban: KanbanView,
  cards: CardsView,
  gallery: GalleryView,
  moodboard: MoodboardView,
  posters: PostersView,
  board: BoardView,
  matrix: MatrixView,
  pillars: PillarColumnsView,
  blocks: BlocksView,
}
/** visualizações com a própria navegação de datas */
const OWN: Partial<Record<PView, (p: PendingViewProps) => React.JSX.Element>> = {
  calendar: CalendarGridView,
  focus: FocusView,
  bullet: BulletView,
}
/** Todas as visualizações abrem em “Todas” (pedido dela, 09/12). */
const scopeFor = (): PendingScope => 'todas'
const AREAS = DESTINATIONS.map((d) => d.value)
const DAY_START = 7 * 60
const DAY_END = 23 * 60

/** Pendências: tudo o que precisa ser feito, de todas as páginas. */
export function PendingPage() {
  const page = pageByKey('pendencias')!
  const today = todayISO()
  const tasksQ = useCollection('tasks')
  const logsData = useCollection('task_logs').data
  const logs = useMemo(() => logsData ?? [], [logsData])
  const update = useUpdate('tasks')
  const insert = useInsert('tasks')
  const toggleOn = useToggleTaskOn()
  const views = usePageViews('pendencias', 'tasks', OPTIONS, DEFAULTS)
  const [picked, setPicked] = useState<PView | null>(null)
  const view: PView = picked && views.enabled.includes(picked) ? picked : (views.enabled[0] ?? 'list')
  const [scope, setScope] = useState<PendingScope | null>(null)
  const activeScope = scope ?? scopeFor()
  const [areas, setAreas] = useState<TaskArea[]>(() => { const p = new URLSearchParams(window.location.search).get('pagina') as TaskArea | null; return p && AREAS.includes(p as never) ? [p] : [] })
  const [pillar, setPillar] = useState('')
  const [find, setFind] = useState('')
  const [editing, setEditing] = useState<Task | null>(null)
  const [draft, setDraft] = useState<TaskDraft | null>(null)
  const [date, setDate] = useState(today)
  const [year, setYear] = useState(Number(today.slice(0, 4)))
  const [openDay, setOpenDay] = useState<string | null>(null)
  const [moonAt, setMoonAt] = useState<Date | null>(null)

  const tasks = useMemo(
    () => (tasksQ.data ?? []).filter((t) => t.area !== 'inbox' && (!areas.length || areas.includes(t.area)) && (!pillar || (pillar === 'none' ? !t.pillar : t.pillar === pillar)) && matchesItem(t, find)),
    [tasksQ.data, areas, pillar, find],
  )
  const groups = useMemo(() => pendingGroups(tasks, logs, activeScope, today), [tasks, logs, activeScope, today])
  const counts = useMemo(() => {
    const all = (tasksQ.data ?? []).filter((t) => t.area !== 'inbox')
    const g = pendingGroups(all, logs, 'hoje', today)
    return { late: g.find((x) => x.key === 'late')?.entries.length ?? 0, today: g.find((x) => x.key === today)?.entries.filter((e) => !e.done).length ?? 0 }
  }, [tasksQ.data, logs, today])

  const calData = useMemo(() => onlyTasks(tasks, logs), [tasks, logs])
  const itemsOn = useCallback((iso: string) => calendarItemsOn(calData, iso, null), [calData])
  const countOn = useCallback((iso: string) => calendarItemsOn(calData, iso, null).filter((i) => !i.done).length, [calData])
  const toggleItem = (item: CalendarItem, d: string, done: boolean) => {
    const t = tasks.find((x) => x.id === item.id)
    if (t) toggleOn(t, d, done)
  }
  const peek = usePeek((s) => s.open)
  const openItem = (item: CalendarItem, d?: string) => peek({ tipo: 'tarefa', id: item.id, data: d })
  const candidates = useMemo<CountdownCandidate[]>(
    () =>
      tasks
        .filter((t) => t.status !== 'cancelado' && t.status !== 'concluido')
        .map((t) => ({ t, d: nextOccurrence(t, today) }))
        .filter((x): x is { t: Task; d: string } => !!x.d && x.d >= today)
        .sort((a, b) => a.d.localeCompare(b.d))
        .map(({ t, d }) => ({ key: `t:${t.id}`, title: t.title, date: d, pillar: t.pillar ?? null, origin: [AREA_LABELS[t.area], describeRepeat(t)].filter(Boolean).join(' · ') })),
    [tasks, today],
  )
  const opts = views.optionsOf(view)
  const dayOpts = views.optionsOf('day')
  const List = LISTS[view]
  const Own = OWN[view]
  const props: PendingViewProps = {
    groups,
    tasks,
    logs,
    today,
    onToggle: toggleOn,
    onOpen: (t) => peek({ tipo: 'tarefa', id: t.id, data: t.dueDate ?? undefined }),
    onPatch: (t, patch) => update.mutate({ id: t.id, patch }),
    onNew: (d) => setDraft({ ...d, area: d.area && d.area !== 'inbox' ? d.area : undefined }),
    onQuickNew: (title) => {
      const area = areas.length === 1 && areas[0] !== 'inbox' ? areas[0]! : 'pendencias'
      insert.mutate({
        title,
        area,
        pillar: DESTINATIONS.find((d) => d.value === area)?.pillar ?? (pillar && pillar !== 'none' ? (pillar as Task['pillar']) : null),
        status: 'pendente',
        priority: null,
        dueDate: activeScope === 'hoje' ? today : null,
        dueTime: null,
        recurrence: null,
        views: [...CALENDAR_VIEWS],
        notes: null,
        completedAt: null,
        position: 0,
      })
    },
    options: opts,
    setOptions: (patch) => views.setOptions(view, patch),
  }
  const toggleArea = (a: TaskArea) => setAreas((list) => (list.includes(a) ? list.filter((x) => x !== a) : [...list, a]))

  return (
    <>
      <PageHeader page={page}>
        <p className="mb-0 mt-2 text-sm font-semibold text-ink" aria-live="polite">
          {counts.today === 0 ? 'Nada pendente para hoje.' : `${counts.today} para hoje.`}
          {counts.late > 0 && <span className="text-[color:var(--v-status-atrasado)]"> {counts.late === 1 ? '1 atrasada.' : `${counts.late} atrasadas.`}</span>}
        </p>
      </PageHeader>
      <div className="mx-auto flex max-w-[1240px] flex-col gap-4 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36">
        <div className="page-toolbar">
          <ViewTabs
            label="Visualização"
            options={OPTIONS}
            enabled={views.enabled}
            value={view}
            onChange={(v) => {
              setPicked(v)
              setScope(null)
            }}
          />
          <div className="flex flex-wrap items-center gap-1.5">
            <PagesMenu areas={areas} onToggle={toggleArea} onClear={() => setAreas([])} />
            <select className="select-sm" aria-label="Filtrar por pilar" value={pillar} onChange={(e) => setPillar(e.target.value)}>
              <option value="">Todos os pilares</option>
              {PILLAR_KEYS.map((k) => (
                <option key={k} value={k}>
                  {PILLARS[k].name}
                </option>
              ))}
              <option value="none">Sem pilar</option>
            </select>
          </div>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <ViewsMenu pageLabel="Pendências" options={OPTIONS} enabled={views.enabled} onToggle={views.toggle} onMove={views.move} />
            <Button size="sm" onClick={() => setDraft({ dueDate: activeScope === 'hoje' ? today : undefined })}>
              <Plus /> Nova pendência
            </Button>
          </div>
        </div>

        <div className="filter-bar">
          {List && (
            <PillGroup active={activeScope} className="scope-rule" role="group" aria-label="Período">
              {PENDING_SCOPES.map((s) => (
                <button key={s.value} type="button" className="chip" aria-pressed={activeScope === s.value} onClick={() => setScope(s.value)}>
                  {s.label}
                </button>
              ))}
            </PillGroup>
          )}
          <SearchBox label="Buscar em Pendências" value={find} onChange={setFind} />
        </div>

        {tasksQ.isLoading ? (
          <Card>
            <p className="m-0 text-sm text-muted">Carregando…</p>
          </Card>
        ) : (
          <>
            {List && (
              <Card>
                <List {...props} />
              </Card>
            )}
            {Own && (
              <Card>
                <Own {...props} />
              </Card>
            )}
            {view === 'week' && <WeekView data={calData} date={date} today={today} onDate={setDate} onOpenDay={setOpenDay} onOpenMoon={setMoonAt} onToggle={toggleItem} onOpenItem={openItem} />}
            {view === 'day' && (
              <DayView
                data={calData}
                date={date}
                today={today}
                dayStart={typeof dayOpts.dayStart === 'number' ? dayOpts.dayStart : DAY_START}
                dayEnd={typeof dayOpts.dayEnd === 'number' ? dayOpts.dayEnd : DAY_END}
                onChangeWindow={(s, e) => views.setOptions('day', { dayStart: s, dayEnd: e })}
                onDate={setDate}
                onOpenMoon={setMoonAt}
                onToggle={toggleItem}
                onOpenItem={openItem}
              />
            )}
            {view === 'timeline' && <TimelineView itemsOn={itemsOn} date={date} today={today} onDate={setDate} onOpenItem={openItem} onOpenDay={setOpenDay} onToggle={toggleItem} empty="Nenhuma pendência com horário nesta semana." />}
            {view === 'agenda' && <AgendaView data={calData} itemsOn={itemsOn} today={today} onToggle={toggleItem} onOpenItem={openItem} onOpenDay={setOpenDay} onOpenMoon={setMoonAt} />}
            {view === 'year' && (
              <YearView
                year={year}
                today={today}
                onYear={setYear}
                valueOf={countOn}
                describe={(n) => (n === 0 ? 'nada pendente' : n === 1 ? '1 pendência' : `${n} pendências`)}
                onOpenDay={setOpenDay}
                unit="pendências"
                note="Cada dia fica mais escuro quanto mais pendências em aberto ele tem."
              />
            )}
            {view === 'countdown' && (
              <Card>
                <CountdownView
                  candidates={candidates}
                  marked={Array.isArray(opts.marked) ? (opts.marked as string[]) : []}
                  onMarked={(keys) => views.setOptions('countdown', { marked: keys })}
                  showMoon={opts.moon === true}
                  onShowMoon={(v) => views.setOptions('countdown', { moon: v })}
                  today={today}
                  onOpen={(c) => peek({ tipo: 'tarefa', id: c.key.slice(2) })}
                  onEdit={(c) => peek({ tipo: 'tarefa', id: c.key.slice(2), edit: true })}
                />
              </Card>
            )}
            {!isOwn(view) && <ForeignView key={view} id={view} data={calData} today={today} options={opts} setOptions={(p) => views.setOptions(view, p)} />}
          </>
        )}
        <p className="m-0 text-xs text-muted">A faixa colorida é a cor do pilar (sem pilar fica cinza-lavanda). Prioridade com seta: ↑ Alta, = Média, ↓ Baixa. Itens da Caixa de entrada só aparecem aqui depois de organizados.</p>
      </div>
      <DayDialog date={openDay} onOpenChange={(o) => !o && setOpenDay(null)} />
      {moonAt && <MoonDialog open onOpenChange={(o) => !o && setMoonAt(null)} date={moonAt} />}
      <TaskDialog
        task={editing}
        draft={draft}
        onOpenChange={(o) => {
          if (!o) {
            setEditing(null)
            setDraft(null)
          }
        }}
      />
    </>
  )
}

/** “Páginas ▾”: um botão só, com caixinhas para escolher de quais páginas ver as pendências. */
function PagesMenu({ areas, onToggle, onClear }: { areas: TaskArea[]; onToggle: (a: TaskArea) => void; onClear: () => void }) {
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button type="button" className="select-sm is-menu" aria-label={`Páginas: ${areas.length ? areas.map((a) => AREA_LABELS[a]).join(', ') : 'todas'}`}>
          {!areas.length ? 'Todas as páginas' : areas.length === 1 ? AREA_LABELS[areas[0]!] : `${areas.length} páginas`} <ChevronDown className="h-3.5 w-3.5" aria-hidden />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content className="chip-menu" aria-label="Escolher as páginas" align="start" sideOffset={6} collisionPadding={12}>
          <p className="chip-menu-title">Páginas</p>
          <label className="pages-opt">
            <input type="checkbox" checked={!areas.length} onChange={onClear} /> Todas
          </label>
          {AREAS.map((a) => (
            <label key={a} className="pages-opt">
              <input type="checkbox" checked={areas.includes(a)} onChange={() => onToggle(a)} /> {AREA_LABELS[a]}
            </label>
          ))}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
