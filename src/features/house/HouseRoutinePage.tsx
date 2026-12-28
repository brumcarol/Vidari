import { useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { CalendarRange, ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { Button, Checkbox, Dialog, EmptyState, Segmented } from '@/design-system/components'
import { ForeignView } from '../catalog/ForeignView'
import { allViewOptions, type AnyView } from '../catalog/options'
import { usePageViews, ViewsMenu, ViewTabs } from '../common/PageViews'
import { monthEndOf, monthStartOf, weekStartOf } from '@/domain/habits'
import { describeWhen, houseItemsOn, houseLate, lateLabel, periodOfTask, roomLabel, type LinkedDayItem } from '@/domain/house'
import { durationLabel } from '@/domain/calendar'
import { addDaysISO, dateShort, inWeekOrder, startOfWeekISO, todayISO, weekLead } from '@/lib/format'
import { routineIsFlexible } from '@/domain/routine'
import { cn } from '@/lib/cn'
import { isPastUndone, LateToggle, useLateShown } from '../common/LateToggle'
import { PageHeader } from '../common/PageHeader'
import { capitalize, longDayFmt, monthFmt, noon, WEEKDAY_NAMES } from '../calendar/shared'
import { useOpenItem } from '../item/useOpenItem'
import { HouseCheckItem, roomColor } from './HouseItem'
import { genderize, useHouseSpace, useSpaceViewData, type Space, type SpaceTask } from './space'
import { RoutinePlanner } from './Planner'
import { matchesItem } from '@/lib/search'
import { SearchBox } from '../common/SearchBox'
import { PeekPencil } from '../calendar/ItemPencil'
import { DragHandle, useDragReorder } from '../common/Reorder'
import { DayBox, DayHead } from '../routine/RoutineDay'
import { CAL_LEVELS, routineLevel, type CalLevel } from '@/domain/calendar-rules'
import { LevelMenu, levelsIn } from '../calendar/LevelMenu'

const IDS = ['day', 'week', 'month', 'plan', 'chain', 'list'] as const
type RView = (typeof IDS)[number] | AnyView
const OPTIONS = allViewOptions(IDS, { chain: 'dias seguidos de cada tarefa', list: 'os próximos 30 dias' }, { month: 'Mensal' })
const OWN_DRAWN: readonly string[] = ['day', 'week', 'month', 'plan']
const DEFAULTS: RView[] = ['day', 'week', 'month', 'plan']
const short = (iso: string) => dateShort(iso)

/** Rotina da casa: as tarefas do Catálogo que estão na rotina, com check. Também aparecem no Calendário geral. */
export function HouseRoutinePage() {
  return <SpaceRoutine space={useHouseSpace()} />
}

/** Casa › Montar a rotina (23/12): página própria, no menu. */
export function HousePlanPage() {
  const house = useHouseSpace()
  return (
    <div className="mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36 tablet:pt-7">
      {house.isLoading ? <p className="m-0 text-sm text-muted">Carregando…</p> : <RoutinePlanner space={house} head={<PageHeader page={pageByKey('casa-montar')!} bare />} />}
    </div>
  )
}

/** A Rotina de um espaço (Casa ou Beleza): Diária, Semanal e Mensal (na Beleza, também o botão Montar a rotina; na Casa é página própria). */
export function SpaceRoutine({ space: houseAll }: { space: Space }) {
  const page = pageByKey(houseAll.pages.routine)!
  const W = houseAll.w
  const [find, setFind] = useState('')
  const house = find.trim() ? { ...houseAll, tasks: houseAll.tasks.filter((t) => matchesItem(t, find)) } : houseAll
  const today = todayISO()
  const views = usePageViews(houseAll.pages.routine, houseAll.viewsArea, OPTIONS, DEFAULTS)
  const [picked, setPicked] = useState<RView | null>(null)
  const view: RView = picked && (picked === 'plan' || views.enabled.includes(picked)) ? picked : (views.enabled.find((v) => v !== 'plan') ?? 'day')
  const viewData = useSpaceViewData(houseAll.key)
  const openDay = (iso: string) => {
    setDate(iso)
    if (views.enabled.includes('day')) setPicked('day')
  }
  const [date, setDate] = useState(today)
  const openItem = useOpenItem()
  const openTask = (t: SpaceTask) => openItem(house.itemKind, t.id)
  const [adding, setAdding] = useState(false)
  const onRoutine = house.tasks.filter((t) => house.inRoutine(t))

  const toggleItem = (it: SpaceDayItem, iso: string, v: boolean) => {
    if (iso > today) return
    house.toggle(it.block.id, iso, it.logId, v)
  }
  const [showLate, setShowLate] = useLateShown(house.key)
  const lateNow = houseLate(house.tasks, house.blocks, house.logs, today, house.link).filter((l) => !houseItemsOn(house.tasks, house.blocks, house.logs, today, false, house.link).some((i) => i.block.id === l.block.id)).length
  const leveled = view === 'week' || view === 'month'
  const levels = levelsIn(views.optionsOf(view), CAL_LEVELS)
  const common = { house, today, date, onDate: setDate, onOpen: openTask, onToggle: toggleItem, showLate }

  return (
    <>
      <PageHeader page={page} />
      <div className="mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36">
        <div className="page-toolbar">
          <ViewTabs label={`Visão da ${W.routine.toLowerCase()}`} options={OPTIONS} enabled={views.enabled.filter((v) => v !== 'plan')} value={view} onChange={setPicked} />
          <div className="ml-auto flex flex-wrap items-center gap-2">
            {view !== 'plan' && <LateToggle count={lateNow} shown={showLate} onChange={setShowLate} word={house.g('atrasadas', 'atrasados')} />}
            <SearchBox className="tb-search" label={`Buscar na ${W.routine}`} value={find} onChange={setFind} />
            {leveled && <LevelMenu value={levels} onChange={(v) => views.setOptions(view, { levels: v })} />}
            <ViewsMenu pageLabel={W.routine} options={OPTIONS.filter((o) => o.id !== 'plan')} enabled={views.enabled.filter((v) => v !== 'plan')} onToggle={views.toggle} onMove={views.move} />
            {!houseAll.paths.plan && (
              <button type="button" className="btn btn-secondary btn-sm" aria-pressed={view === 'plan'} onClick={() => setPicked(view === 'plan' ? null : 'plan')}>
                <CalendarRange /> Montar a rotina
              </button>
            )}
            <Button size="sm" onClick={() => setAdding(true)}>
              <Plus /> Do catálogo
            </Button>
          </div>
        </div>
        {house.isLoading ? (
          <p className="m-0 text-sm text-muted">Carregando…</p>
        ) : onRoutine.length === 0 && view !== 'plan' ? (
          <div className="card">
            <EmptyState title={`Nada na ${W.routine.toLowerCase()} ainda`}>
              <p className="m-0">
                Escolha {W.tasks} do {W.catalog} para pôr na rotina (ou use Montar a rotina). {house.g('Elas', 'Eles')} aparecem aqui e no Calendário.
              </p>
              <div className="mt-3 flex flex-wrap justify-center gap-2">
                <Button onClick={() => setAdding(true)}>Pôr do catálogo</Button>
                <Link to={house.paths.catalog as never} className="btn btn-secondary">
                  Abrir o Catálogo
                </Link>
              </div>
            </EmptyState>
          </div>
        ) : (
          <>
            {view === 'day' && <DayHouse {...common} />}
            {view === 'week' && <WeekHouse {...common} levels={levels} onOpenDay={openDay} />}
            {view === 'month' && <MonthHouse {...common} levels={levels} onOpenDay={openDay} />}
            {view === 'plan' && <RoutinePlanner space={houseAll} />}
            {!OWN_DRAWN.includes(view) && <ForeignView key={view} id={view} data={viewData} today={today} options={views.optionsOf(view)} setOptions={(p) => views.setOptions(view, p)} />}
          </>
        )}
      </div>
      <AddFromCatalog house={house} open={adding} onOpenChange={setAdding} onOpenTask={(t) => (setAdding(false), openTask(t))} />
    </>
  )
}

type SpaceDayItem = LinkedDayItem<SpaceTask>
type ViewProps = { showLate: boolean; house: Space; today: string; date: string; onDate: (iso: string) => void; onOpen: (t: SpaceTask) => void; onToggle: (it: SpaceDayItem, iso: string, v: boolean) => void }

function Nav({ title, onPrev, onNext, prevLabel, nextLabel, showToday, onToday, todayLabel }: { title: string; onPrev: () => void; onNext: () => void; prevLabel: string; nextLabel: string; showToday: boolean; onToday: () => void; todayLabel: string }) {
  return (
    <div className="cal-nav">
      <button type="button" className="icon-btn" onClick={onPrev} aria-label={prevLabel}>
        <ChevronLeft className="h-5 w-5" />
      </button>
      <h2 className="cal-title" aria-live="polite">
        {title}
      </h2>
      <button type="button" className="icon-btn" onClick={onNext} aria-label={nextLabel}>
        <ChevronRight className="h-5 w-5" />
      </button>
      {showToday && (
        <button type="button" className="btn btn-secondary btn-sm ml-auto" onClick={onToday}>
          {todayLabel}
        </button>
      )}
    </div>
  )
}

/** Diária: agrupada por cômodo (ou por período), com as atrasadas no fim. */
function DayHouse({ showLate, house, today, date, onDate, onOpen, onToggle }: ViewProps) {
  const [by, setBy] = useState<'comodo' | 'periodo'>('periodo')
  const items = houseItemsOn(house.tasks, house.blocks, house.logs, date, false, house.link)
  const late = date === today ? houseLate(house.tasks, house.blocks, house.logs, today, house.link).filter((l) => !items.some((i) => i.block.id === l.block.id)) : []
  const done = items.filter((i) => i.done).length
  const minutes = items.reduce((s, i) => s + (i.task.minutes ?? 0), 0)
  const groups: { key: string; label: string; items: SpaceDayItem[] }[] = []
  if (by === 'comodo') {
    for (const it of items) {
      const room = house.rooms.find((r) => r.id === it.task.roomId)
      const key = room?.id ?? 'sem'
      let g = groups.find((x) => x.key === key)
      if (!g) groups.push((g = { key, label: roomLabel(room, house.w.noRoom), items: [] }))
      g.items.push(it)
    }
  } else {
    for (const [key, label] of [['manha', 'Manhã'], ['tarde', 'Tarde'], ['noite', 'Noite'], ['', 'Sem horário']] as const) {
      const gi = items.filter((i) => (periodOfTask(i.task) ?? '') === key)
      if (gi.length) groups.push({ key: key || 'livre', label, items: gi })
    }
  }
  return (
    <section className="rday min-w-0" aria-label={`O dia ${house.w.of}`}>
      <DayHead date={date} today={today} done={done} total={items.length} onDate={onDate} has={(iso) => houseItemsOn(house.tasks, house.blocks, house.logs, iso, false, house.link).length > 0}>
        {[minutes > 0 && `≈ ${durationLabel(minutes)}`, showLate && late.length > 0 && genderize(house, late.length === 1 ? '1 atrasada' : `${late.length} atrasadas`)].filter(Boolean).join(', ') || `${items.length} ${items.length === 1 ? house.w.task : house.w.tasks} no dia`}
      </DayHead>
      <Segmented
        label="Agrupar por"
        value={by}
        onChange={setBy}
        options={[
          { value: 'periodo', label: 'Por período' },
          { value: 'comodo', label: `Por ${house.w.room}` },
        ]}
      />
      {items.length === 0 && <p className="m-0 text-sm text-muted">Nada {house.w.of} neste dia.</p>}
      <div className="rd-grid">
        {groups.map((g) => (
          <DayBox key={g.key} slot={g.key} label={g.label} color={by === 'comodo' ? roomColor(house.rooms, g.items[0]!.task) : null} note={`${g.items.length} ${g.items.length === 1 ? house.w.task : house.w.tasks}`}>
            <SortableHouse items={g.items} render={(it, handle, row) => (
              <HouseCheckItem key={it.block.id} kind={house.itemKind} task={it.task} color={roomColor(house.rooms, it.task)} done={it.done} times={{ done: it.times, per: it.perDay }} onToggle={(v) => onToggle(it, date, v)} onOpen={() => onOpen(it.task)} meta={metaOf(house, it.task, by === 'periodo' ? (house.rooms.find((r) => r.id === it.task.roomId)?.name ?? null) : null)} handle={handle} row={row} lead={iconOf(house, it.task)} />
            )} />
          </DayBox>
        ))}
      </div>
      <NoDay house={house} />
      {showLate && late.length > 0 && (
        <DayBox slot="late" label={house.g('Atrasadas', 'Atrasados')}>
          <div className="flex flex-col">
            {late.map((l) => (
              // marcar hoje conta para o período (semana ou mês) e tira das atrasadas
              <HouseCheckItem key={l.block.id} kind={house.itemKind} task={l.task} color={roomColor(house.rooms, l.task)} done={false} late lead={iconOf(house, l.task)} onToggle={(v) => onToggle({ task: l.task, block: l.block, done: false, logId: null, times: 0, perDay: 1 }, today, v)} onOpen={() => onOpen(l.task)} meta={`${house.g('atrasada', 'atrasado')} · ${lateLabel(l)}`} />
            ))}
          </div>
        </DayBox>
      )}
    </section>
  )
}

/** Um grupo da Diária em que dá para segurar o ⋮⋮ e arrastar (a ordem vale também na Rotina e na página principal). */
function SortableHouse({ items, render }: { items: SpaceDayItem[]; render: (it: SpaceDayItem, handle: React.ReactNode, row: ReturnType<ReturnType<typeof useDragReorder>['rowProps']>) => React.ReactNode }) {
  const sorted = [...items].sort((a, b) => a.block.position - b.block.position)
  const list = sorted.map((it) => ({ id: it.block.id, position: it.block.position }))
  const reorder = useDragReorder('routine_blocks', list)
  return (
    <div className="flex flex-col" {...reorder.listProps}>
      {sorted.map((it) => render(it, <DragHandle {...reorder.handleProps(it.block.id, it.task.title)} />, reorder.rowProps(it.block.id)))}
    </div>
  )
}

/** O quadradinho da linha: o ícone do cômodo (ou da área) ou, sem ele, a primeira letra. */
const iconOf = (space: Space, t: SpaceTask) => space.rooms.find((r) => r.id === t.roomId)?.icon || t.title.slice(0, 1).toUpperCase()

function metaOf(space: Space, t: SpaceTask, extra: string | null) {
  const products = space.key === 'beleza' ? space.productsOf(t).join(', ') : null
  return [extra, describeWhen(t), t.minutes ? `${t.minutes} min` : null, products].filter(Boolean).join(' · ')
}

/** quantas cabem num dia do mês antes do “+2 mais” */
const MONTH_MAX = 3
/** primeiro o que é só daquele dia, depois o de todo dia */
const dailyLast = (items: SpaceDayItem[]) => [...items.filter((i) => i.task.frequency !== 'diario'), ...items.filter((i) => i.task.frequency === 'diario')]

/** As que estão na rotina mas ainda sem dia: não aparecem em dia nenhum até ela escolher em Montar a rotina. */
function NoDay({ house }: { house: Space }) {
  const free = house.tasks.filter((t) => {
    const b = house.blockOf(t)
    return !!b && routineIsFlexible(b)
  })
  if (!free.length) return null
  return (
    <p className="m-0 mt-3 text-xs text-muted">
      Ainda sem dia: {free.map((t) => t.title).join(', ')}. Escolha o dia em Montar a rotina.
    </p>
  )
}

/** Semanal: os 7 dias com tudo o que está na rotina, também o de todo dia (28/12). */
function WeekHouse({ showLate, house, today, date, onDate, onOpen, onToggle, onOpenDay, levels }: ViewProps & { onOpenDay: (iso: string) => void; levels: CalLevel[] }) {
  const start = weekStartOf(date)
  const end = addDaysISO(start, 6)
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDaysISO(start, i)).map((iso) => ({ iso, items: houseItemsOn(house.tasks, house.blocks, house.logs, iso, false, house.link) })), [start, house.tasks, house.blocks, house.logs, house.link])
  return (
    <section className="card min-w-0">
      <Nav
        title={`${short(start)} a ${short(end)}`}
        onPrev={() => onDate(addDaysISO(start, -7))}
        onNext={() => onDate(addDaysISO(start, 7))}
        prevLabel="Semana anterior"
        nextLabel="Próxima semana"
        showToday={today < start || today > end}
        onToday={() => onDate(today)}
        todayLabel="Esta semana"
      />
      <div className="week-grid">
        {days.map(({ iso, items }, i) => {
          // as de todo dia vêm depois das que são só daquele dia
          const fixed = dailyLast(items.filter((it) => levels.includes(routineLevel(it.block)) && (showLate || !isPastUndone(iso, it.done, today))))
          return (
            <section key={iso} className={cn('week-col', iso === today && 'is-today')} aria-label={`${WEEKDAY_NAMES[i]}, dia ${Number(iso.slice(8))}`}>
              <header className="week-head">
                <button type="button" className="week-day" onClick={() => onOpenDay(iso)} aria-label={`Abrir ${WEEKDAY_NAMES[i]}, dia ${Number(iso.slice(8))}`}>
                  <span className="week-wd">{WEEKDAY_NAMES[i]!.slice(0, 3)}</span>
                  <span className="week-num">{Number(iso.slice(8))}</span>
                </button>
              </header>
              {fixed.map((it) => (
                <HouseCheckItem key={it.block.id} kind={house.itemKind} task={it.task} color={roomColor(house.rooms, it.task)} done={it.done} times={{ done: it.times, per: it.perDay }} onToggle={(v) => onToggle(it, iso, v)} onOpen={() => onOpen(it.task)} compact />
              ))}
            </section>
          )
        })}
      </div>
      <NoDay house={house} />
    </section>
  )
}

/** Mensal: tudo nos dias marcados; o de todo dia vem por último em cada dia (28/12). */
function MonthHouse({ showLate, house, today, date, onDate, onOpen, onToggle, onOpenDay, levels }: ViewProps & { onOpenDay: (iso: string) => void; levels: CalLevel[] }) {
  const first = monthStartOf(date)
  const last = monthEndOf(date)
  const gridStart = startOfWeekISO(first)
  const weeks = Math.ceil((weekLead(first) + Number(last.slice(8))) / 7)
  const shift = (delta: number) => {
    const [y, m] = first.split('-').map(Number) as [number, number]
    onDate(new Date(Date.UTC(y, m - 1 + delta, 1)).toISOString().slice(0, 10))
  }
  const monthly = house.tasks.filter((t) => t.frequency === 'mensal' && house.inRoutine(t))
  const list = (label: string, tasks: SpaceTask[]) => (
    <section className="card min-w-0" aria-label={label}>
      <h2 className="group-label">{label}</h2>
      <ul className="m-0 flex list-none flex-col gap-1 p-0">
        {tasks.map((t) => (
          <li key={t.id} className="flex items-center gap-2 text-sm">
            <i className="room-dot" style={{ background: roomColor(house.rooms, t) ?? 'var(--v-no-pillar)' }} aria-hidden />
            <button type="button" className="pend-title" onClick={() => onOpen(t)}>
              {t.title}
            </button>
            <span className="ml-auto text-xs text-muted">{describeWhen(t)}</span>
            <PeekPencil tipo={house.itemKind} id={t.id} title={t.title} />
          </li>
        ))}
      </ul>
    </section>
  )
  return (
    <div className="flex flex-col gap-3">
      <section className="card min-w-0">
        <Nav title={capitalize(monthFmt.format(noon(first)))} onPrev={() => shift(-1)} onNext={() => shift(1)} prevLabel="Mês anterior" nextLabel="Próximo mês" showToday={today < first || today > last} onToday={() => onDate(today)} todayLabel="Hoje" />
        <div className="month-grid" role="grid" aria-label="Dias do mês">
          {inWeekOrder(['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']).map((w) => (
            <span key={w} className="month-head" role="columnheader">
              {w}
            </span>
          ))}
          {Array.from({ length: weeks * 7 }, (_, i) => addDaysISO(gridStart, i)).map((iso) => {
            const inMonth = iso >= first && iso <= last
            const items = inMonth ? dailyLast(houseItemsOn(house.tasks, house.blocks, house.logs, iso, false, house.link).filter((it) => levels.includes(routineLevel(it.block)) && (showLate || !isPastUndone(iso, it.done, today)))) : []
            return (
              <div key={iso} className={cn('month-cell', !inMonth && 'is-out', iso === today && 'is-today')} role="gridcell">
                <button type="button" className="month-day" onClick={() => onOpenDay(iso)} aria-label={`${capitalize(longDayFmt.format(noon(iso)))}${items.length ? `, ${items.length} ${house.w.of}` : ''}. Abrir o dia`}>
                  <span className="month-num">{Number(iso.slice(8))}</span>
                </button>
                {items.length > 0 && (
                  <span className="month-items">
                    {items.slice(0, MONTH_MAX).map((it) => (
                      <span key={it.block.id} className={cn('month-item', it.done && 'is-done')} style={{ '--p': roomColor(house.rooms, it.task) ?? 'var(--v-no-pillar)' } as React.CSSProperties} title={`${it.task.title} · ${describeWhen(it.task)}`}>
                        <Checkbox checked={it.done} onChange={(v) => onToggle(it, iso, v)} label={`Concluir: ${it.task.title}`} />
                        <button type="button" className="month-item-title" onClick={() => onOpen(it.task)}>
                          {it.task.title}
                        </button>
                        <PeekPencil tipo={house.itemKind} id={it.task.id} title={it.task.title} className="pencil-hover" />
                      </span>
                    ))}
                    {items.length > MONTH_MAX && (
                      <button type="button" className="month-more is-btn" onClick={() => onOpenDay(iso)}>
                        +{items.length - MONTH_MAX} mais
                      </button>
                    )}
                  </span>
                )}
                {items.length > 0 && (
                  <span className="month-dots" aria-hidden="true">
                    {items.slice(0, 4).map((it) => (
                      <i key={it.block.id} style={{ '--p': roomColor(house.rooms, it.task) ?? 'var(--v-brand)' } as React.CSSProperties} />
                    ))}
                  </span>
                )}
              </div>
            )
          })}
        </div>
      </section>
      {monthly.length > 0 && list('Do mês', monthly)}
      <NoDay house={house} />
    </div>
  )
}

/** "+ Do catálogo": escolher tarefas do Catálogo que ainda não estão na rotina. */
function AddFromCatalog({ house, open, onOpenChange, onOpenTask }: { house: Space; open: boolean; onOpenChange: (o: boolean) => void; onOpenTask: (t: SpaceTask) => void }) {
  const [query, setQuery] = useState('')
  const [picked, setPicked] = useState<string[]>([])
  const available = house.tasks.filter((t) => !house.inRoutine(t))
  const shown = available.filter((t) => matchesItem(t, query))
  const close = (o: boolean) => {
    if (!o) {
      setPicked([])
      setQuery('')
    }
    onOpenChange(o)
  }
  return (
    <Dialog open={open} onOpenChange={close} title="Pôr na rotina" eyebrow={`Do ${house.w.catalog}`}>
      {available.length === 0 ? (
        <div className="flex flex-col gap-3">
          <p className="m-0 text-sm text-muted">{house.g('Todas as', 'Todos os')} {house.w.tasks} do Catálogo já estão na rotina.</p>
          <Link to={house.paths.catalog as never} className="btn btn-secondary self-start" onClick={() => close(false)}>
            Abrir o Catálogo
          </Link>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <input className="input" aria-label="Buscar no catálogo" placeholder="Buscar no catálogo…" value={query} onChange={(e) => setQuery(e.target.value)} />
          <ul className="m-0 flex max-h-[45vh] list-none flex-col gap-1.5 overflow-y-auto p-0" aria-label={`${house.w.Task}s fora da rotina`}>
            {shown.map((t) => (
              <li key={t.id} className="pend-row" style={{ '--p': 'var(--v-no-pillar)' } as React.CSSProperties}>
                <Checkbox checked={picked.includes(t.id)} onChange={(v) => setPicked((p) => (v ? [...p, t.id] : p.filter((x) => x !== t.id)))} label={`Escolher: ${t.title}`} />
                <button type="button" className="pend-title flex-1" onClick={() => onOpenTask(t)}>
                  {t.title}
                </button>
                <PeekPencil tipo={house.itemKind} id={t.id} title={t.title} />
                <span className="text-xs text-muted">
                  {roomLabel(house.rooms.find((r) => r.id === t.roomId), house.w.noRoom)} · {describeWhen(t)}
                </span>
              </li>
            ))}
            {shown.length === 0 && <li className="text-sm text-muted">Nada encontrado.</li>}
          </ul>
          <p className="m-0 text-xs text-muted">O dia e o horário vêm do Catálogo. Toque no nome para mudar antes de pôr.</p>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => close(false)}>
              Cancelar
            </Button>
            <Button
              disabled={!picked.length}
              onClick={() => {
                available.filter((t) => picked.includes(t.id)).forEach((t) => house.putOnRoutine(t))
                close(false)
              }}
            >
              Pôr na rotina{picked.length ? ` (${picked.length})` : ''}
            </Button>
          </div>
        </div>
      )}
    </Dialog>
  )
}
