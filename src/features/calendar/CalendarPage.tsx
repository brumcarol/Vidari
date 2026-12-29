import { useCallback, useMemo, useState } from 'react'
import { useNavigate, useSearch } from '@tanstack/react-router'
import * as Popover from '@radix-ui/react-popover'
import { Plus } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { useCollection } from '@/data/hooks'
import { calendarItemsOn, type CalendarData, type CalendarItem } from '@/domain/calendar'
import type { RoutineBlock } from '@/domain/entities'
import { leafKeys, stepTree } from '@/domain/mini-routines'
import { useToggleRoutine } from '@/domain/day'
import { TaskDialog, type TaskDraft } from '../pending/TaskDialog'
import { RoutineDialog, type RoutineDraft } from '../routine/RoutineDialog'
import { RoutineListView, RoutineTableView } from '../routine/views-more'
import { nextEventDate } from '@/domain/catalog'
import { AREA_LABELS, describeRepeat, nextOccurrence } from '@/domain/tasks'
import { useCalendarData, useToggleCalendarItem } from '@/domain/calendar-hooks'
import { todayISO } from '@/lib/format'
import { TripDialog } from '../food/TripDialog'
import { useDayMarks } from './useDayMarks'
import { CityInvite } from '../weather/WeatherParts'
import { PageHeader } from '../common/PageHeader'
import { usePageViews, ViewsMenu, ViewTabs } from '../common/PageViews'
import { StyledList } from '../common/ListStyle'
import type { NotionSettings } from '../common/NotionTable'
import { AgendaView } from '../catalog/Agenda'
import { CountdownView, type CountdownCandidate } from '../catalog/Countdown'
import { MoonWheelView } from '../catalog/MoonWheel'
import { ForeignView } from '../catalog/ForeignView'
import { ALL_VIEW_IDS, allViewOptions, type AnyView } from '../catalog/options'
import { TimelineView } from '../catalog/Timeline'
import { YearView } from '../catalog/YearView'
import { EventsListView, EventsTableView } from './EventsList'
import { DayDialog } from '../day/DayDialog'
import { MoonDialog } from '../moon/MoonDialog'
import { DayView } from './DayView'
import { EventDialog, type EventDraft } from './EventDialog'
import { ItemDialog, type ItemTarget } from './ItemDialog'
import { MonthView } from './MonthView'
import { WeekView } from './WeekView'
import { MonthListView } from './MonthListView'
import { WeekHoursView } from './WeekHoursView'
import { usePeek } from '../item/peek'
import { SearchBox } from '../common/SearchBox'
import { matchesItem } from '@/lib/search'
import { FolgaMenu } from './Folga'
import { LevelMenu, levelsIn } from './LevelMenu'
import { MONTH_LEVELS, WEEK_LEVELS, type CalLevel } from '@/domain/calendar-rules'

const IDS = ['month', 'week', 'day', 'monthlist', 'weekhours', 'timeline', 'agenda', 'year', 'moonwheel', 'countdown', 'list', 'table'] as const
type OwnView = (typeof IDS)[number]
type CalView = OwnView | AnyView
const OWN_URL = { mes: 'month', semana: 'week', dia: 'day', 'lista-do-mes': 'monthlist', 'semana-em-horas': 'weekhours', linha: 'timeline', agenda: 'agenda', ano: 'year', roda: 'moonwheel', contagem: 'countdown', lista: 'list', tabela: 'table' } as const
// as visualizações de outras páginas usam o próprio nome no endereço
const URL_VIEW = { ...Object.fromEntries(ALL_VIEW_IDS.map((id) => [id, id])), ...OWN_URL } as Record<string, CalView>
const VIEW_URL = Object.fromEntries(Object.entries(URL_VIEW).map(([k, v]) => [v, k])) as Record<CalView, string>
const isOwn = (v: CalView): v is OwnView => (IDS as readonly string[]).includes(v)

export type CalendarSearch = {
  visao?: string
  data?: string
}
export const validateCalendarSearch = (s: Record<string, unknown>): CalendarSearch => ({
  // o endereço antigo da aba Rotina (?aba=rotina) abre a diária, onde a rotina do dia mora agora
  visao: typeof s.visao === 'string' && s.visao in URL_VIEW ? s.visao : s.aba === 'rotina' ? 'dia' : undefined,
  data: typeof s.data === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s.data) ? s.data : undefined,
})

const OPTIONS = allViewOptions(IDS, { list: 'compromissos', table: 'compromissos' }, { month: 'Mensal' })
const DEFAULTS: CalView[] = ['month', 'week', 'day']
const DAY_START = 7 * 60
const DAY_END = 23 * 60

const byTime = (a: RoutineBlock, b: RoutineBlock) => (a.startTime ?? '99').localeCompare(b.startTime ?? '99') || a.position - b.position

/**
 * Calendário: tudo junto, de todas as páginas, sem abas.
 * Mensal = o que tem data; Semanal = + o que é de um dia da semana; Diária = tudo, com a rotina do dia e os passos.
 */
export function CalendarPage() {
  const page = pageByKey('calendario')!
  return (
    <>
      <PageHeader page={page} />
      <div className="mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36">
        <CalendarBoard />
      </div>
    </>
  )
}

export type CalendarScope = {
  /** chave das preferências das visualizações */
  key: string
  label: string
  path: string
  filter: (d: CalendarData) => CalendarData
  /** o que o mês e a semana mostram enquanto ela não escolher */
  levels?: CalLevel[]
  /** botão de criar próprio (ex.: Sessão de estudo) no lugar do "+ Novo" */
  create?: (date: string) => React.ReactNode
  /** abrir um compromisso de um jeito próprio (ex.: a ficha da sessão de estudo) */
  openEvent?: (id: string, date: string) => boolean
}

/**
 * As visualizações do Calendário. Sem `scope`, é o Calendário geral (tudo junto);
 * com `scope`, as mesmas visualizações filtradas (ex.: o Calendário de Estudos).
 */
export function CalendarBoard({ scope }: { scope?: CalendarScope } = {}) {
  const today = todayISO()
  const search = validateCalendarSearch(useSearch({ strict: false }) as Record<string, unknown>)
  const navigate = useNavigate()
  const views = usePageViews(scope?.key ?? 'calendario', 'events', OPTIONS, DEFAULTS)
  const wanted = search.visao ? URL_VIEW[search.visao] : null
  const view: CalView = wanted && views.enabled.includes(wanted) ? wanted : (views.enabled[0] ?? 'month')
  const date = search.data ?? today
  const go = (next: { view?: CalView; date?: string }) =>
    void navigate({
      to: scope?.path ?? '/calendario',
      search: { visao: VIEW_URL[next.view ?? view], data: next.date ?? date },
      replace: true,
    } as never)

  const { data: rawData } = useCalendarData()
  const marks = useDayMarks()
  const [trip, setTrip] = useState(false)
  const filter = scope?.filter
  const allData = useMemo(() => (filter ? filter(rawData) : rawData), [rawData, filter])
  const [find, setFind] = useState('')
  const data = useMemo(
    () => (find.trim() ? { ...allData, events: allData.events.filter((x) => matchesItem(x, find)), tasks: allData.tasks.filter((x) => matchesItem(x, find)), routine: allData.routine.filter((x) => matchesItem(x, find)), habits: allData.habits.filter((x) => matchesItem(x, find)) } : allData),
    [allData, find],
  )
  const toggle = useToggleCalendarItem(data.tasks)
  const [taskDraft, setTaskDraft] = useState<TaskDraft | null>(null)
  const [routineDraft, setRoutineDraft] = useState<RoutineDraft | null>(null)
  const [editingBlock, setEditingBlock] = useState<RoutineBlock | null>(null)
  const peekOpen = usePeek((s) => s.open)
  const toggleRoutine = useToggleRoutine()
  const minisData = useCollection('mini_routines').data
  const routineBlocks = useMemo(() => [...data.routine].sort(byTime), [data.routine])
  const onToggleBlock = (b: RoutineBlock, iso: string, done: boolean) => {
    if (iso > today) return
    const log = data.routineLogs.find((l) => l.routineBlockId === b.id && l.date === iso)
    const leaves = b.steps?.length ? leafKeys(stepTree(b.steps, minisData ?? [])) : []
    toggleRoutine(b.id, iso, log?.id ?? null, done, leaves.length ? (done ? leaves : []) : undefined)
  }
  const newDate = (view === 'month' || view === 'monthlist') && date.slice(0, 7) !== today.slice(0, 7) ? `${date.slice(0, 7)}-01` : date
  const [openDay, setOpenDay] = useState<string | null>(null)
  const [moonAt, setMoonAt] = useState<Date | null>(null)
  const [draft, setDraft] = useState<EventDraft | null>(null)
  const [target, setTarget] = useState<ItemTarget | null>(null)
  const openItem = (item: CalendarItem, d: string) => {
    if (item.kind === 'event' && scope?.openEvent?.(item.id, d)) return
    setTarget({ kind: item.kind, id: item.id, date: d })
  }

  const itemsOn = useCallback((iso: string) => calendarItemsOn(data, iso, null), [data])
  // roda lunar: compromissos, tarefas e rituais; ano: só compromissos e tarefas (a rotina e os hábitos deixariam todo dia igual)
  const busyData = useMemo(() => ({ ...data, routine: data.routine.filter((b) => b.spiritual), habits: [] }), [data])
  const busyOn = useCallback((iso: string) => calendarItemsOn(busyData, iso, null), [busyData])
  const countOn = useCallback((iso: string) => busyOn(iso).filter((i) => i.kind !== 'routine').length, [busyOn])
  const candidates = useMemo<CountdownCandidate[]>(() => {
    const out: CountdownCandidate[] = []
    for (const e of data.events) {
      const d = nextEventDate(e, today)
      if (d) out.push({ key: `e:${e.id}`, title: e.title, date: d, pillar: e.pillar ?? null, origin: ['Compromisso', describeRepeat({ recurrence: e.recurrence, dueDate: e.date })].filter(Boolean).join(' · ') })
    }
    for (const t of data.tasks) {
      if (t.area === 'inbox' || t.status === 'cancelado' || t.status === 'concluido') continue
      const d = nextOccurrence(t, today)
      if (d && d >= today) out.push({ key: `t:${t.id}`, title: t.title, date: d, pillar: t.pillar ?? null, origin: [AREA_LABELS[t.area], describeRepeat(t)].filter(Boolean).join(' · ') })
    }
    return out.sort((a, b) => a.date.localeCompare(b.date))
  }, [data.events, data.tasks, today])
  // visualizações de outras páginas: tudo do calendário, menos a caixa de entrada
  const foreignData = useMemo(() => ({ ...data, tasks: data.tasks.filter((t) => t.area !== 'inbox') }), [data])
  const cdOpts = views.optionsOf('countdown')
  const dayOpts = views.optionsOf('day')
  const dayStart = typeof dayOpts.dayStart === 'number' ? dayOpts.dayStart : DAY_START
  const dayEnd = typeof dayOpts.dayEnd === 'number' ? dayOpts.dayEnd : DAY_END

  // mês e semana: mensal, semanal e diário, cada um ligado ou não (a escolha fica em cada visão); a diária mostra sempre os três
  const leveled = view === 'month' || view === 'monthlist' || view === 'week' || view === 'weekhours'
  const levels = levelsIn(views.optionsOf(view), scope?.levels ?? (view === 'week' || view === 'weekhours' ? WEEK_LEVELS : MONTH_LEVELS))

  return (
    <>
        <div className="page-toolbar">
          <ViewTabs label={scope ? `Visão do ${scope.label}` : 'Visão do calendário'} options={OPTIONS} enabled={views.enabled} value={view} onChange={(v) => go({ view: v })} />
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <SearchBox className="tb-search" label={`Buscar no ${scope?.label ?? 'Calendário'}`} value={find} onChange={setFind} />
            {leveled && <LevelMenu value={levels} onChange={(v) => views.setOptions(view, { levels: v })} />}
            <ViewsMenu pageLabel={scope?.label ?? 'Calendário'} options={OPTIONS} enabled={views.enabled} onToggle={views.toggle} onMove={views.move} />
            {!scope && <FolgaMenu date={date} />}
            {scope?.create ? (
              scope.create(newDate)
            ) : (
              <NewMenu
                onTrip={() => setTrip(true)}
                onEvent={() => setDraft({ date: newDate })}
                onTask={() => setTaskDraft({ dueDate: newDate })}
                onRoutine={() => setRoutineDraft({ frequency: view === 'month' ? 'mensal' : view === 'week' ? 'semanal' : 'diario' })}
              />
            )}
          </div>
        </div>
        {!scope && <CityInvite />}

        {view === 'month' && <MonthView data={data} levels={levels} date={date} today={today} onDate={(d) => go({ date: d })} onOpenDay={setOpenDay} onOpenMoon={setMoonAt} onToggle={toggle} onOpenItem={openItem} marks={scope ? undefined : marks} />}
        {view === 'week' && <WeekView data={data} levels={levels} date={date} today={today} onDate={(d) => go({ date: d })} onOpenDay={setOpenDay} onOpenMoon={setMoonAt} onToggle={toggle} onOpenItem={openItem} marks={scope ? undefined : marks} />}
        {view === 'day' && (
          <DayView
            data={data}
            date={date}
            today={today}
            dayStart={dayStart}
            dayEnd={dayEnd}
            onChangeWindow={(s, e) => views.setOptions('day', { dayStart: s, dayEnd: e })}
            onDate={(d) => go({ date: d })}
            onOpenMoon={setMoonAt}
            onToggle={toggle}
            onOpenItem={openItem}
            onlyDay={!!scope}
          />
        )}
        {view === 'monthlist' && <MonthListView data={data} levels={levels} date={date} today={today} onDate={(d) => go({ date: d })} onOpenDay={setOpenDay} onToggle={toggle} onOpenItem={openItem} />}
        {view === 'weekhours' && <WeekHoursView data={data} levels={levels} date={date} today={today} dayStart={dayStart} dayEnd={dayEnd} onDate={(d) => go({ date: d })} onOpenDay={setOpenDay} onToggle={toggle} onOpenItem={openItem} />}
        {view === 'timeline' && <TimelineView itemsOn={itemsOn} date={date} today={today} onDate={(d) => go({ date: d })} onOpenItem={openItem} onOpenDay={setOpenDay} onToggle={toggle} />}
        {view === 'agenda' && <AgendaView data={data} itemsOn={itemsOn} today={today} onToggle={toggle} onOpenItem={openItem} onOpenDay={setOpenDay} onOpenMoon={setMoonAt} />}
        {view === 'year' && (
          <YearView
            year={Number(date.slice(0, 4))}
            today={today}
            onYear={(y) => go({ date: y === Number(today.slice(0, 4)) ? today : `${y}-01-01` })}
            valueOf={countOn}
            describe={(n) => (n === 0 ? 'nada marcado' : n === 1 ? '1 coisa marcada' : `${n} coisas marcadas`)}
            onOpenDay={setOpenDay}
            unit="coisas"
            note="Conta compromissos e tarefas. A rotina e os hábitos ficam de fora para não deixar todo dia igual."
          />
        )}
        {view === 'moonwheel' && <MoonWheelView date={date} today={today} onDate={(d) => go({ date: d })} itemsOn={busyOn} onOpenDay={setOpenDay} onOpenMoon={setMoonAt} onOpenItem={openItem} onToggle={toggle} phases={views.optionsOf('moonwheel').phases === 4 ? 4 : 8} onPhases={(n) => views.setOptions('moonwheel', { phases: n })} />}
        {view === 'countdown' && (
          <section className="card">
            <CountdownView
              candidates={candidates}
              marked={Array.isArray(cdOpts.marked) ? (cdOpts.marked as string[]) : []}
              onMarked={(keys) => views.setOptions('countdown', { marked: keys })}
              showMoon={cdOpts.moon !== false}
              onShowMoon={(v) => views.setOptions('countdown', { moon: v })}
              today={today}
              onOpen={(c) => setTarget({ kind: c.key.startsWith('e:') ? 'event' : 'task', id: c.key.slice(2), date: c.date })}
              onEdit={(c) => setTarget({ kind: c.key.startsWith('e:') ? 'event' : 'task', id: c.key.slice(2), date: c.date, edit: true })}
            />
          </section>
        )}
        {view === 'list' && (
          <StyledList
            options={views.optionsOf('list')}
            setOptions={(o) => views.setOptions('list', o)}
            colored={<EventsListView events={data.events} today={today} onOpen={(e, d) => setTarget({ kind: 'event', id: e.id, date: d })} />}
            notion={(stored, onStore) => <EventsTableView layout="list" stored={stored} onStore={onStore} events={data.events} today={today} onOpen={(e, d) => setTarget({ kind: 'event', id: e.id, date: d })} />}
          />
        )}
        {view === 'table' && <EventsTableView events={data.events} today={today} onOpen={(e, d) => setTarget({ kind: 'event', id: e.id, date: d })} stored={views.optionsOf('table').nt as NotionSettings | undefined} onStore={(nt) => views.setOptions('table', { nt })} />}
        {(view === 'list' || view === 'table') && routineBlocks.length > 0 && (
          <>
            <h2 className="m-0 font-display text-2xl font-semibold">Rotina</h2>
            {view === 'list' ? (
              <RoutineListView blocks={routineBlocks} logs={data.routineLogs} today={today} onToggle={onToggleBlock} onEdit={(b) => peekOpen({ tipo: 'atividade', id: b.id, data: date })} />
            ) : (
              <RoutineTableView blocks={routineBlocks} logs={data.routineLogs} today={today} onToggle={onToggleBlock} onEdit={(b) => peekOpen({ tipo: 'atividade', id: b.id, data: date })} />
            )}
          </>
        )}
        {!isOwn(view) && <ForeignView key={view} id={view} data={foreignData} today={today} options={views.optionsOf(view)} setOptions={(p) => views.setOptions(view, p)} />}
      <DayDialog date={openDay} onOpenChange={(o) => !o && setOpenDay(null)} />
      {moonAt && <MoonDialog open onOpenChange={(o) => !o && setMoonAt(null)} date={moonAt} />}
      <TripDialog open={trip} onOpenChange={setTrip} day={newDate} />
      <EventDialog event={null} draft={draft} onOpenChange={(o) => !o && setDraft(null)} />
      <TaskDialog task={null} draft={taskDraft} onOpenChange={(o) => !o && setTaskDraft(null)} />
      <RoutineDialog
        block={editingBlock}
        draft={routineDraft}
        onOpenChange={(o) => {
          if (!o) {
            setEditingBlock(null)
            setRoutineDraft(null)
          }
        }}
      />
      <ItemDialog target={target} onClose={() => setTarget(null)} onOpenDay={setOpenDay} />
    </>
  )
}

/** "+ Novo": compromisso, tarefa ou atividade da rotina. */
function NewMenu({ onEvent, onTask, onRoutine, onTrip }: { onTrip: () => void; onEvent: () => void; onTask: () => void; onRoutine: () => void }) {
  const [open, setOpen] = useState(false)
  const item = (label: string, hint: string, fn: () => void) => (
    <button
      type="button"
      role="menuitem"
      onClick={() => {
        setOpen(false)
        fn()
      }}
    >
      {label}
      <small>{hint}</small>
    </button>
  )
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <button type="button" className="btn btn-primary btn-sm btn-round" aria-haspopup="menu" aria-label="Novo" title="Novo">
          <Plus aria-hidden />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content className="new-menu-list" role="menu" aria-label="Criar no calendário" align="end" sideOffset={6} collisionPadding={12}>
          {item('Compromisso', 'consulta, aula, aniversário…', onEvent)}
          {item('Ida ao mercado', 'com o dia, a hora e a lista', onTrip)}
          {item('Tarefa', 'com prazo; escolha a página', onTask)}
          {item('Atividade da rotina', 'todo dia, dias da semana ou do mês', onRoutine)}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
