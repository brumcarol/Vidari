import { useState, type ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { ExternalLink, House, Plus } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { useCollection, useUpdate } from '@/data/hooks'
import { wishOpen, PRIORITY_LABELS, TASK_PRIORITIES, WISH_STATUS_LABELS, WISH_STATUSES, type HouseTask, type RoutineFrequency, type WishlistItem } from '@/domain/entities'
import { describeWhen, houseCount, houseItemsOn, houseLate, houseWeek, lateLabel, monthRange, roomLabel, timesLabel, weekCheckDay, weekRange, type HouseWeekItem } from '@/domain/house'
import { LowStockAlert } from '../food/LowStockAlert'
import { PageHeader } from '../common/PageHeader'
import { HubPanel, PanelEmpty } from '../common/HubPanel'
import { SubpageHub } from '../common/SubpageHub'
import { ForeignView } from '../catalog/ForeignView'
import { allViewOptions, type AnyView } from '../catalog/options'
import { usePageViews, ViewsMenu, ViewTabs } from '../common/PageViews'
import { useHouseViewData } from './houseViewData'
import { ItemDialog, type ItemTarget } from '../calendar/ItemDialog'
import { isOpen, sortTasksForDisplay, useTasks, useToggleTask } from '@/domain/hooks'
import { effectiveStatus } from '@/domain/statuses'
import { Button, Checkbox, EmptyState, Segmented, StatusBadge } from '@/design-system/components'
import { formatShortDate, todayISO } from '@/lib/format'
import { cn } from '@/lib/cn'
import { LateToggle, useLateShown } from '../common/LateToggle'
import { PickChip } from '../common/EditChips'
import { useTaskIcons } from './taskIcons'
import { HouseCheckItem, roomColor } from './HouseItem'
import { useOpenItem } from '../item/useOpenItem'
import { useHouse } from './useHouse'
import { priceLabel, WishDialog } from './WishDialog'
import { WishItemDialog } from '../wishlist/WishItemDialog'
import { PeekPencil } from '../calendar/ItemPencil'
import { NotionTable, textCol, type NCol } from '../common/NotionTable'
import { SearchBox } from '../common/SearchBox'
import { matchesItem } from '@/lib/search'
import { ListStyleSwitch, listStyleOf } from '../common/ListStyle'

const IDS = ['summary', 'rooms', 'frequency', 'list'] as const
type HView = (typeof IDS)[number] | AnyView
const OPTIONS = allViewOptions(IDS, { list: 'tudo da casa numa lista só', frequency: 'hoje: todo dia, toda semana e todo mês' })
const isOwn = (v: HView) => (IDS as readonly string[]).includes(v)
const DEFAULTS: HView[] = ['summary', 'rooms', 'frequency', 'list']
/** cômodo sem cor escolhida: uma cor de reserva */
const FREQ_COLS: { freq: RoutineFrequency; label: string; color: string }[] = [
  { freq: 'diario', label: 'Todo dia', color: 'var(--v-brand)' },
  { freq: 'semanal', label: 'Toda semana', color: 'var(--v-strong)' },
  { freq: 'mensal', label: 'Todo mês', color: 'var(--v-muted)' },
]

/** Casa: o resumo, atalhos para o Catálogo de cômodos e a Rotina da casa, e a Wishlist da casa. */
export function HousePage() {
  const page = pageByKey('casa')!
  const houseAll = useHouse()
  const [find, setFind] = useState('')
  const house = find.trim() ? { ...houseAll, tasks: houseAll.tasks.filter((t) => matchesItem(t, find)) } : houseAll
  const today = todayISO()
  const openItem = useOpenItem()
  const openTask = (t: HouseTask) => openItem('casa', t.id)
  const wishes = (useCollection('wishlist_items').data ?? []).filter((w) => w.area === 'casa' && matchesItem(w, find)).sort((a, b) => a.position - b.position)
  const [wishId, setWishId] = useState<string | null>(null)
  const [newWish, setNewWish] = useState(false)
  // tarefas soltas da área Casa (vindas da Caixa de entrada, de Pendências…)
  const { tasks } = useTasks()
  const toggleTask = useToggleTask()
  const [target, setTarget] = useState<ItemTarget | null>(null)
  const loose = sortTasksForDisplay(tasks.filter((t) => t.area === 'casa' && isOpen(t)), today)

  // Hoje: as de todo dia e as mensais do dia; as semanais ficam só em Esta semana (23/12)
  const items = houseItemsOn(house.tasks, house.blocks, house.logs, today).filter((i) => i.task.frequency !== 'semanal')
  const late = houseLate(house.tasks, house.blocks, house.logs, today).filter((l) => !items.some((i) => i.block.id === l.block.id))
  const week = weekRange(today)
  const weekCount = houseCount(house.tasks, house.blocks, house.logs, week.from, week.to)
  const month = monthRange(today)
  const monthly = house.tasks
    .filter((t) => t.frequency === 'mensal' && house.inRoutine(t))
    .flatMap((t) => (t.monthDays.length ? t.monthDays.map((d) => ({ t, d })) : [{ t, d: 0 }]))
    .sort((a, b) => (a.d || 99) - (b.d || 99))
  const weekly = houseWeek(house.tasks, house.blocks, house.logs, today)
  const weekDone = weekly.filter((w) => w.done >= w.total).length
  const toggleWeek = (w: HouseWeekItem, v: boolean) => {
    const day = v ? weekCheckDay(w, today) : (w.doneOn[w.doneOn.length - 1] ?? today)
    house.toggle(w.block.id, day, house.logs.find((l) => l.routineBlockId === w.block.id && l.date === day)?.id ?? null, v)
  }
  // só as mensais (as de todo dia e da semana ficam na semana)
  const monthTasks = house.tasks.filter((t) => t.frequency === 'mensal')
  const monthCount = houseCount(monthTasks, house.blocks, house.logs, month.from, month.to)
  const doneToday = items.filter((i) => i.done).length
  const rooms = house.rooms
    .map((r) => {
      const mine = (t: HouseTask) => t.roomId === r.id
      const nLate = late.filter((l) => mine(l.task)).length
      // a barra é da semana: o que a semana pedia do cômodo e o que já foi feito
      const c = houseCount(house.tasks.filter((t) => t.frequency === 'diario'), house.blocks, house.logs, week.from, week.to, r.id)
      for (const w of weekly.filter((x) => mine(x.task))) {
        c.total += w.total
        c.done += w.done
      }
      return { r, c, nLate }
    })
  const [tools, setTools] = useState<HTMLElement | null>(null)
  const views = usePageViews('casa', 'house', OPTIONS, DEFAULTS)
  const [picked, setPicked] = useState<HView | null>(null)
  const view: HView = picked && views.enabled.includes(picked) ? picked : (views.enabled[0] ?? 'summary')
  const viewData = useHouseViewData()
  const listGroup = views.optionsOf('list').houseGroup === 'comodo' ? 'comodo' : 'periodo'
  const looseList = (
    <ul className="hs-list" aria-label="Outras tarefas da casa">
      {loose.map((t) => (
        <li key={t.id} className="hs-it">
          <Checkbox checked={false} onChange={(v) => toggleTask(t, v)} label={`Concluir: ${t.title}`} />
          <button type="button" onClick={() => setTarget({ kind: 'task', id: t.id, date: t.dueDate && t.dueDate >= today ? t.dueDate : today })}>
            {t.title}
          </button>
          <small>{t.dueDate ? formatShortDate(new Date(t.dueDate + 'T12:00:00')) : ''}</small>
          <StatusBadge status={effectiveStatus(t, today)} />
          <PeekPencil tipo="tarefa" id={t.id} title={t.title} date={t.dueDate} />
        </li>
      ))}
    </ul>
  )
  const taskIcon = useTaskIcons()
  const monthList = (
    <ul className="hs-list" aria-label="Tarefas do mês">
      {monthly.map(({ t, d }) => (
        <li key={`${t.id}-${d}`} className="hs-it">
          {taskIcon(t.id) && <span className="rd-e" aria-hidden>{taskIcon(t.id)}</span>}
          <button type="button" onClick={() => openTask(t)}>
            {t.title}
          </button>
          <small>{d ? `dia ${d}` : '1 vez no mês'}</small>
          <PeekPencil tipo="casa" id={t.id} title={t.title} />
        </li>
      ))}
    </ul>
  )
  const line = (p: { key: string; task: HouseTask; done: boolean; right: ReactNode; late?: boolean; onToggle: (v: boolean) => void }) => (
    <li key={p.key} className={cn('hs-it', p.done && 'is-done', p.late && 'is-late')} style={{ '--c': roomColor(house.rooms, p.task) ?? 'var(--v-brand)' } as React.CSSProperties}>
      <span className="rd-e is-sm" aria-hidden>{taskIcon(p.task.id) ?? (house.rooms.find((r) => r.id === p.task.roomId)?.icon || <House />)}</span>
      <Checkbox checked={p.done} onChange={p.onToggle} label={`Concluir: ${p.task.title}`} />
      <button type="button" onClick={() => openTask(p.task)}>
        {p.task.title}
      </button>
      <small>{p.right}</small>
      <PeekPencil tipo="casa" id={p.task.id} title={p.task.title} />
    </li>
  )
  const roomName = (t: HouseTask) => house.rooms.find((r) => r.id === t.roomId)?.name
  const [showLate, setShowLate] = useLateShown('casa')
  const lateToggle = <LateToggle count={late.length} shown={showLate} onChange={setShowLate} />
  const lateRows = late.map((l) => line({ key: `late-${l.block.id}`, task: l.task, done: false, late: true, right: lateLabel(l), onToggle: (v) => house.toggle(l.block.id, today, null, v) }))
  const lateList = (
    <ul className="hs-list" aria-label="Tarefas atrasadas">
      {lateRows}
    </ul>
  )
  const todayList = (
    <ul className="hs-list" aria-label="Tarefas de hoje">
      {items.map((it) =>
        line({ key: it.block.id, task: it.task, done: it.done, right: [roomName(it.task), timesLabel(it.perDay, it.times)].filter(Boolean).join(' · '), onToggle: (v) => house.toggle(it.block.id, today, it.logId, v) }),
      )}
      {showLate && lateRows}
    </ul>
  )
  const weekRows = (only?: string | null) =>
    weekly
      .filter((w) => (only === undefined || (w.task.roomId ?? null) === only) && (showLate || !w.late || w.done >= w.total))
      .map((w) =>
        line({
          key: w.block.id,
          task: w.task,
          done: w.done >= w.total,
          late: !!w.late && w.done < w.total,
          right: [w.late && w.done < w.total ? lateLabel({ block: w.block, date: w.late }) : describeWhen(w.task).replace(/^tod[ao] (?!semana)/, ''), w.total > 1 ? `${w.done} de ${w.total}` : null].filter(Boolean).join(' · '),
          onToggle: (v) => toggleWeek(w, v),
        }),
      )
  const weekList = (
    <ul className="hs-list" aria-label="Tarefas da semana">
      {weekRows()}
    </ul>
  )
  const todayItems = (only?: string | null, freq?: RoutineFrequency) => (
    <>
      {items
        .filter((it) => (only === undefined || (it.task.roomId ?? null) === only) && (!freq || it.task.frequency === freq))
        .map((it) => (
          <HouseCheckItem key={it.block.id} task={it.task} color={roomColor(house.rooms, it.task)} done={it.done} times={{ done: it.times, per: it.perDay }} onToggle={(v) => house.toggle(it.block.id, today, it.logId, v)} onOpen={() => openTask(it.task)} lead={house.rooms.find((r) => r.id === it.task.roomId)?.icon || <House />} meta={only === undefined ? roomLabel(house.rooms.find((r) => r.id === it.task.roomId)) : undefined} />
        ))}
      {(showLate ? late : [])
        .filter((l) => (only === undefined || (l.task.roomId ?? null) === only) && (!freq || l.task.frequency === freq))
        .map((l) => (
          <HouseCheckItem key={l.block.id} task={l.task} color={roomColor(house.rooms, l.task)} done={false} late onToggle={(v) => house.toggle(l.block.id, today, null, v)} onOpen={() => openTask(l.task)} lead={house.rooms.find((r) => r.id === l.task.roomId)?.icon || <House />} meta={`atrasada · ${lateLabel(l)}`} />
        ))}
    </>
  )

  return (
    <>
      <PageHeader page={page} />
      <div className="mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36">
        <SubpageHub
          parent="casa"
          label="Partes da Casa"
          info={{
            'casa-catalogo': `${house.rooms.length} ${house.rooms.length === 1 ? 'cômodo' : 'cômodos'} · ${house.tasks.length} ${house.tasks.length === 1 ? 'tarefa' : 'tarefas'}`,
            'casa-estoque': 'comida e coisas da casa',
            'casa-rotina': `hoje ${doneToday} de ${items.length} · semana ${weekCount.done} de ${weekCount.total}`,
          }}
        />
        <LowStockAlert />

        <div className="page-toolbar">
          <ViewTabs label="Visualização da casa" options={OPTIONS} enabled={views.enabled} value={view} onChange={setPicked} />
          <div className="ml-auto flex flex-wrap items-center gap-2">
            {view !== 'summary' && lateToggle}
            <SearchBox className="tb-search" label="Buscar na Casa" value={find} onChange={setFind} />
            <ViewsMenu pageLabel="Casa" options={OPTIONS} enabled={views.enabled} onToggle={views.toggle} onMove={views.move} />
            <span ref={setTools} className="contents" />
          </div>
        </div>
        {view === 'summary' && (
          <>
        {rooms.length > 0 && (
          <ul className="hs-rooms" aria-label="A semana por cômodo">
            {rooms.map(({ r, c, nLate }) => (
              <li key={r.id}>
                <Link to="/casa/catalogo" search={{ comodo: r.id } as never}>
                  <i aria-hidden>{r.icon || '🏠'}</i>
                  <b>{r.name}</b>
                  <small>{c.total ? `${c.done} de ${c.total} ${c.total === 1 ? 'feita' : 'feitas'}` : 'nada nesta semana'}</small>
                  <span role="img" aria-label={`Semana: ${c.done} de ${c.total}`}>
                    <u style={{ width: `${c.total ? Math.round((c.done / c.total) * 100) : 0}%` }} />
                  </span>
                  {showLate && nLate > 0 && <em>{nLate === 1 ? '1 atrasada' : `${nLate} atrasadas`}</em>}
                </Link>
              </li>
            ))}
          </ul>
        )}
        <HubPanel
          pageKey="casa"
          slot={tools}
          pageLabel="Casa"
          blocks={[
            {
              id: 'hoje',
              title: 'Hoje',
              label: 'Hoje na casa',
              size: 'm',
              fit: true,
              h: 1.6,
              action: (
                <span className="flex items-center gap-2">
                  {lateToggle}
                  {items.length > 0 && <small className="text-muted">{doneToday} de {items.length}</small>}
                </span>
              ),
              body:
                items.length === 0 && late.length === 0 ? (
                  <PanelEmpty>
                    Nada da casa para hoje.{' '}
                    {house.tasks.length === 0 ? (
                      <Link to="/casa/catalogo" className="font-semibold text-brand">
                        Comece pelo Catálogo de cômodos.
                      </Link>
                    ) : null}
                  </PanelEmpty>
                ) : (
                  todayList
                ),
            },
            {
              id: 'semana',
              title: 'Esta semana',
              size: 'm',
              fit: true,
              h: 1.6,
              action: weekly.length ? <small className="text-muted">{weekDone} de {weekly.length}</small> : undefined,
              body: weekly.length === 0 ? <PanelEmpty>Nenhuma tarefa semanal na rotina.</PanelEmpty> : weekList,
            },
            {
              id: 'casa-atrasadas',
              title: 'Tarefas atrasadas',
              w: 1,
              fit: true,
              h: 1.6,
              action: late.length ? <small className="text-muted">{late.length}</small> : undefined,
              body: late.length && !showLate ? <PanelEmpty>Escondidas. Toque no reloginho para ver.</PanelEmpty> : late.length ? lateList : <PanelEmpty>Nada atrasado.</PanelEmpty>,
            },
            {
              id: 'casa-grandes',
              title: 'Próximas tarefas grandes',
              label: 'Outras tarefas da casa',
              w: 1,
              fit: true,
              h: 1.6,
              body: loose.length ? looseList : <PanelEmpty>Tarefas soltas da casa (de Pendências ou da Caixa de entrada) aparecem aqui, pela data.</PanelEmpty>,
            },
            {
              id: 'casa-mes',
              title: 'Este mês',
              w: 1,
              fit: true,
              h: 1.6,
              action: monthly.length ? <small className="text-muted">{monthCount.done} de {monthCount.total}</small> : undefined,
              body: monthly.length === 0 ? <PanelEmpty>Nenhuma tarefa mensal na rotina.</PanelEmpty> : monthList,
            },
          ]}
        />
          </>
        )}
        {view === 'rooms' && (
          <div className="house-cols">
            {[...house.rooms.map((r) => ({ id: r.id as string | null, label: roomLabel(r), color: r.color ?? null })), { id: null, label: 'Sem cômodo', color: null }]
              .map((g) => ({ ...g, c: houseCount(house.tasks.filter((t) => (house.rooms.some((r) => r.id === t.roomId) ? t.roomId : null) === g.id), house.blocks, house.logs, week.from, week.to) }))
              .filter((g) => g.c.total > 0 || (g.id !== null && house.tasks.some((t) => t.roomId === g.id)))
              .map((g) => {
                const roomItems = items.filter((i) => (i.task.roomId ?? null) === g.id).length + late.filter((l) => (l.task.roomId ?? null) === g.id).length
                return (
                  <section key={g.id ?? 'sem'} className="card room-block" aria-label={g.label} style={{ '--c': g.color ?? 'var(--v-muted)' } as React.CSSProperties}>
                    <div className="room-block-head">
                      <h2 className="m-0">{g.label}</h2>
                      <span className="room-block-n ml-auto" aria-label={`Semana: ${g.c.done} de ${g.c.total}`}>
                        semana {g.c.done}/{g.c.total}
                      </span>
                    </div>
                    <div className="room-block-body">
                      <span className="house-bar" role="img" aria-label={`Semana: ${g.c.done} de ${g.c.total}`}>
                        <i style={{ width: `${g.c.total ? Math.round((g.c.done / g.c.total) * 100) : 0}%` }} />
                      </span>
                      {roomItems ? <div className="flex flex-col gap-1.5">{todayItems(g.id)}</div> : <p className="m-0 text-sm text-muted">Nada deste cômodo hoje.</p>}
                      {weekRows(g.id).length > 0 && (
                        <>
                          <h3 className="group-label m-0">Esta semana</h3>
                          <ul className="hs-list">{weekRows(g.id)}</ul>
                        </>
                      )}
                    </div>
                  </section>
                )
              })}
            {house.tasks.length === 0 && <FirstStep />}
          </div>
        )}
        {view === 'frequency' && (
          <div className="house-cols">
            {FREQ_COLS.map((c) => {
              const todayN = items.filter((i) => i.task.frequency === c.freq).length + late.filter((l) => l.task.frequency === c.freq).length
              const rest = c.freq === 'semanal' ? weekly.length : c.freq === 'mensal' ? monthly.length : 0
              return (
                <section key={c.freq} className="card room-block" aria-label={c.label} style={{ '--c': c.color } as React.CSSProperties}>
                  <div className="room-block-head">
                    <h2 className="m-0">{c.label}</h2>
                    <span className="room-block-n ml-auto">
                      {c.freq === 'diario' ? `hoje ${items.filter((i) => i.task.frequency === 'diario' && i.done).length}/${items.filter((i) => i.task.frequency === 'diario').length}` : c.freq === 'semanal' ? `semana ${weekCount.done}/${weekCount.total}` : `mês ${monthCount.done}/${monthCount.total}`}
                    </span>
                  </div>
                  <div className="room-block-body">
                    {todayN > 0 && (
                      <>
                        {c.freq !== 'diario' && <h3 className="group-label m-0">Hoje</h3>}
                        <div className="flex flex-col gap-1.5">{todayItems(undefined, c.freq)}</div>
                      </>
                    )}
                    {c.freq === 'semanal' && weekly.length > 0 && (
                      <>
                        <h3 className="group-label m-0">Na semana</h3>
                        {weekList}
                      </>
                    )}
                    {c.freq === 'mensal' && monthly.length > 0 && (
                      <>
                        <h3 className="group-label m-0">No mês</h3>
                        {monthList}
                      </>
                    )}
                    {todayN === 0 && rest === 0 && <p className="m-0 text-sm text-muted">{c.freq === 'diario' ? 'Nada de todo dia para hoje.' : 'Nada aqui na rotina.'}</p>}
                  </div>
                </section>
              )
            })}
            {house.tasks.length === 0 && <FirstStep />}
          </div>
        )}
        {view === 'list' && listStyleOf(views.optionsOf('list')) === 'notion' && (
          <>
            <ListStyleSwitch value="notion" onChange={(v) => views.setOptions('list', { listStyle: v })} />
            <ForeignView id="list" notionList data={viewData} today={today} options={views.optionsOf('list')} setOptions={(p) => views.setOptions('list', p)} />
          </>
        )}
        {view === 'list' && listStyleOf(views.optionsOf('list')) !== 'notion' && (
          <>
          <div className="flex flex-wrap items-center gap-2">
            <ListStyleSwitch value="cor" onChange={(v) => views.setOptions('list', { listStyle: v })} />
            <div className="filter-seg ml-auto">
              <Segmented<'periodo' | 'comodo'> label="Agrupar a lista da casa" value={listGroup} onChange={(v) => views.setOptions('list', { houseGroup: v })} options={[{ value: 'periodo', label: 'Por período' }, { value: 'comodo', label: 'Por cômodo' }]} />
            </div>
          </div>
          {listGroup === 'comodo' ? (
            <section className="card flex min-w-0 flex-col gap-2" aria-label="Lista da casa por cômodo">
              {[...house.rooms.map((r) => ({ id: r.id as string | null, label: roomLabel(r), color: r.color ?? null })), { id: null, label: 'Sem cômodo', color: null }].map((g) => {
                const inRoom = (t: HouseTask) => (house.rooms.some((r) => r.id === t.roomId) ? (t.roomId ?? null) : null) === g.id
                const nToday = items.filter((i) => inRoom(i.task)).length + late.filter((l) => inRoom(l.task)).length
                const month = monthly.filter(({ t }) => inRoom(t))
                if (!nToday && !month.length && !weekRows(g.id).length) return null
                return (
                  <div key={g.id ?? 'sem'} className="flex flex-col gap-1.5" role="group" aria-label={g.label}>
                    <h3 className="group-label mb-0 mt-1 flex items-center gap-1.5">
                      {g.color && <i className="room-dot" style={{ background: g.color }} aria-hidden />}
                      {g.label}
                    </h3>
                    {nToday > 0 && <div className="flex flex-col gap-1.5">{todayItems(g.id)}</div>}
                    {weekRows(g.id).length > 0 && <ul className="hs-list" aria-label={`Esta semana: ${g.label}`}>{weekRows(g.id)}</ul>}
                    {month.length > 0 && (
                      <ul className="m-0 flex list-none flex-col gap-1 p-0" aria-label={`Este mês: ${g.label}`}>
                        {month.map(({ t, d }) => (
                          <li key={`${t.id}-${d}`} className="pend-row" style={{ '--p': roomColor(house.rooms, t) ?? 'var(--v-no-pillar)' } as React.CSSProperties}>
                            <button type="button" className="pend-title flex-1" onClick={() => openTask(t)}>
                              {t.title}
                            </button>
                            <span className="text-xs text-muted">{d ? `mês · dia ${d}` : 'mês · 1 vez'}</span>
                            <PeekPencil tipo="casa" id={t.id} title={t.title} />
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )
              })}
              {!items.length && !late.length && !monthly.length && !weekly.length && <p className="m-0 text-sm text-muted">Nada da casa para hoje.</p>}
              {loose.length > 0 && (
                <>
                  <h3 className="group-label mb-0 mt-2">Outras tarefas da casa</h3>
                  {looseList}
                </>
              )}
            </section>
          ) : (
          <section className="card flex min-w-0 flex-col gap-2" aria-label="Lista da casa">
            <h2 className="house-h2">Hoje</h2>
            {items.length || late.length ? <div className="flex flex-col gap-1.5">{todayItems()}</div> : <p className="m-0 text-sm text-muted">Nada da casa para hoje.</p>}
            {weekly.length > 0 && (
              <>
                <h3 className="group-label mb-0 mt-2">Esta semana</h3>
                {weekList}
              </>
            )}
            {loose.length > 0 && (
              <>
                <h3 className="group-label mb-0 mt-2">Outras tarefas da casa</h3>
                {looseList}
              </>
            )}
            {monthly.length > 0 && (
              <>
                <h3 className="group-label mb-0 mt-2">Este mês</h3>
                {monthList}
              </>
            )}
          </section>
          )}
          </>
        )}
        {!isOwn(view) && <ForeignView key={view} id={view} data={viewData} today={today} options={views.optionsOf(view)} setOptions={(p) => views.setOptions(view, p)} />}

        <section className="card min-w-0" aria-label="Wishlist da casa">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <h2 className="house-h2">Wishlist da casa</h2>
            <Link to="/pilares/financas/wishlist" className="text-xs font-semibold text-brand">
              ver na Wishlist ›
            </Link>
            <Button size="sm" variant="secondary" className="ml-auto" onClick={() => setNewWish(true)}>
              <Plus /> Novo desejo
            </Button>
          </div>
          {wishes.length === 0 ? (
            <EmptyState title="Nenhum desejo da casa ainda">
              <p className="m-0">Anote o que quer comprar para a casa: o cômodo, o preço e onde comprar.</p>
            </EmptyState>
          ) : (
            <WishTable wishes={wishes} house={house} onOpen={(w) => setWishId(w.id)} />
          )}
        </section>
      </div>
      <ItemDialog target={target} onClose={() => setTarget(null)} />
      <WishDialog item={null} creating={newWish} area="casa" onOpenChange={(o) => !o && setNewWish(false)} />
      <WishItemDialog itemId={wishId} onClose={() => setWishId(null)} />
    </>
  )
}

function WishTable({ wishes, house, onOpen }: { wishes: WishlistItem[]; house: ReturnType<typeof useHouse>; onOpen: (w: WishlistItem) => void }) {
  const update = useUpdate('wishlist_items')
  const patch = (w: WishlistItem, p: Partial<WishlistItem>) => update.mutate({ id: w.id, patch: p })
  const roomOf = (w: WishlistItem) => house.rooms.find((r) => r.id === w.roomId)
  const order = (w: WishlistItem) => {
    const i = house.rooms.findIndex((r) => r.id === w.roomId)
    return i < 0 ? 999 : i
  }
  const columns: NCol<WishlistItem>[] = [
    textCol('title', 'Item', (w) => w.title, {
      fixed: true,
      group: undefined,
      filter: undefined,
      cell: (w) => (
        <span className="flex items-center gap-1.5">
          <button type="button" className="pend-title text-left" onClick={() => onOpen(w)}>
            {w.title}
          </button>
          <PeekPencil tipo="desejo" id={w.id} title={w.title} />
        </span>
      ),
    }),
    textCol('room', 'Cômodo', (w) => (roomOf(w) ? roomLabel(roomOf(w)!) : ''), {
      hiddenByDefault: true,
      // separada por cômodo (na ordem dos cômodos); o que não tem cômodo fica no fim
      group: (w) => ({ key: roomOf(w)?.id ?? 'sem', label: roomOf(w) ? roomLabel(roomOf(w)!) : 'Sem cômodo', order: order(w) }),
    }),
    textCol('priority', 'Prioridade', (w) => (w.priority ? PRIORITY_LABELS[w.priority] : ''), {
      cell: (w) => (
        <PickChip
          label="Prioridade"
          display={w.priority ? PRIORITY_LABELS[w.priority] : 'Sem'}
          value={w.priority ?? ''}
          options={[{ value: '', label: 'Sem prioridade' }, ...TASK_PRIORITIES.map((k) => ({ value: k, label: PRIORITY_LABELS[k] }))]}
          onPick={(v) => patch(w, { priority: (v || null) as WishlistItem['priority'] })}
        />
      ),
    }),
    textCol('price', 'Preço', (w) => w.price ?? 0, {
      group: undefined,
      filter: undefined,
      cell: (w) => priceLabel(w.price) || <span className="text-muted">—</span>,
      footer: (rows) => {
        const sum = rows.filter(wishOpen).reduce((n, w) => n + (w.price ?? 0), 0)
        return sum ? `${priceLabel(sum)} a comprar` : ''
      },
    }),
    textCol('store', 'Onde comprar', (w) => w.store, {
      cell: (w) =>
        w.url ? (
          <a href={w.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-brand">
            {w.store || 'link'} <ExternalLink className="h-3.5 w-3.5" aria-hidden />
          </a>
        ) : (
          (w.store ?? <span className="text-muted">—</span>)
        ),
    }),
    textCol('status', 'Status', (w) => WISH_STATUS_LABELS[w.status], {
      cell: (w) => <PickChip label="Status" display={WISH_STATUS_LABELS[w.status]} value={w.status} options={WISH_STATUSES.map((k) => ({ value: k, label: WISH_STATUS_LABELS[k] }))} onPick={(v) => patch(w, { status: v })} />,
    }),
  ]
  return (
    <NotionTable
      props="desejo"
      label="Wishlist da casa"
      rows={wishes}
      columns={columns}
      rowKey={(w) => w.id}
      rowClass={(w) => w.status === 'comprado' && 'is-done'}
      rowStyle={(w) => ({ '--p': roomOf(w)?.color ?? 'var(--v-no-pillar)' }) as React.CSSProperties}
      searchText={(w) => `${w.title} ${w.store ?? ''}`}
      countLabel={(n) => (n === 1 ? '1 item' : `${n} itens`)}
      defaults={{ group: 'room' }}
    />
  )
}

function FirstStep() {
  return (
    <p className="m-0 text-sm text-muted">
      Nada da casa ainda.{' '}
      <Link to="/casa/catalogo" className="font-semibold text-brand">
        Comece pelo Catálogo de cômodos.
      </Link>
    </p>
  )
}
