import { useMemo, useState } from 'react'
import { Plus } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { useCollection } from '@/data/hooks'
import { Button, EmptyState } from '@/design-system/components'
import type { Habit } from '@/domain/entities'
import { useToggleHabit } from '@/domain/hooks'
import { todayISO } from '@/lib/format'
import { PageHeader } from '../common/PageHeader'
import { ForeignView } from '../catalog/ForeignView'
import { allViewOptions, type AnyView } from '../catalog/options'
import { onlyHabits } from '@/domain/catalog'
import { usePageViews, ViewsMenu, ViewTabs } from '../common/PageViews'
import { HabitDialog } from './HabitDialog'
import { ProgressView } from './ProgressView'
import { DayHabits, MonthHabits, NavSearch, WeekHabits } from './views'
import { DayLines, MonthBoth, WeekLetters } from './views-new'
import { PillGroup } from '@/design-system/components'
import { usePreference } from '../prefs/usePreference'
import { BalanceHabits, CardsHabits, ChainHabits, HeatmapHabits, TableHabits, YearHabits } from './views-more'
import { SearchBox } from '../common/SearchBox'
import { matchesItem } from '@/lib/search'
import { usePeek } from '../item/peek'

const IDS = ['day', 'week', 'month', 'progress', 'heatmap', 'chain', 'year', 'balance', 'table', 'cards'] as const
type HView = (typeof IDS)[number] | AnyView
const OPTIONS = allViewOptions(IDS, { balance: 'a semana em 5 pontas' }, { month: 'Mensal' })
/** As visualizações com a data em cima: a busca vai para a linha dela (22/12). */
const NAV_VIEWS: HView[] = ['day', 'week', 'month']
const isOwn = (v: HView) => (IDS as readonly string[]).includes(v)
const DEFAULTS: HView[] = ['day', 'week', 'month', 'progress', 'year']

/** Hábitos: diários, semanais e mensais, com check e evolução. */
export function HabitsPage() {
  const page = pageByKey('habitos')!
  const today = todayISO()
  const habitsQ = useCollection('habits')
  const logsData = useCollection('habit_logs').data
  const logs = useMemo(() => logsData ?? [], [logsData])
  const toggle = useToggleHabit()
  const views = usePageViews('habitos', 'habits', OPTIONS, DEFAULTS)
  const look = usePreference<{ classico: boolean }>('habitos-jeito', { classico: false })
  const classic = look.value.classico
  const [picked, setPicked] = useState<HView | null>(null)
  const view: HView = picked && views.enabled.includes(picked) ? picked : (views.enabled[0] ?? 'day')
  const [date, setDate] = useState(today)
  const [editing, setEditing] = useState<Habit | null>(null)
  const peek = usePeek((s) => s.open)
  const [creating, setCreating] = useState(false)
  const [showArchived, setShowArchived] = useState(false)

  const all = useMemo(() => [...(habitsQ.data ?? [])].sort((a, b) => a.position - b.position), [habitsQ.data])
  const [find, setFind] = useState('')
  const habits = all.filter((h) => !h.archived && matchesItem(h, find))
  const archived = all.filter((h) => h.archived)
  const onToggle = (h: Habit, iso: string, done: boolean) => {
    if (iso > today) return
    const log = logs.find((l) => l.habitId === h.id && l.date === iso)
    toggle(h.id, iso, log?.id ?? null, done)
  }
  const props = { habits, logs, today, date, onDate: setDate, onToggle, onEdit: (h: Habit) => peek({ tipo: 'habito', id: h.id, data: date }), onNew: () => setCreating(true) }
  const habitsData = useMemo(() => onlyHabits(all.filter((h) => !h.archived && matchesItem(h, find)), logs), [all, logs, find])

  const search = <SearchBox label="Buscar em Hábitos" value={find} onChange={setFind} />

  return (
    <>
      <PageHeader page={page} />
      <div className="mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36">
        <div className="page-toolbar">
          <ViewTabs label="Visualização dos hábitos" options={OPTIONS} enabled={views.enabled} value={view} onChange={setPicked} />
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <ViewsMenu pageLabel="Hábitos" options={OPTIONS} enabled={views.enabled} onToggle={views.toggle} onMove={views.move}>
              <PillGroup active={String(classic)} className="mb-2 flex flex-wrap items-center gap-1.5" role="group" aria-label="Jeito da Diária, Semanal e Mensal">
                <span className="text-xs font-semibold text-muted">Jeito</span>
                {[false, true].map((c) => (
                  <button key={String(c)} type="button" className="chip" aria-pressed={classic === c} onClick={() => look.save({ classico: c })}>
                    {c ? 'Clássico' : 'Novo'}
                  </button>
                ))}
              </PillGroup>
            </ViewsMenu>
            <Button size="sm" onClick={() => setCreating(true)}>
              <Plus /> Novo hábito
            </Button>
          </div>
        </div>
        {!NAV_VIEWS.includes(view) && <div className="filter-bar">{search}</div>}

        {habitsQ.isLoading ? (
          <p className="m-0 text-sm text-muted">Carregando…</p>
        ) : all.every((h) => h.archived) ? (
          <div className="card">
            <EmptyState title="Nenhum hábito ainda" ornament="moon">
              <p className="m-0">Crie o primeiro hábito: diário, semanal (X vezes ou em dias fixos) ou mensal.</p>
              <Button className="mt-3" onClick={() => setCreating(true)}>
                Criar hábito
              </Button>
            </EmptyState>
          </div>
        ) : (
          <NavSearch.Provider value={NAV_VIEWS.includes(view) ? search : null}>
            {view === 'day' && (classic ? <DayHabits {...props} /> : <DayLines {...props} />)}
            {view === 'week' && (classic ? <WeekHabits {...props} /> : <WeekLetters {...props} />)}
            {view === 'month' && (classic ? <MonthHabits {...props} /> : <MonthBoth {...props} />)}
            {view === 'progress' && <ProgressView habits={habits} logs={logs} today={today} />}
            {view === 'heatmap' && <HeatmapHabits {...props} />}
            {view === 'chain' && <ChainHabits {...props} />}
            {view === 'year' && <YearHabits {...props} />}
            {view === 'balance' && <BalanceHabits {...props} />}
            {view === 'table' && <TableHabits {...props} />}
            {view === 'cards' && <CardsHabits {...props} />}
            {!isOwn(view) && <ForeignView key={view} id={view} data={habitsData} today={today} options={views.optionsOf(view)} setOptions={(p) => views.setOptions(view, p)} />}
          </NavSearch.Provider>
        )}

        {archived.length > 0 && (
          <div className="text-sm">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowArchived((v) => !v)} aria-expanded={showArchived}>
              {showArchived ? 'Esconder' : 'Ver'} hábitos arquivados ({archived.length})
            </button>
            {showArchived && (
              <ul className="m-0 mt-1 flex list-none flex-wrap gap-2 p-0">
                {archived.map((h) => (
                  <li key={h.id}>
                    <button type="button" className="chip" onClick={() => peek({ tipo: 'habito', id: h.id })}>
                      {h.name}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
      <HabitDialog
        habit={editing}
        creating={creating}
        onOpenChange={(o) => {
          if (!o) {
            setEditing(null)
            setCreating(false)
          }
        }}
      />
    </>
  )
}
