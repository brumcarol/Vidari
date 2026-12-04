import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { ExternalLink, Plus } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { useCollection, useUpdate } from '@/data/hooks'
import { DuoIcon } from '@/design-system/icons/Icon'
import { PRIORITY_LABELS, TASK_PRIORITIES, WISH_STATUS_LABELS, WISH_STATUSES, type HouseTask, type WishlistItem } from '@/domain/entities'
import { houseCount, houseItemsOn, houseLate, lateLabel, monthRange, roomLabel, weekRange } from '@/domain/house'
import { PageHeader } from '../common/PageHeader'
import { StatStrip } from '../common/StatStrip'
import { ForeignView } from '../catalog/ForeignView'
import { allViewOptions, type AnyView } from '../catalog/options'
import { usePageViews, ViewsMenu, ViewTabs } from '../common/PageViews'
import { useHouseViewData } from './houseViewData'
import { ItemDialog, type ItemTarget } from '../calendar/ItemDialog'
import { isOpen, sortTasksForDisplay, useTasks, useToggleTask } from '@/domain/hooks'
import { effectiveStatus } from '@/domain/statuses'
import { Button, Checkbox, EmptyState, StatusBadge } from '@/design-system/components'
import { formatShortDate, todayISO } from '@/lib/format'
import { PickChip } from '../common/EditChips'
import { HouseTaskDialog } from './HouseTaskDialog'
import { HouseCheckItem, roomColor } from './HouseItem'
import { useHouse } from './useHouse'
import { priceLabel, WishDialog } from './WishDialog'
import { WishItemDialog } from '../wishlist/WishItemDialog'

const IDS = ['summary', 'rooms', 'list'] as const
type HView = (typeof IDS)[number] | AnyView
const OPTIONS = allViewOptions(IDS, { list: 'tudo da casa numa lista só' })
const isOwn = (v: HView) => (IDS as readonly string[]).includes(v)
const DEFAULTS: HView[] = ['summary', 'rooms', 'list']

/** Casa: o resumo, atalhos para o Catálogo de cômodos e a Rotina da casa, e a Wishlist da casa. */
export function HousePage() {
  const page = pageByKey('casa')!
  const house = useHouse()
  const today = todayISO()
  const [editing, setEditing] = useState<HouseTask | null>(null)
  const wishes = (useCollection('wishlist_items').data ?? []).filter((w) => w.area === 'casa').sort((a, b) => a.position - b.position)
  const [wishId, setWishId] = useState<string | null>(null)
  const [newWish, setNewWish] = useState(false)
  // tarefas soltas da área Casa (vindas da Caixa de entrada, de Pendências…)
  const { tasks } = useTasks()
  const toggleTask = useToggleTask()
  const [target, setTarget] = useState<ItemTarget | null>(null)
  const loose = sortTasksForDisplay(tasks.filter((t) => t.area === 'casa' && isOpen(t)), today)

  const items = houseItemsOn(house.tasks, house.blocks, house.logs, today, true)
  const late = houseLate(house.tasks, house.blocks, house.logs, today).filter((l) => !items.some((i) => i.block.id === l.block.id))
  const week = weekRange(today)
  const weekCount = houseCount(house.tasks, house.blocks, house.logs, week.from, week.to)
  const month = monthRange(today)
  const monthly = house.tasks
    .filter((t) => t.frequency === 'mensal' && house.inRoutine(t))
    .flatMap((t) => (t.monthDays.length ? t.monthDays.map((d) => ({ t, d })) : [{ t, d: 0 }]))
    .sort((a, b) => (a.d || 99) - (b.d || 99))
  // só as mensais (as de todo dia e da semana ficam na semana)
  const monthTasks = house.tasks.filter((t) => t.frequency === 'mensal')
  const monthCount = houseCount(monthTasks, house.blocks, house.logs, month.from, month.to)
  const doneToday = items.filter((i) => i.done).length
  const rooms = house.rooms
    .map((r) => ({ r, c: houseCount(house.tasks, house.blocks, house.logs, week.from, week.to, r.id) }))
    .filter((x) => x.c.total > 0)
  const openWishes = wishes.filter((w) => w.status !== 'comprado').length
  const views = usePageViews('casa', 'house', OPTIONS, DEFAULTS)
  const [picked, setPicked] = useState<HView | null>(null)
  const view: HView = picked && views.enabled.includes(picked) ? picked : (views.enabled[0] ?? 'summary')
  const viewData = useHouseViewData()
  const looseList = (
    <ul className="m-0 flex list-none flex-col gap-1.5 p-0" aria-label="Outras tarefas da casa">
      {loose.map((t) => (
        <li key={t.id} className="pend-row" style={{ '--p': 'var(--v-no-pillar)' } as React.CSSProperties}>
          <Checkbox checked={false} onChange={(v) => toggleTask(t, v)} label={`Concluir: ${t.title}`} />
          <button type="button" className="pend-title flex-1" onClick={() => setTarget({ kind: 'task', id: t.id, date: t.dueDate && t.dueDate >= today ? t.dueDate : today })}>
            {t.title}
          </button>
          {t.dueDate && <span className="text-xs text-muted">{formatShortDate(new Date(t.dueDate + 'T12:00:00'))}</span>}
          <StatusBadge status={effectiveStatus(t, today)} />
        </li>
      ))}
    </ul>
  )
  const monthList = (
    <ul className="m-0 flex list-none flex-col gap-1 p-0" aria-label="Tarefas do mês">
      {monthly.map(({ t, d }) => (
        <li key={`${t.id}-${d}`} className="pend-row" style={{ '--p': 'var(--v-no-pillar)' } as React.CSSProperties}>
          <button type="button" className="pend-title flex-1" onClick={() => setEditing(t)}>
            {t.title}
          </button>
          <span className="text-xs text-muted">{d ? `dia ${d}` : '1 vez no mês'}</span>
        </li>
      ))}
    </ul>
  )
  const todayItems = (only?: string | null) => (
    <>
      {items
        .filter((it) => only === undefined || (it.task.roomId ?? null) === only)
        .map((it) => (
          <HouseCheckItem key={it.block.id} task={it.task} color={roomColor(house.rooms, it.task)} done={it.done} onToggle={(v) => house.toggle(it.block.id, today, it.logId, v)} onOpen={() => setEditing(it.task)} meta={only === undefined ? roomLabel(house.rooms.find((r) => r.id === it.task.roomId)) : undefined} />
        ))}
      {late
        .filter((l) => only === undefined || (l.task.roomId ?? null) === only)
        .map((l) => (
          <HouseCheckItem key={l.block.id} task={l.task} color={roomColor(house.rooms, l.task)} done={false} late onToggle={(v) => house.toggle(l.block.id, today, null, v)} onOpen={() => setEditing(l.task)} meta={`atrasada · ${lateLabel(l)}`} />
        ))}
    </>
  )

  return (
    <>
      <PageHeader page={page} />
      <div className="mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36">
        <div className="grid grid-cols-1 gap-3 tablet:grid-cols-2">
          <Link to="/casa/catalogo" className="card house-link">
            <DuoIcon name="notebook-pen" color="var(--v-brand)" />
            <span className="min-w-0 flex-1">
              <span className="house-link-title">Catálogo de cômodos</span>
              <span className="house-link-sub">
                {house.rooms.length} {house.rooms.length === 1 ? 'cômodo' : 'cômodos'} · {house.tasks.length} {house.tasks.length === 1 ? 'tarefa' : 'tarefas'}
              </span>
            </span>
            <span className="btn btn-primary btn-sm">Abrir →</span>
          </Link>
          <Link to="/casa/rotina" className="card house-link">
            <DuoIcon name="clock" color="var(--v-brand)" />
            <span className="min-w-0 flex-1">
              <span className="house-link-title">Rotina da casa</span>
              <span className="house-link-sub">
                Hoje: {doneToday} de {items.length} · semana {weekCount.done} de {weekCount.total}
              </span>
            </span>
            <span className="btn btn-primary btn-sm">Abrir →</span>
          </Link>
        </div>

        <div className="page-toolbar">
          <ViewTabs label="Visualização da casa" options={OPTIONS} enabled={views.enabled} value={view} onChange={setPicked} />
          <div className="ml-auto">
            <ViewsMenu pageLabel="Casa" options={OPTIONS} enabled={views.enabled} onToggle={views.toggle} />
          </div>
        </div>
        {view === 'summary' && (
          <>
            <StatStrip
              label="Resumo da casa"
              items={[
                { label: 'Feitas hoje', value: `${doneToday} de ${items.length}`, pct: items.length ? (doneToday / items.length) * 100 : 0 },
                { label: 'Feitas na semana', value: `${weekCount.done} de ${weekCount.total}`, pct: weekCount.total ? (weekCount.done / weekCount.total) * 100 : 0 },
                { label: late.length === 1 ? 'Atrasada' : 'Atrasadas', value: late.length, tone: 'late', pct: late.length ? 100 : 0 },
                { label: 'Na wishlist da casa', value: openWishes, sub: openWishes === 1 ? 'item' : 'itens' },
              ]}
            />

        <div className="grid grid-cols-1 items-start gap-4 desktop:grid-cols-[1.1fr_1fr]">
          <section className="card flex min-w-0 flex-col gap-2" aria-label="Hoje na casa">
            <h2 className="house-h2">Hoje na casa</h2>
            {items.length === 0 && late.length === 0 && loose.length === 0 ? (
              <p className="m-0 text-sm text-muted">
                Nada da casa para hoje.{' '}
                {house.tasks.length === 0 ? (
                  <Link to="/casa/catalogo" className="font-semibold text-brand">
                    Comece pelo Catálogo de cômodos.
                  </Link>
                ) : null}
              </p>
            ) : (
              <div className="flex flex-col gap-1.5">{todayItems()}</div>
            )}
            {loose.length > 0 && (
              <>
                <h3 className="group-label mb-0 mt-2">Outras tarefas da casa</h3>
                {looseList}
              </>
            )}
            {rooms.length > 0 && (
              <>
                <h3 className="group-label mb-0 mt-2">A semana por cômodo</h3>
                <ul className="house-bars m-0 list-none p-0" aria-label="A semana por cômodo">
                  {rooms.map(({ r, c }) => (
                    <li key={r.id}>
                      <span className="truncate text-sm">{roomLabel(r)}</span>
                      <span className="house-bar" role="img" aria-label={`${c.done} de ${c.total}`}>
                        <i style={{ width: `${Math.round((c.done / c.total) * 100)}%` }} />
                      </span>
                      <span className="text-xs text-muted">
                        {c.done}/{c.total}
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>

          <section className="card flex min-w-0 flex-col gap-2" aria-label="Este mês">
            <h2 className="house-h2">Este mês</h2>
            {monthly.length === 0 ? (
              <p className="m-0 text-sm text-muted">Nenhuma tarefa mensal na rotina.</p>
            ) : (
              monthList
            )}
            <p className="m-0 text-xs text-muted">
              {monthly.length > 0 && `Feitas no mês: ${monthCount.done} de ${monthCount.total}. `}O que é mensal aparece aqui e no Calendário (Mensal, Semanal e Diária).
            </p>
          </section>
        </div>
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
                  <section key={g.id ?? 'sem'} className="card flex min-w-0 flex-col gap-2" aria-label={g.label}>
                    <h2 className="house-h2">
                      {g.color && <i className="room-dot" style={{ background: g.color }} aria-hidden />}
                      {g.label}
                    </h2>
                    <div className="house-bars-row">
                      <span className="house-bar" role="img" aria-label={`Semana: ${g.c.done} de ${g.c.total}`}>
                        <i style={{ width: `${g.c.total ? Math.round((g.c.done / g.c.total) * 100) : 0}%` }} />
                      </span>
                      <span className="text-xs text-muted">
                        semana {g.c.done}/{g.c.total}
                      </span>
                    </div>
                    {roomItems ? <div className="flex flex-col gap-1.5">{todayItems(g.id)}</div> : <p className="m-0 text-sm text-muted">Nada deste cômodo hoje.</p>}
                  </section>
                )
              })}
            {house.tasks.length === 0 && (
              <p className="m-0 text-sm text-muted">
                Nada da casa ainda.{' '}
                <Link to="/casa/catalogo" className="font-semibold text-brand">
                  Comece pelo Catálogo de cômodos.
                </Link>
              </p>
            )}
          </div>
        )}
        {view === 'list' && (
          <section className="card flex min-w-0 flex-col gap-2" aria-label="Lista da casa">
            <h2 className="house-h2">Hoje</h2>
            {items.length || late.length ? <div className="flex flex-col gap-1.5">{todayItems()}</div> : <p className="m-0 text-sm text-muted">Nada da casa para hoje.</p>}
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
        {!isOwn(view) && <ForeignView key={view} id={view} data={viewData} today={today} options={views.optionsOf(view)} setOptions={(p) => views.setOptions(view, p)} />}

        <section className="card min-w-0" aria-label="Wishlist da casa">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <h2 className="house-h2">Wishlist da casa</h2>
            <Link to="/wishlist" className="text-xs font-semibold text-brand">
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
      <HouseTaskDialog house={house} task={editing} draft={null} onOpenChange={(o) => !o && setEditing(null)} />
      <ItemDialog target={target} onClose={() => setTarget(null)} />
      <WishDialog item={null} creating={newWish} area="casa" onOpenChange={(o) => !o && setNewWish(false)} />
      <WishItemDialog itemId={wishId} onClose={() => setWishId(null)} />
    </>
  )
}

function WishTable({ wishes, house, onOpen }: { wishes: WishlistItem[]; house: ReturnType<typeof useHouse>; onOpen: (w: WishlistItem) => void }) {
  const update = useUpdate('wishlist_items')
  const patch = (w: WishlistItem, p: Partial<WishlistItem>) => update.mutate({ id: w.id, patch: p })
  // separada por cômodo (na ordem dos cômodos); o que não tem cômodo fica no fim
  const known = (id: string | null | undefined) => !!id && house.rooms.some((r) => r.id === id)
  const groups = [
    ...house.rooms.map((r) => ({ key: r.id, label: roomLabel(r), color: r.color ?? null, items: wishes.filter((w) => w.roomId === r.id) })),
    { key: 'sem', label: 'Sem cômodo', color: null, items: wishes.filter((w) => !known(w.roomId)) },
  ].filter((g) => g.items.length > 0)
  return (
    <div className="overflow-x-auto">
      <table className="pend-table">
        <thead>
          <tr>
            <th scope="col">Item</th>
            <th scope="col">Prioridade</th>
            <th scope="col">Preço</th>
            <th scope="col">Onde comprar</th>
            <th scope="col">Status</th>
          </tr>
        </thead>
        {groups.map((g) => {
          const open = g.items.filter((w) => w.status !== 'comprado')
          const sum = open.reduce((n, w) => n + (w.price ?? 0), 0)
          return (
            <tbody key={g.key} aria-label={g.label}>
              <tr className="wish-group">
                <th scope="rowgroup" colSpan={5}>
                  {g.color && <i className="room-dot" style={{ background: g.color }} aria-hidden />}
                  {g.label}
                  <span>
                    {' '}
                    · {g.items.length} {g.items.length === 1 ? 'item' : 'itens'}
                    {sum > 0 ? ` · ${priceLabel(sum)} a comprar` : ''}
                  </span>
                </th>
              </tr>
              {g.items.map((w) => (
                <tr key={w.id} className={w.status === 'comprado' ? 'is-done' : undefined} style={{ '--p': g.color ?? 'var(--v-no-pillar)' } as React.CSSProperties}>
                  <td>
                    <button type="button" className="pend-title text-left" onClick={() => onOpen(w)}>
                      {w.title}
                    </button>
                  </td>
                  <td>
                    <PickChip
                      label="Prioridade"
                      display={w.priority ? PRIORITY_LABELS[w.priority] : 'Sem'}
                      value={w.priority ?? ''}
                      options={[{ value: '', label: 'Sem prioridade' }, ...TASK_PRIORITIES.map((k) => ({ value: k, label: PRIORITY_LABELS[k] }))]}
                      onPick={(v) => patch(w, { priority: (v || null) as WishlistItem['priority'] })}
                    />
                  </td>
                  <td>{priceLabel(w.price) || <span className="text-muted">—</span>}</td>
                  <td>
                    {w.url ? (
                      <a href={w.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-brand">
                        {w.store || 'link'} <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                      </a>
                    ) : (
                      (w.store ?? <span className="text-muted">—</span>)
                    )}
                  </td>
                  <td>
                    <PickChip label="Status" display={WISH_STATUS_LABELS[w.status]} value={w.status} options={WISH_STATUSES.map((k) => ({ value: k, label: WISH_STATUS_LABELS[k] }))} onPick={(v) => patch(w, { status: v })} />
                  </td>
                </tr>
              ))}
            </tbody>
          )
        })}
      </table>
    </div>
  )
}
