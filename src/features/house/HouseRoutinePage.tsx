import { useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { Button, Checkbox, Dialog, EmptyState, Segmented } from '@/design-system/components'
import { ForeignView } from '../catalog/ForeignView'
import { allViewOptions, type AnyView } from '../catalog/options'
import { usePageViews, ViewsMenu, ViewTabs } from '../common/PageViews'
import { monthEndOf, monthStartOf, weekStartOf } from '@/domain/habits'
import { describeWhen, houseItemsOn, houseLate, lateLabel, periodOfTask, roomLabel, type LinkedDayItem } from '@/domain/house'
import { durationLabel } from '@/domain/calendar'
import { addDaysISO, todayISO, weekdayOfISO, dateShort } from '@/lib/format'
import { cn } from '@/lib/cn'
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

/** A Rotina de um espaço (Casa ou Beleza): Diária, Semanal, Mensal e Montar a rotina. */
export function SpaceRoutine({ space: houseAll }: { space: Space }) {
  const page = pageByKey(houseAll.pages.routine)!
  const W = houseAll.w
  const [find, setFind] = useState('')
  const house = find.trim() ? { ...houseAll, tasks: houseAll.tasks.filter((t) => matchesItem(t, find)) } : houseAll
  const today = todayISO()
  const views = usePageViews(houseAll.pages.routine, houseAll.viewsArea, OPTIONS, DEFAULTS)
  const [picked, setPicked] = useState<RView | null>(null)
  const view: RView = picked && views.enabled.includes(picked) ? picked : (views.enabled[0] ?? 'day')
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
  const common = { house, today, date, onDate: setDate, onOpen: openTask, onToggle: toggleItem }

  return (
    <>
      <PageHeader page={page} />
      <div className="mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36">
        <div className="page-toolbar">
          <ViewTabs label={`Visão da ${W.routine.toLowerCase()}`} options={OPTIONS} enabled={views.enabled} value={view} onChange={setPicked} />
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <ViewsMenu pageLabel={W.routine} options={OPTIONS} enabled={views.enabled} onToggle={views.toggle} onMove={views.move} />
            <Button size="sm" onClick={() => setAdding(true)}>
              <Plus /> Do catálogo
            </Button>
          </div>
        </div>
        <div className="filter-bar">
          <SearchBox label={`Buscar na ${W.routine}`} value={find} onChange={setFind} />
        </div>
        {house.isLoading ? (
          <p className="m-0 text-sm text-muted">Carregando…</p>
        ) : onRoutine.length === 0 && view !== 'plan' ? (
          <div className="card">
            <EmptyState title={`Nada na ${W.routine.toLowerCase()} ainda`}>
              <p className="m-0">
                Escolha {W.tasks} do {W.catalog} para pôr na rotina{views.enabled.includes('plan') ? ' (ou use Montar a rotina)' : ''}. {house.g('Elas', 'Eles')} aparecem aqui e no Calendário.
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
            {view === 'week' && <WeekHouse {...common} onOpenDay={openDay} />}
            {view === 'month' && <MonthHouse {...common} onOpenDay={openDay} />}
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
type ViewProps = { house: Space; today: string; date: string; onDate: (iso: string) => void; onOpen: (t: SpaceTask) => void; onToggle: (it: SpaceDayItem, iso: string, v: boolean) => void }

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
function DayHouse({ house, today, date, onDate, onOpen, onToggle }: ViewProps) {
  const [by, setBy] = useState<'comodo' | 'periodo'>('comodo')
  const items = houseItemsOn(house.tasks, house.blocks, house.logs, date, true, house.link)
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
    <section className="card day-card min-w-0" aria-label={`O dia ${house.w.of}`}>
      <Nav
        title={capitalize(longDayFmt.format(noon(date)))}
        onPrev={() => onDate(addDaysISO(date, -1))}
        onNext={() => onDate(addDaysISO(date, 1))}
        prevLabel="Dia anterior"
        nextLabel="Próximo dia"
        showToday={date !== today}
        onToday={() => onDate(today)}
        todayLabel="Hoje"
      />
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <ul className="day-tags m-0" aria-label="Resumo do dia">
          <li className="day-tag">
            {done} de {items.length} {genderize(house, items.length === 1 ? 'feita' : 'feitas')}
          </li>
          {minutes > 0 && <li className="day-tag">≈ {durationLabel(minutes)}</li>}
          {late.length > 0 && <li className="day-tag is-conflict">{genderize(house, late.length === 1 ? '1 atrasada' : `${late.length} atrasadas`)}</li>}
        </ul>
        <div className="ml-auto">
          <Segmented
            label="Agrupar por"
            value={by}
            onChange={setBy}
            options={[
              { value: 'comodo', label: `Por ${house.w.room}` },
              { value: 'periodo', label: 'Por período' },
            ]}
          />
        </div>
      </div>
      {items.length === 0 && late.length === 0 && <p className="m-0 text-sm text-muted">Nada {house.w.of} neste dia.</p>}
      <div className="flex flex-col gap-3">
        {groups.map((g) => (
          <section key={g.key} className="day-group" aria-label={g.label}>
            <h3 className="day-group-title">{g.label}</h3>
            <SortableHouse items={g.items} render={(it, handle, row) => (
              <HouseCheckItem key={it.block.id} kind={house.itemKind} task={it.task} color={roomColor(house.rooms, it.task)} done={it.done} times={{ done: it.times, per: it.perDay }} onToggle={(v) => onToggle(it, date, v)} onOpen={() => onOpen(it.task)} meta={metaOf(house, it.task, by === 'periodo' ? roomLabel(house.rooms.find((r) => r.id === it.task.roomId), house.w.noRoom) : null)} handle={handle} row={row} />
            )} />
          </section>
        ))}
        {late.length > 0 && (
          <section className="day-group" aria-label={house.g('Atrasadas', 'Atrasados')}>
            <h3 className="day-group-title is-late">{house.g('Atrasadas', 'Atrasados')}</h3>
            <div className="flex flex-col gap-1.5">
              {late.map((l) => (
                // marcar hoje conta para o período (semana ou mês) e tira das atrasadas
                <HouseCheckItem key={l.block.id} kind={house.itemKind} task={l.task} color={roomColor(house.rooms, l.task)} done={false} late onToggle={(v) => onToggle({ task: l.task, block: l.block, done: false, logId: null, times: 0, perDay: 1 }, today, v)} onOpen={() => onOpen(l.task)} meta={lateLabel(l)} />
              ))}
            </div>
          </section>
        )}
      </div>
    </section>
  )
}

/** Um grupo da Diária em que dá para segurar o ⋮⋮ e arrastar (a ordem vale também na Rotina e na página principal). */
function SortableHouse({ items, render }: { items: SpaceDayItem[]; render: (it: SpaceDayItem, handle: React.ReactNode, row: ReturnType<ReturnType<typeof useDragReorder>['rowProps']>) => React.ReactNode }) {
  const sorted = [...items].sort((a, b) => a.block.position - b.block.position)
  const list = sorted.map((it) => ({ id: it.block.id, position: it.block.position }))
  const reorder = useDragReorder('routine_blocks', list)
  return (
    <div className="flex flex-col gap-1.5" {...reorder.listProps}>
      {sorted.map((it) => render(it, <DragHandle {...reorder.handleProps(it.block.id, it.task.title)} />, reorder.rowProps(it.block.id)))}
    </div>
  )
}

function metaOf(space: Space, t: SpaceTask, extra: string | null) {
  const products = space.key === 'beleza' ? space.productsOf(t).join(', ') : null
  return [extra, describeWhen(t), t.minutes ? `${t.minutes} min` : null, products].filter(Boolean).join(' · ')
}

/** Semanal: os 7 dias com as tarefas de dia marcado; as de todo dia viram uma linha "+ N de todo dia". */
function WeekHouse({ house, today, date, onDate, onOpen, onToggle, onOpenDay }: ViewProps & { onOpenDay: (iso: string) => void }) {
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
          const daily = items.filter((it) => it.task.frequency === 'diario')
          const fixed = items.filter((it) => it.task.frequency !== 'diario')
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
              {daily.length > 0 && (
                <button type="button" className="house-daily-more" onClick={() => onOpenDay(iso)}>
                  + {daily.length} de todo dia{daily.some((d) => d.done) ? ` · ${daily.filter((d) => d.done).length} ✓` : ''}
                </button>
              )}
            </section>
          )
        })}
      </div>
      <p className="m-0 mt-3 text-xs text-muted">{house.g('As', 'Os')} {house.w.tasks} de todo dia ficam numa linha só para não repetir 7 vezes. Toque no dia para ver tudo na Diária.</p>
    </section>
  )
}

/** Mensal: as tarefas do mês em destaque; as semanais mais clarinhas, no dia marcado. */
function MonthHouse({ house, today, date, onDate, onOpen, onToggle, onOpenDay }: ViewProps & { onOpenDay: (iso: string) => void }) {
  const first = monthStartOf(date)
  const last = monthEndOf(date)
  const gridStart = addDaysISO(first, -weekdayOfISO(first))
  const weeks = Math.ceil((weekdayOfISO(first) + Number(last.slice(8))) / 7)
  const shift = (delta: number) => {
    const [y, m] = first.split('-').map(Number) as [number, number]
    onDate(new Date(Date.UTC(y, m - 1 + delta, 1)).toISOString().slice(0, 10))
  }
  const monthly = house.tasks.filter((t) => t.frequency === 'mensal' && house.inRoutine(t))
  const weekly = house.tasks.filter((t) => t.frequency === 'semanal' && house.inRoutine(t))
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
          {['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map((w) => (
            <span key={w} className="month-head" role="columnheader">
              {w}
            </span>
          ))}
          {Array.from({ length: weeks * 7 }, (_, i) => addDaysISO(gridStart, i)).map((iso) => {
            const inMonth = iso >= first && iso <= last
            const items = inMonth ? houseItemsOn(house.tasks, house.blocks, house.logs, iso, false, house.link).filter((it) => it.task.frequency !== 'diario') : []
            const mon = items.filter((it) => it.task.frequency === 'mensal')
            const wk = items.filter((it) => it.task.frequency === 'semanal')
            return (
              <div key={iso} className={cn('month-cell', !inMonth && 'is-out', iso === today && 'is-today')} role="gridcell">
                <button type="button" className="month-day" onClick={() => onOpenDay(iso)} aria-label={`${capitalize(longDayFmt.format(noon(iso)))}${items.length ? `, ${items.length} ${house.w.of}` : ''}. Abrir o dia`}>
                  <span className="month-num">{Number(iso.slice(8))}</span>
                </button>
                {items.length > 0 && (
                  <span className="month-items">
                    {[...mon, ...wk].map((it) => (
                      <span key={it.block.id} className={cn('month-item', it.done && 'is-done', it.task.frequency === 'semanal' && 'is-week')} style={{ '--p': roomColor(house.rooms, it.task) ?? 'var(--v-no-pillar)' } as React.CSSProperties} title={`${it.task.title} · ${it.task.frequency === 'mensal' ? 'mensal' : 'semanal'}`}>
                        <Checkbox checked={it.done} onChange={(v) => onToggle(it, iso, v)} label={`Concluir: ${it.task.title}`} />
                        <button type="button" className="month-item-title" onClick={() => onOpen(it.task)}>
                          {it.task.title}
                        </button>
                        <PeekPencil tipo={house.itemKind} id={it.task.id} title={it.task.title} className="pencil-hover" />
                      </span>
                    ))}
                  </span>
                )}
                {items.length > 0 && (
                  <span className="month-dots" aria-hidden="true">
                    {items.slice(0, 4).map((it) => (
                      <i key={it.block.id} style={{ '--p': roomColor(house.rooms, it.task) ?? (it.task.frequency === 'mensal' ? 'var(--v-brand)' : 'var(--v-no-pillar)') } as React.CSSProperties} />
                    ))}
                  </span>
                )}
              </div>
            )
          })}
        </div>
      </section>
      {(monthly.length > 0 || weekly.length > 0) && (
        <div className="grid grid-cols-1 items-start gap-3 tablet:grid-cols-2">
          {monthly.length > 0 && list('Do mês', monthly)}
          {weekly.length > 0 && list('Da semana', weekly)}
        </div>
      )}
      <p className="m-0 text-xs text-muted">As do mês aparecem em destaque; as da semana, mais clarinhas, no dia marcado. As de todo dia ficam na Diária.</p>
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
