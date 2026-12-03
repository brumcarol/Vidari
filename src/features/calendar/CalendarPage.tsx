import { useCallback, useMemo, useState } from 'react'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { Plus } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { Button, Segmented } from '@/design-system/components'
import { RoutinePage } from '../routine/RoutinePage'
import { calendarItemsOn, type CalendarItem } from '@/domain/calendar'
import { nextEventDate } from '@/domain/catalog'
import { AREA_LABELS, describeRepeat, nextOccurrence } from '@/domain/tasks'
import { useCalendarData, useToggleCalendarItem } from '@/domain/calendar-hooks'
import { todayISO } from '@/lib/format'
import { PageHeader } from '../common/PageHeader'
import { usePageViews, ViewsMenu, ViewTabs } from '../common/PageViews'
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

const IDS = ['month', 'week', 'day', 'timeline', 'agenda', 'year', 'moonwheel', 'countdown', 'list', 'table'] as const
type OwnView = (typeof IDS)[number]
type CalView = OwnView | AnyView
const OWN_URL = { mes: 'month', semana: 'week', dia: 'day', linha: 'timeline', agenda: 'agenda', ano: 'year', roda: 'moonwheel', contagem: 'countdown', lista: 'list', tabela: 'table' } as const
// as visualizações de outras páginas usam o próprio nome no endereço
const URL_VIEW = { ...Object.fromEntries(ALL_VIEW_IDS.map((id) => [id, id])), ...OWN_URL } as Record<string, CalView>
const VIEW_URL = Object.fromEntries(Object.entries(URL_VIEW).map(([k, v]) => [v, k])) as Record<CalView, string>
const isOwn = (v: CalView): v is OwnView => (IDS as readonly string[]).includes(v)

export type CalendarSearch = {
  visao?: string
  data?: string
  /** aba: sem nada = Agenda; 'rotina' = Rotina */
  aba?: 'rotina'
}
export const validateCalendarSearch = (s: Record<string, unknown>): CalendarSearch => ({
  visao: typeof s.visao === 'string' && s.visao in URL_VIEW ? s.visao : undefined,
  data: typeof s.data === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s.data) ? s.data : undefined,
  aba: s.aba === 'rotina' ? 'rotina' : undefined,
})

const OPTIONS = allViewOptions(IDS, { list: 'compromissos', table: 'compromissos' })
const DEFAULTS: CalView[] = ['month', 'week', 'day']
const DAY_START = 7 * 60
const DAY_END = 23 * 60

/** Calendário: duas abas, Agenda (compromissos e tudo com data) e Rotina. */
export function CalendarPage() {
  const search = useSearch({ strict: false }) as CalendarSearch
  return search.aba === 'rotina' ? <RoutinePage top={<CalendarTabs value="rotina" />} /> : <CalendarAgenda />
}

/** Agenda ou Rotina, no topo do Calendário. */
function CalendarTabs({ value }: { value: 'agenda' | 'rotina' }) {
  const navigate = useNavigate()
  return (
    <div className="cal-tabs">
      <Segmented
        label="Parte do calendário"
        value={value}
        onChange={(v) => void navigate({ to: '/calendario', search: v === 'rotina' ? { aba: 'rotina' } : {} })}
        options={[
          { value: 'agenda', label: 'Agenda' },
          { value: 'rotina', label: 'Rotina' },
        ]}
      />
    </div>
  )
}

/** Agenda: visão mensal, semanal e diária e as outras, conectada a todas as páginas. */
function CalendarAgenda() {
  const page = pageByKey('calendario')!
  const today = todayISO()
  const search = useSearch({ strict: false }) as CalendarSearch
  const navigate = useNavigate()
  const views = usePageViews('calendario', 'events', OPTIONS, DEFAULTS)
  const wanted = search.visao ? URL_VIEW[search.visao] : null
  const view: CalView = wanted && views.enabled.includes(wanted) ? wanted : (views.enabled[0] ?? 'month')
  const date = search.data ?? today
  const go = (next: { view?: CalView; date?: string }) =>
    void navigate({
      to: '/calendario',
      search: { visao: VIEW_URL[next.view ?? view], data: next.date ?? date },
      replace: true,
    })

  const { data } = useCalendarData()
  const toggle = useToggleCalendarItem(data.tasks)
  const [openDay, setOpenDay] = useState<string | null>(null)
  const [moonAt, setMoonAt] = useState<Date | null>(null)
  const [draft, setDraft] = useState<EventDraft | null>(null)
  const [target, setTarget] = useState<ItemTarget | null>(null)
  const openItem = (item: CalendarItem, d: string) => setTarget({ kind: item.kind, id: item.id, date: d })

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

  return (
    <>
      <PageHeader page={page} />
      <div className="mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-32 pt-6 tablet:px-8 tablet:pb-24">
        <CalendarTabs value="agenda" />
        <div className="page-toolbar">
          <ViewTabs label="Visão do calendário" options={OPTIONS} enabled={views.enabled} value={view} onChange={(v) => go({ view: v })} />
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <ViewsMenu pageLabel="Calendário" options={OPTIONS} enabled={views.enabled} onToggle={views.toggle} />
            <Button
              size="sm"
              onClick={() =>
                setDraft({
                  date: view === 'month' && date.slice(0, 7) !== today.slice(0, 7) ? `${date.slice(0, 7)}-01` : date,
                })
              }
            >
              <Plus /> Novo compromisso
            </Button>
          </div>
        </div>

        {view === 'month' && <MonthView data={data} date={date} today={today} onDate={(d) => go({ date: d })} onOpenDay={setOpenDay} onOpenMoon={setMoonAt} onToggle={toggle} onOpenItem={openItem} />}
        {view === 'week' && <WeekView data={data} date={date} today={today} onDate={(d) => go({ date: d })} onOpenDay={setOpenDay} onOpenMoon={setMoonAt} onToggle={toggle} onOpenItem={openItem} />}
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
            onNewAt={(t) => setDraft({ date, startTime: t })}
          />
        )}
        {view === 'timeline' && <TimelineView itemsOn={itemsOn} date={date} today={today} onDate={(d) => go({ date: d })} onOpenItem={openItem} onOpenDay={setOpenDay} />}
        {view === 'agenda' && <AgendaView itemsOn={itemsOn} today={today} onToggle={toggle} onOpenItem={openItem} onOpenDay={setOpenDay} onOpenMoon={setMoonAt} />}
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
        {view === 'moonwheel' && <MoonWheelView date={date} today={today} onDate={(d) => go({ date: d })} itemsOn={busyOn} onOpenDay={setOpenDay} onOpenMoon={setMoonAt} onOpenItem={openItem} />}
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
            />
          </section>
        )}
        {view === 'list' && <EventsListView events={data.events} today={today} onOpen={(e, d) => setTarget({ kind: 'event', id: e.id, date: d })} />}
        {view === 'table' && <EventsTableView events={data.events} today={today} onOpen={(e, d) => setTarget({ kind: 'event', id: e.id, date: d })} />}
        {!isOwn(view) && <ForeignView key={view} id={view} data={foreignData} today={today} options={views.optionsOf(view)} setOptions={(p) => views.setOptions(view, p)} />}
      </div>
      <DayDialog date={openDay} onOpenChange={(o) => !o && setOpenDay(null)} />
      {moonAt && <MoonDialog open onOpenChange={(o) => !o && setMoonAt(null)} date={moonAt} />}
      <EventDialog event={null} draft={draft} onOpenChange={(o) => !o && setDraft(null)} />
      <ItemDialog target={target} onClose={() => setTarget(null)} onOpenDay={setOpenDay} />
    </>
  )
}
