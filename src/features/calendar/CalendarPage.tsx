import { useState } from 'react'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { CalendarDays, CalendarRange, Clock, Plus } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { Button } from '@/design-system/components'
import type { CalendarItem } from '@/domain/calendar'
import { useCalendarData, useToggleCalendarItem } from '@/domain/calendar-hooks'
import { todayISO } from '@/lib/format'
import { PageHeader } from '../common/PageHeader'
import { usePageViews, ViewsMenu, ViewTabs, type ViewOption } from '../common/PageViews'
import { DayDialog } from '../day/DayDialog'
import { MoonDialog } from '../moon/MoonDialog'
import { DayView } from './DayView'
import { EventDialog, type EventDraft } from './EventDialog'
import { ItemDialog, type ItemTarget } from './ItemDialog'
import { MonthView } from './MonthView'
import { WeekView } from './WeekView'

type CalView = 'month' | 'week' | 'day'
const URL_VIEW = { mes: 'month', semana: 'week', dia: 'day' } as const
const VIEW_URL = { month: 'mes', week: 'semana', day: 'dia' } as const
type UrlView = keyof typeof URL_VIEW

export type CalendarSearch = {
  visao?: UrlView
  data?: string
}
export const validateCalendarSearch = (s: Record<string, unknown>): CalendarSearch => ({
  visao: typeof s.visao === 'string' && s.visao in URL_VIEW ? (s.visao as UrlView) : undefined,
  data: typeof s.data === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s.data) ? s.data : undefined,
})

const OPTIONS: ViewOption<CalView>[] = [
  { id: 'month', label: 'Mensal', icon: CalendarDays },
  { id: 'week', label: 'Semanal', icon: CalendarRange },
  { id: 'day', label: 'Diária', icon: Clock },
]
const DEFAULTS: CalView[] = ['month', 'week', 'day']
const DAY_START = 7 * 60
const DAY_END = 23 * 60

/** Calendário: visão mensal, semanal e diária, conectado a todas as páginas. */
export function CalendarPage() {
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

  const dayOpts = views.optionsOf('day')
  const dayStart = typeof dayOpts.dayStart === 'number' ? dayOpts.dayStart : DAY_START
  const dayEnd = typeof dayOpts.dayEnd === 'number' ? dayOpts.dayEnd : DAY_END

  return (
    <>
      <PageHeader page={page} />
      <div className="mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-32 pt-6 tablet:px-8 tablet:pb-24">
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
      </div>
      <DayDialog date={openDay} onOpenChange={(o) => !o && setOpenDay(null)} />
      {moonAt && <MoonDialog open onOpenChange={(o) => !o && setMoonAt(null)} date={moonAt} />}
      <EventDialog event={null} draft={draft} onOpenChange={(o) => !o && setDraft(null)} />
      <ItemDialog target={target} onClose={() => setTarget(null)} onOpenDay={setOpenDay} />
    </>
  )
}
