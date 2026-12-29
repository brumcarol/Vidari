import { useCollection, useUpdate } from '@/data/hooks'
import { careEmoji } from '@/domain/careEmoji'
import { BlockCard } from '../common/BlockCard'
import { useState, type ReactNode } from 'react'
import { useSearch } from '@tanstack/react-router'
import { ChevronDown, Pencil, Plus, ShoppingBag } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { useInsert } from '@/data/hooks'
import { Button, EmptyState, PillGroup, Segmented } from '@/design-system/components'
import { wishOpen, type HouseRoom, type HouseTask, type RoutineFrequency, type WishlistItem } from '@/domain/entities'
import { describeWhen, houseItemsOn, houseTaskStatus, roomLabel, weekRange, type HouseTaskStatus } from '@/domain/house'
import { priceLabel, WishDialog } from './WishDialog'
import { addDaysISO, todayISO } from '@/lib/format'
import { cn } from '@/lib/cn'
import { PageHeader } from '../common/PageHeader'
import { ForeignView } from '../catalog/ForeignView'
import { allViewOptions, type AnyView } from '../catalog/options'
import { usePageViews, ViewsMenu, ViewTabs } from '../common/PageViews'
import { useTaskIcons } from './taskIcons'
import { HouseTaskDialog, type HouseTaskDraft } from './HouseTaskDialog'
import { RoomDialog } from './RoomDialog'
import { LateToggle, useLateShown } from '../common/LateToggle'
import { useOpenItem } from '../item/useOpenItem'
import { genderize, useHouseSpace, useSpaceViewData, type Space, type SpaceTask } from './space'
import { useHouse } from './useHouse'
import { EditPencil } from '../common/EditPencil'
import { PeekPencil } from '../calendar/ItemPencil'
import { SearchBox } from '../common/SearchBox'
import { matchesItem } from '@/lib/search'
import { NotionTable, textCol, type NCol } from '../common/NotionTable'
import { DragHandle, useDragReorder } from '../common/Reorder'

const COLUMNS: { freq: RoutineFrequency; label: string }[] = [
  { freq: 'diario', label: 'Todo dia' },
  { freq: 'semanal', label: 'Toda semana' },
  { freq: 'mensal', label: 'Todo mês' },
]
/**
 * As 3 visualizações (Blocos, Abas e Seções) valem para os dois jeitos de agrupar, escolhidos no botão ao lado:
 * por cômodo/área ou por frequência (15/12). Tabela e Cards ela liga em “Visualizações” se quiser.
 */
const IDS = ['rooms', 'areatabs', 'sections', 'table', 'cards'] as const
type CView = (typeof IDS)[number] | AnyView
type By = 'area' | 'freq'
const OPTIONS = allViewOptions(IDS, { rooms: 'cada grupo num bloco', areatabs: 'um de cada vez', sections: 'cada um abre e fecha' }, { rooms: 'Blocos', areatabs: 'Abas', sections: 'Seções' })
const isOwn = (v: CView) => (IDS as readonly string[]).includes(v)
const DEFAULTS: CView[] = ['rooms', 'areatabs', 'sections']
const FREQ_ICON: Record<RoutineFrequency, string> = { diario: '☀', semanal: '◔', mensal: '◉' }
/** cômodo sem cor escolhida: uma cor de reserva, para nenhum ficar cinza (a que ela escolher em “Editar” vale sempre) */
const SPARE_COLORS = ['#4f9e86', '#d0668f', '#4a8fb8', '#a26fc4', '#d0874a', '#6f7fd0', '#7fa14a', '#c45656']
const FREQ_COLOR: Record<RoutineFrequency, string> = { diario: '#4f8f6f', semanal: '#4a78b8', mensal: '#a8557f' }
const ALL = '__todos'
const NONE = '__sem'

/** Catálogo de cômodos: tudo o que a casa pede, cômodo por cômodo, todo dia, toda semana e todo mês. */
export function CatalogPage() {
  const space = useHouseSpace()
  const house = useHouse()
  return <SpaceCatalog space={space} renderDialog={(p) => <HouseTaskDialog house={house} task={p.task as HouseTask | null} draft={p.draft} onOpenChange={p.onOpenChange} />} withWishes />
}

export type TaskDialogProps = { task: SpaceTask | null; draft: HouseTaskDraft | null; onOpenChange: (o: boolean) => void }

/**
 * O Catálogo de um espaço (Casa ou Beleza): os cômodos/áreas com as tarefas/cuidados, por frequência, tabela e cartões.
 * `renderDialog`: a janelinha de editar de cada espaço; `roomExtra`: o que vai no fim do bloco de cada cômodo/área.
 */
export function SpaceCatalog({ space: house, renderDialog, withWishes, roomExtra }: { space: Space; renderDialog: (p: TaskDialogProps) => ReactNode; withWishes?: boolean; roomExtra?: (roomId: string, label: string) => ReactNode }) {
  const page = pageByKey(house.pages.catalog)!
  const W = house.w
  const [roomPick, setRoomPick] = useState<string>((useSearch({ strict: false }) as { comodo?: string }).comodo ?? ALL)
  const [find, setFind] = useState('')
  const [wishRoom, setWishRoom] = useState<string | null | undefined>(undefined)
  const [editingRoom, setEditingRoom] = useState<HouseRoom | null>(null)
  const [creatingRoom, setCreatingRoom] = useState(false)
  const [editing, setEditing] = useState<SpaceTask | null>(null)
  const openItem = useOpenItem()
  const openTask = (t: SpaceTask) => openItem(house.itemKind, t.id)
  const [draft, setDraft] = useState<HouseTaskDraft | null>(null)
  const views = usePageViews(house.pages.catalog, house.viewsArea, OPTIONS, DEFAULTS)
  const [picked, setPicked] = useState<CView | null>(null)
  const [by, setBy] = useState<By>('area')
  const [freqPick, setFreqPick] = useState<RoutineFrequency>('diario')
  const view: CView = picked && views.enabled.includes(picked) ? picked : (views.enabled[0] ?? 'rooms')
  const viewData = useSpaceViewData(house.key)
  const today = todayISO()

  const roomExists = (id: string | null | undefined) => !!id && house.rooms.some((r) => r.id === id)
  const orphans = house.tasks.filter((t) => !roomExists(t.roomId))
  // o cômodo escolhido pode ter sido excluído
  const picked0 = roomPick === ALL || roomPick === NONE || roomExists(roomPick) ? roomPick : ALL
  // na visão Abas aparece um cômodo de cada vez: sem escolha, o primeiro
  const pick = view === 'areatabs' && by === 'area' && picked0 === ALL ? (house.rooms[0]?.id ?? (orphans.length ? NONE : ALL)) : picked0
  // a situação de cada tarefa agora (pelos checks da rotina): feita, para hoje, atrasada, faltando ou em dia
  const status = new Map<string, HouseTaskStatus>(
    house.tasks.map((t) => {
      const st = houseTaskStatus(house.blockOf(t), house.logs, today)
      return [t.id, { ...st, label: genderize(house, st.label) }]
    }),
  )
  const statusOf = (t: SpaceTask) => status.get(t.id)!
  const inPick = pick === ALL ? house.tasks : pick === NONE ? orphans : house.tasks.filter((t) => t.roomId === pick)
  const isLate = (t: SpaceTask) => statusOf(t).state === 'atrasada'
  const [showLate, setShowLate] = useLateShown(`${house.key}-catalogo`)
  const visible = (t: SpaceTask) => matchesItem(t, find) && (showLate || !isLate(t))
  const shown = inPick.filter(visible)
  // o que falta comprar ou repor: os desejos da Casa ligados ao cômodo, ainda não comprados
  const wishes = (useCollection('wishlist_items').data ?? []).filter((x) => withWishes && x.area === 'casa' && wishOpen(x)).sort((a, b) => a.position - b.position)
  const selectedRoom = house.rooms.find((r) => r.id === pick) ?? null
  const draftRoom = selectedRoom?.id ?? null
  // ⋮⋮ dos cômodos: a ordem fica no próprio cômodo e vale no app todo (Casa, Rotina da casa, Wishlist)
  const roomDrag = useDragReorder(house.roomsCollection, house.rooms)
  const roomsMove = pick === ALL
  const allGroups: RoomGroup[] = [
    ...house.rooms.map((r, i) => ({ id: r.id as string | null, label: roomLabel(r), name: r.name, icon: r.icon ?? null, color: r.color ?? SPARE_COLORS[i % SPARE_COLORS.length]!, all: house.tasks.filter((t) => t.roomId === r.id), items: house.tasks.filter((t) => t.roomId === r.id && visible(t)), wishes: wishes.filter((w) => w.roomId === r.id) })),
    ...(orphans.length ? [{ id: null, label: W.noRoom, name: W.noRoom, icon: null, color: null, all: orphans, items: orphans.filter(visible), wishes: [] as WishlistItem[] }] : []),
  ]
  const freqGroups: RoomGroup[] = COLUMNS.map((c) => ({ id: c.freq, freq: c.freq, label: c.label, name: c.label, icon: FREQ_ICON[c.freq], color: FREQ_COLOR[c.freq], all: inPick.filter((t) => t.frequency === c.freq), items: shown.filter((t) => t.frequency === c.freq), wishes: [] }))
  const byFreq = by === 'freq'
  const groups = byFreq ? freqGroups : allGroups.filter((g) => pick === ALL || (pick === NONE ? g.id === null : g.id === pick))
  const tabbed = view === 'areatabs' && !byFreq
  const tabGroup = byFreq ? (freqGroups.find((g) => g.freq === freqPick) ?? null) : (allGroups.find((g) => (g.id ?? NONE) === pick) ?? allGroups[0] ?? null)
  const newIn = (g: RoomGroup) => (g.freq ? setDraft({ roomId: draftRoom, frequency: g.freq }) : setDraft({ roomId: g.id }))
  const freqTabs = (
    <div className="area-tabs" role="tablist" aria-label="Frequências">
      {freqGroups.map((g) => (
        <button key={g.id} type="button" role="tab" aria-selected={g.freq === freqPick} className="area-tab" style={{ '--c': g.color ?? 'var(--v-muted)' } as React.CSSProperties} onClick={() => setFreqPick(g.freq!)}>
          <span aria-hidden>{g.icon}</span>
          {g.name} · {g.all.length}
        </button>
      ))}
    </div>
  )
  const emptyText = (g: RoomGroup) => (g.all.length === 0 ? `${house.g('Nenhuma', 'Nenhum')} ${W.task} ainda.` : 'Nada encontrado.')
  const body = (g: RoomGroup) =>
    g.items.length === 0 ? (
      <div className="room-block-body">
        <p className="m-0 text-sm text-muted">{emptyText(g)}</p>
      </div>
    ) : (
      <div className="cr-body">
        {(g.freq ? [{ freq: g.freq, label: null }] : COLUMNS).map((c) => {
          const list = g.items.filter((t) => t.frequency === c.freq)
          return list.length ? (
            <div key={c.freq} className="cr-group">
              {c.label && <h3>{c.label}</h3>}
              <TaskList space={house} tasks={list} className="cr-list" label={`${W.Task}s: ${g.label}${c.label ? `, ${c.label.toLowerCase()}` : ''}`}>
                {(t, handle) => <TaskRow task={t} house={house} status={statusOf(t)} showRoom={!!g.freq && pick === ALL} handle={handle} onOpen={() => openTask(t)} onEdit={() => setEditing(t)} />}
              </TaskList>
            </div>
          ) : null
        })}
      </div>
    )
  const areaTabs = (
    <div className="area-tabs" role="tablist" aria-label={`${W.Room}s`}>
      {allGroups.map((g) => (
        <button key={g.id ?? NONE} type="button" role="tab" aria-selected={tabGroup === g} className="area-tab" style={{ '--c': g.color ?? 'var(--v-muted)' } as React.CSSProperties} onClick={() => setRoomPick(g.id ?? NONE)}>
          {g.icon && <span aria-hidden>{g.icon}</span>}
          {g.name} · {g.all.length}
        </button>
      ))}
      <button type="button" className="chip chip-dashed" onClick={() => setCreatingRoom(true)}>
        + {W.Room}
      </button>
    </div>
  )
  const extras = (g: RoomGroup) => (
    <>
      {g.id && !g.freq && roomExtra?.(g.id, g.label)}
      {g.id && !g.freq && withWishes && <RoomWishes label={g.label} wishes={g.wishes} onOpen={(w) => openItem('desejo', w.id)} onNew={() => setWishRoom(g.id)} />}
    </>
  )

  return (
    <>
      <PageHeader page={page} />
      <div className="mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36">
        {house.isLoading ? (
          <p className="m-0 text-sm text-muted">Carregando…</p>
        ) : house.rooms.length === 0 && house.tasks.length === 0 ? (
          <FirstRooms space={house} onCustom={() => setCreatingRoom(true)} />
        ) : (
          <>
            <div className="page-toolbar">
              <Segmented
                label="Agrupar o catálogo"
                value={by}
                onChange={setBy}
                options={[
                  { value: 'area', label: `Por ${W.room}` },
                  { value: 'freq', label: 'Por frequência' },
                ]}
              />
              <ViewTabs label="Visualização do catálogo" options={OPTIONS} enabled={views.enabled} value={view} onChange={setPicked} />
              <div className="ml-auto flex flex-wrap items-center gap-2">
                <LateToggle count={house.tasks.filter(isLate).length} shown={showLate} onChange={setShowLate} word={house.g('atrasadas', 'atrasados')} />
                <ViewsMenu pageLabel={W.catalog} options={OPTIONS} enabled={views.enabled} onToggle={views.toggle} onMove={views.move} />
                {selectedRoom && (
                  <Button variant="secondary" size="sm" onClick={() => setEditingRoom(selectedRoom)}>
                    <Pencil /> Editar {selectedRoom.name}
                  </Button>
                )}
                <Button size="sm" onClick={() => setDraft({ roomId: draftRoom })}>
                  <Plus /> {W.newTask}
                </Button>
              </div>
            </div>
            <div className="filter-bar">
              {tabbed ? areaTabs : <PillGroup active={pick} className="flex flex-wrap items-center gap-1.5" role="group" aria-label={W.Room + "s"}>
                <button type="button" className="chip" aria-pressed={pick === ALL} onClick={() => setRoomPick(ALL)}>
                  {W.allRooms} · {house.tasks.length}
                </button>
                {house.rooms.map((r) => (
                  <button key={r.id} type="button" className="chip" aria-pressed={pick === r.id} onClick={() => setRoomPick(r.id)}>
                    {r.color && <i className="room-dot" style={{ background: r.color }} aria-hidden />}
                    {roomLabel(r)} · {house.tasks.filter((t) => t.roomId === r.id).length}
                  </button>
                ))}
                {orphans.length > 0 && (
                  <button type="button" className="chip" aria-pressed={pick === NONE} onClick={() => setRoomPick(NONE)}>
                    {W.noRoom} · {orphans.length}
                  </button>
                )}
                <button type="button" className="chip chip-dashed" onClick={() => setCreatingRoom(true)}>
                  + {W.Room}
                </button>
              </PillGroup>}
              <SearchBox label="Buscar no Catálogo" value={find} onChange={setFind} />
            </div>
            {view === 'rooms' && byFreq && (
              <div className="house-cols">
                {freqGroups.map((g) => (
                  <section key={g.id} className="card room-block is-freq" aria-label={g.label} style={{ '--c': g.color ?? 'var(--v-muted)' } as React.CSSProperties}>
                    <RoomHead space={house} g={g} statusOf={statusOf} onNew={() => newIn(g)} />
                    {body(g)}
                  </section>
                ))}
              </div>
            )}
            {view === 'rooms' && !byFreq && (
              <div className="house-cols" {...(roomsMove ? roomDrag.gridProps : {})}>
                {groups.map((g) => (
                  <section key={g.id ?? NONE} {...(roomsMove && g.id ? roomDrag.rowProps(g.id) : {})} className={cn('card room-block is-room', roomsMove && g.id && roomDrag.rowProps(g.id).className)} aria-label={g.label} style={{ '--c': g.color ?? 'var(--v-muted)' } as React.CSSProperties}>
                    <RoomHead space={house} g={g} statusOf={statusOf} handle={roomsMove && g.id ? <DragHandle {...roomDrag.handleProps(g.id, g.label)} className="room-grip" /> : null} onNew={() => setDraft({ roomId: g.id })} />
                    {body(g)}
                    {extras(g)}
                  </section>
                ))}
              </div>
            )}
            {view === 'areatabs' && (
              <>
                {byFreq && freqTabs}
                {tabGroup && (
                  <section className={cn('card room-block is-wide', byFreq ? 'is-freq' : 'is-room')} aria-label={tabGroup.label} style={{ '--c': tabGroup.color ?? 'var(--v-muted)' } as React.CSSProperties}>
                    <RoomHead space={house} g={tabGroup} statusOf={statusOf} onNew={() => newIn(tabGroup)} />
                    {body(tabGroup)}
                    {extras(tabGroup)}
                  </section>
                )}
              </>
            )}
            {view === 'sections' && (
              <div className="room-sections">
                {groups.map((g, i) => (
                  <RoomSection key={g.id ?? NONE} space={house} g={g} statusOf={statusOf} startOpen={i === 0 || (!byFreq && pick !== ALL)} onNew={() => newIn(g)}>
                    {body(g)}
                    {extras(g)}
                  </RoomSection>
                ))}
              </div>
            )}
            {view === 'table' && <CatalogTable tasks={shown} house={house} onOpen={openTask} />}
            {view === 'cards' &&
              (shown.length ? (
                <TaskList space={house} tasks={shown} className="inspo-cats bcard-grid" label={`${W.Task}s do catálogo`} grid>
                  {(t, handle) => <TaskCard task={t} house={house} status={statusOf(t)} showRoom card handle={handle} onOpen={() => openTask(t)} onEdit={() => setEditing(t)} />}
                </TaskList>
              ) : (
                <p className="m-0 text-sm text-muted">Nada aqui ainda.</p>
              ))}
            {!isOwn(view) && <ForeignView key={view} id={view} data={viewData} today={today} options={views.optionsOf(view)} setOptions={(p) => views.setOptions(view, p)} />}
            <p className="m-0 text-xs text-muted">O Catálogo é a lista de tudo o que existe para fazer. Só o que está “na rotina” entra na {W.routine} e no Calendário.</p>
          </>
        )}
      </div>
      {renderDialog({
        task: editing,
        draft,
        onOpenChange: (o) => {
          if (!o) {
            setEditing(null)
            setDraft(null)
          }
        },
      })}
      <WishDialog item={null} creating={wishRoom !== undefined} area="casa" roomId={wishRoom} onOpenChange={(o) => !o && setWishRoom(undefined)} />
      <RoomDialog
        space={house}
        room={editingRoom}
        creating={creatingRoom}
        taskCount={editingRoom ? house.tasks.filter((t) => t.roomId === editingRoom.id).length : 0}
        onCreated={(id) => setRoomPick(id)}
        onOpenChange={(o) => {
          if (!o) {
            setEditingRoom(null)
            setCreatingRoom(false)
          }
        }}
      />
    </>
  )
}

type RoomGroup = { freq?: RoutineFrequency; id: string | null; label: string; name: string; icon: string | null; color: string | null; all: SpaceTask[]; items: SpaceTask[]; wishes: WishlistItem[] }

/** Feitas e pedidas nesta semana (pelos checks da rotina), para a barrinha do bloco. */
function weekProgress(space: Space, tasks: SpaceTask[]) {
  const { from, to } = weekRange(todayISO())
  let total = 0
  let done = 0
  for (let d = from; d <= to; d = addDaysISO(d, 1))
    for (const it of houseItemsOn(tasks, space.blocks, space.logs, d, false, space.link)) {
      total++
      if (it.done) done++
    }
  return { total, done }
}

/** O topo do bloco (opção A): ícone redondo na cor clarinha, nome, "N cuidados · N para hoje", "+ cuidado" e a barrinha da semana. */
function RoomHead({ space, g, statusOf, handle, onNew }: { space: Space; g: RoomGroup; statusOf: (t: SpaceTask) => HouseTaskStatus; handle?: ReactNode; onNew: () => void }) {
  const W = space.w
  const today = g.all.filter((t) => statusOf(t).state === 'hoje').length
  const week = weekProgress(space, g.all)
  const pct = week.total ? Math.round((week.done / week.total) * 100) : 0
  return (
    <>
      <div className="room-block-head">
        {handle}
        <span className="room-ico" aria-hidden>
          {g.icon ?? g.name.slice(0, 1)}
        </span>
        <span className="room-block-title">
          <h2 className="m-0">{g.name}</h2>
          <small>
            {g.all.length} {g.all.length === 1 ? W.task : W.tasks}
            {today > 0 ? ` · ${today} para hoje` : ''}
          </small>
        </span>
        <button type="button" className="room-add ml-auto" aria-label={g.freq ? `${W.newTask} de ${g.label.toLowerCase()}` : `${W.newTask} em ${g.label}`} onClick={onNew}>
          <Plus className="h-3.5 w-3.5" aria-hidden /> {W.task}
        </button>
      </div>
      {week.total > 0 && (
        <span className="room-week" role="img" aria-label={`Nesta semana: ${week.done} de ${week.total}`} title={`Nesta semana: ${week.done} de ${week.total}`}>
          <i style={{ width: `${pct}%` }} />
        </span>
      )}
    </>
  )
}

/** Visão Seções (opção D): cada cômodo/área numa linha que abre e fecha. */
function RoomSection({ space, g, statusOf, startOpen, onNew, children }: { space: Space; g: RoomGroup; statusOf: (t: SpaceTask) => HouseTaskStatus; startOpen: boolean; onNew: () => void; children: ReactNode }) {
  const [open, setOpen] = useState(startOpen)
  const W = space.w
  const today = g.all.filter((t) => statusOf(t).state === 'hoje').length
  return (
    <section className={cn('card room-section', !g.freq && 'is-room', open && 'is-open')} aria-label={g.label} style={{ '--c': g.color ?? 'var(--v-muted)' } as React.CSSProperties}>
      <div className="room-section-head">
        <button type="button" className="room-section-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
          <i className="room-dot" aria-hidden />
          <b>{g.label}</b>
          <small>
            {g.all.length} {g.all.length === 1 ? W.task : W.tasks}
            {today > 0 ? ` · ${today} hoje` : ''}
          </small>
          <ChevronDown className="room-section-chev ml-auto h-4 w-4" aria-hidden />
        </button>
        <button type="button" className="icon-btn icon-btn-sm" aria-label={g.freq ? `${W.newTask} de ${g.label.toLowerCase()}` : `${W.newTask} em ${g.label}`} onClick={onNew}>
          <Plus className="h-4 w-4" />
        </button>
      </div>
      {open && children}
    </section>
  )
}

/** Para comprar ou repor no cômodo: os desejos da Casa ligados a ele (o mesmo registro da Wishlist). */
function RoomWishes({ label, wishes, onOpen, onNew }: { label: string; wishes: WishlistItem[]; onOpen: (w: WishlistItem) => void; onNew: () => void }) {
  return (
    <div className="room-wish" role="group" aria-label={`Para comprar ou repor: ${label}`}>
      <span className="room-wish-h">
        <ShoppingBag className="h-3.5 w-3.5" aria-hidden /> Comprar ou repor
      </span>
      {wishes.map((w) => (
        <button key={w.id} type="button" className="room-wish-it" onClick={() => onOpen(w)}>
          {w.title}
          {w.price != null && <small>{priceLabel(w.price)}</small>}
        </button>
      ))}
      <button type="button" className="room-wish-add" onClick={onNew} aria-label={`Comprar ou repor em ${label}`}>
        + item
      </button>
    </div>
  )
}

const minutesLabel = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, '0') : ''}` : `${m} min`)

/** Tarefas com o ⋮⋮: a ordem fica na própria tarefa (vale no catálogo todo). */
function TaskList({ space, tasks, className, label, grid, children }: { space: Space; tasks: SpaceTask[]; className: string; label: string; grid?: boolean; children: (t: SpaceTask, handle: ReactNode) => ReactNode }) {
  const d = useDragReorder(space.tasksCollection, tasks)
  return (
    <ul className={cn(className, 'm-0 list-none')} aria-label={label} {...(grid ? d.gridProps : d.listProps)}>
      {tasks.map((t) => (
        <li key={t.id} {...d.rowProps(t.id)}>
          {children(t, <DragHandle {...d.handleProps(t.id, t.title)} className="drag-handle-auto" />)}
        </li>
      ))}
    </ul>
  )
}

const DAY_LETTERS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']

/** A tarefa numa linha (22/12, opção C): nome, tempo e situação; à direita, os dias da semana em bolinhas. O resto fica na página da tarefa. */
function TaskRow({ task, house, status, showRoom, handle, onOpen, onEdit }: { task: SpaceTask; house: Space; status: HouseTaskStatus; showRoom: boolean; handle?: ReactNode; onOpen: () => void; onEdit: () => void }) {
  const on = house.inRoutine(task)
  const room = house.rooms.find((r) => r.id === task.roomId)
  const days = task.frequency === 'diario' ? [0, 1, 2, 3, 4, 5, 6] : task.frequency === 'semanal' ? task.weekdays : []
  const [when, ...rest] = describeWhen(task).split(' · ')
  const sub = [showRoom && room ? roomLabel(room) : null, ...rest, task.minutes ? minutesLabel(task.minutes) : null].filter(Boolean).join(' · ')
  const now = status.state === 'hoje' || status.state === 'atrasada' || status.state === 'feita' || status.state === 'falta'
  return (
    <article className={cn('cr', status.state === 'feita' && 'is-done')} style={{ '--p': room?.color ?? 'var(--v-no-pillar)' } as React.CSSProperties}>
      {handle}
      <span className="cr-emo" aria-hidden>
        {useTaskIcons()(task.id) ?? careEmoji(task.title, house.key)}
      </span>
      <span className="cr-main">
        <span className="cr-name">
          <button type="button" className="pend-title text-left" onClick={onOpen}>
            {task.title}
          </button>
          <EditPencil title={task.title} onClick={onEdit} />
        </span>
        <small>
          {sub}
          {now && (
            <>
              {sub && ' · '}
              <span className={cn('cr-state', `is-${status.state}`)}>{status.label}</span>
            </>
          )}
        </small>
      </span>
      {!on ? (
        <button type="button" role="switch" aria-checked={false} className="cr-tag is-out" aria-label={`Na rotina: ${task.title}`} title="Tocar põe na rotina" onClick={() => house.putOnRoutine(task)}>
          fora da rotina
        </button>
      ) : days.length > 0 ? (
        <span className="cr-days" role="img" aria-label={when}>
          {DAY_LETTERS.map((l, d) => (
            <i key={d} className={days.includes(d) ? 'is-on' : undefined}>
              {l}
            </i>
          ))}
        </span>
      ) : (
        <span className="cr-tag">{when}</span>
      )}
    </article>
  )
}

/** O bloco de uma tarefa: na cor do cômodo, o "quando" numa etiqueta cheia, o tempo, os produtos e o botão "na rotina". Tocar abre a paginazinha; o lápis edita. */
function TaskCard({ task, house, status, showRoom, card, handle, onOpen, onEdit }: { task: SpaceTask; house: Space; status: HouseTaskStatus; showRoom: boolean; card?: boolean; handle?: ReactNode; onOpen: () => void; onEdit: () => void }) {
  const badge = status.state !== 'fora' && <span className={cn('ct-state', `is-${status.state}`)}>{status.label}</span>
  const on = house.inRoutine(task)
  const products = house.productsOf(task)
  const room = house.rooms.find((r) => r.id === task.roomId)
  const [when, ...rest] = describeWhen(task).split(' · ')
  const detail = [...rest, task.minutes ? minutesLabel(task.minutes) : null].filter(Boolean).join(' · ')
  const routineSwitch = (
    <button type="button" role="switch" aria-checked={on} className={cn('ct-switch', !on && 'is-off')} aria-label={`Na rotina: ${task.title}`} onClick={() => (on ? house.takeOffRoutine(task) : house.putOnRoutine(task))}>
      <i aria-hidden />
      {on ? 'na rotina' : 'fora da rotina'}
    </button>
  )
  if (card)
    return (
      <BlockCard
        as="article"
        className="h-full"
        label={task.title}
        color={room?.color ?? 'var(--v-no-pillar, var(--v-brand))'}
        kicker={[showRoom && room ? roomLabel(room) : null, when].filter(Boolean).join(' · ')}
        title={`${careEmoji(task.title, house.key)} ${task.title}`}
        onOpen={onOpen}
        lead={handle}
        actions={<EditPencil title={task.title} onClick={onEdit} />}
        capsules={products.map((pr) => ({ text: pr }))}
        meta={detail || null}
      >
        <span className="flex flex-wrap items-center gap-2 self-start">
          {badge}
          {routineSwitch}
        </span>
      </BlockCard>
    )
  return (
    <article className={cn('ct', card && 'is-card', status.state === 'feita' && 'is-done')} style={{ '--p': room?.color ?? 'var(--v-no-pillar)' } as React.CSSProperties}>
      <div className="ct-l1">
        {handle}
        <button type="button" className="pend-title flex-1 text-left" onClick={onOpen}>
          {task.title}
        </button>
        <EditPencil title={task.title} onClick={onEdit} />
      </div>
      <div className="ct-l2">
        {badge}
        <span className="ct-when">{when}</span>
        {detail && <span className="text-xs text-muted">{detail}</span>}
        {showRoom && room && <span className="text-xs text-muted">· {roomLabel(room)}</span>}
      </div>
      <div className="ct-l2">
        {products.length > 0 && (
          <ul className="m-0 flex list-none flex-wrap gap-1 p-0" aria-label="Produtos">
            {products.map((pr) => (
              <li key={pr} className="ct-prod">
                {pr}
              </li>
            ))}
          </ul>
        )}
        <button type="button" role="switch" aria-checked={on} className={cn('ct-switch', !on && 'is-off')} aria-label={`Na rotina: ${task.title}`} onClick={() => (on ? house.takeOffRoutine(task) : house.putOnRoutine(task))}>
          <i aria-hidden />
          {on ? 'na rotina' : 'fora da rotina'}
        </button>
      </div>
    </article>
  )
}

function CatalogTable({ tasks, house, onOpen }: { tasks: SpaceTask[]; house: Space; onOpen: (t: SpaceTask) => void }) {
  const updateTask = useUpdate(house.tasksCollection)
  if (!tasks.length) return <p className="m-0 text-sm text-muted">Nada aqui ainda.</p>
  const room = (t: SpaceTask) => house.rooms.find((r) => r.id === t.roomId)
  const W = house.w
  const columns: NCol<SpaceTask>[] = [
    textCol('title', W.Task, (t) => t.title, {
      fixed: true,
      group: undefined,
      filter: undefined,
      cell: (t) => (
        <span className="flex items-center gap-1.5">
          <button type="button" className="pend-title text-left" onClick={() => onOpen(t)}>
            {t.title}
          </button>
          <PeekPencil tipo={house.itemKind} id={t.id} title={t.title} />
        </span>
      ),
    }),
    textCol('room', W.Room, (t) => roomLabel(room(t), W.noRoom), {
      chipColor: (t) => room(t)?.color,
      pick: { options: () => [...house.rooms.map((r) => ({ value: r.id as string | null, label: roomLabel(r) })), { value: null, label: W.noRoom }], value: (t) => t.roomId ?? null, onPick: (t, v) => updateTask.mutate({ id: t.id, patch: { roomId: v } }) },
    }),
    textCol('when', 'Quando', (t) => describeWhen(t), { cell: (t) => <span className="whitespace-nowrap">{describeWhen(t)}</span> }),
    textCol('minutes', 'Tempo', (t) => t.minutes ?? 0, { group: undefined, filter: undefined, cell: (t) => (t.minutes ? minutesLabel(t.minutes) : <span className="text-muted">—</span>) }),
    textCol('products', 'Produtos', (t) => house.productsOf(t).join(', '), { group: undefined, filter: undefined }),
    textCol('routine', 'Rotina', (t) => (house.inRoutine(t) ? 'Na rotina' : 'Fora da rotina'), {
      cell: (t) =>
        house.inRoutine(t) ? (
          <span className="house-task-when whitespace-nowrap">✓ na rotina</span>
        ) : (
          <button type="button" className="house-task-add whitespace-nowrap" onClick={() => house.putOnRoutine(t)} aria-label={`Pôr ${t.title} na rotina`}>
            + pôr na rotina
          </button>
        ),
    }),
  ]
  return (
    <NotionTable
      props={house.key}
      label={`${W.Task}s do catálogo`}
      rows={tasks}
      columns={columns}
      rowKey={(t) => t.id}
      rowStyle={(t) => ({ '--p': room(t)?.color ?? 'var(--v-no-pillar)' }) as React.CSSProperties}
      searchText={(t) => `${t.title} ${roomLabel(room(t), W.noRoom)} ${house.productsOf(t).join(' ')}`}
      countLabel={(n) => (n === 1 ? `1 ${W.task}` : `${n} ${W.tasks}`)}
    />
  )
}

/** Primeiro uso: escolher os cômodos da casa ou as áreas da beleza (nenhum é criado sem ela tocar). */
function FirstRooms({ space, onCustom }: { space: Space; onCustom: () => void }) {
  const insert = useInsert(space.roomsCollection)
  const [picked, setPicked] = useState<string[]>([])
  const toggle = (n: string) => setPicked((p) => (p.includes(n) ? p.filter((x) => x !== n) : [...p, n]))
  const W = space.w
  return (
    <div className="card">
      <EmptyState title={W.firstTitle}>
        <p className="m-0">{W.firstHint}</p>
      </EmptyState>
      <div className="flex flex-wrap justify-center gap-1.5" role="group" aria-label={`${W.Room}s sugerid${space.key === 'casa' ? 'o' : 'a'}s`}>
        {space.suggested.map((r) => (
          <button key={r.name} type="button" className="chip" aria-pressed={picked.includes(r.name)} onClick={() => toggle(r.name)}>
            {r.icon} {r.name}
          </button>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        <Button variant="secondary" onClick={onCustom}>
          Criar outr{space.key === 'casa' ? 'o' : 'a'} {W.room}
        </Button>
        <Button
          disabled={!picked.length}
          onClick={() =>
            space.suggested.forEach((r, i) => {
              if (picked.includes(r.name)) insert.mutate({ name: r.name, icon: r.icon, position: i })
            })
          }
        >
          Criar {picked.length || ''} {picked.length === 1 ? W.room : W.rooms}
        </Button>
      </div>
    </div>
  )
}
