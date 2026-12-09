import { useUpdate } from '@/data/hooks'
import { BlockCard } from '../common/BlockCard'
import { useState, type ReactNode } from 'react'
import { Pencil, Plus } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { useInsert } from '@/data/hooks'
import { Button, EmptyState, PillGroup } from '@/design-system/components'
import type { HouseRoom, HouseTask, RoutineFrequency } from '@/domain/entities'
import { describeWhen, roomLabel, SUGGESTED_ROOMS } from '@/domain/house'
import { todayISO } from '@/lib/format'
import { cn } from '@/lib/cn'
import { PageHeader } from '../common/PageHeader'
import { ForeignView } from '../catalog/ForeignView'
import { allViewOptions, type AnyView } from '../catalog/options'
import { usePageViews, ViewsMenu, ViewTabs } from '../common/PageViews'
import { useHouseViewData } from './houseViewData'
import { HouseTaskDialog, type HouseTaskDraft } from './HouseTaskDialog'
import { RoomDialog } from './RoomDialog'
import { useOpenItem } from '../item/useOpenItem'
import { useHouse, type House } from './useHouse'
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
const IDS = ['rooms', 'frequency', 'table', 'cards'] as const
type CView = (typeof IDS)[number] | AnyView
const OPTIONS = allViewOptions(IDS)
const isOwn = (v: CView) => (IDS as readonly string[]).includes(v)
/** Abrem só Por cômodo e Por frequência; as outras ela liga em “Visualizações” se quiser. */
const DEFAULTS: CView[] = ['rooms', 'frequency']
const FREQ_COLOR: Record<RoutineFrequency, string> = { diario: 'var(--v-brand)', semanal: 'var(--v-strong)', mensal: 'var(--v-muted)' }
const ALL = '__todos'
const NONE = '__sem'

/** Catálogo de cômodos: tudo o que a casa pede, cômodo por cômodo, todo dia, toda semana e todo mês. */
export function CatalogPage() {
  const page = pageByKey('casa-catalogo')!
  const house = useHouse()
  const [roomPick, setRoomPick] = useState<string>(ALL)
  const [find, setFind] = useState('')
  const [editingRoom, setEditingRoom] = useState<HouseRoom | null>(null)
  const [creatingRoom, setCreatingRoom] = useState(false)
  const [editing, setEditing] = useState<HouseTask | null>(null)
  const openItem = useOpenItem()
  const openTask = (t: HouseTask) => openItem('casa', t.id)
  const [draft, setDraft] = useState<HouseTaskDraft | null>(null)
  const views = usePageViews('casa-catalogo', 'house', OPTIONS, DEFAULTS)
  const [picked, setPicked] = useState<CView | null>(null)
  const view: CView = picked && views.enabled.includes(picked) ? picked : (views.enabled[0] ?? 'rooms')
  const viewData = useHouseViewData()
  const today = todayISO()

  const roomExists = (id: string | null | undefined) => !!id && house.rooms.some((r) => r.id === id)
  const orphans = house.tasks.filter((t) => !roomExists(t.roomId))
  // o cômodo escolhido pode ter sido excluído
  const pick = roomPick === ALL || roomPick === NONE || roomExists(roomPick) ? roomPick : ALL
  const shown = (pick === ALL ? house.tasks : pick === NONE ? orphans : house.tasks.filter((t) => t.roomId === pick)).filter((t) => matchesItem(t, find))
  const selectedRoom = house.rooms.find((r) => r.id === pick) ?? null
  const draftRoom = selectedRoom?.id ?? null
  // ⋮⋮ dos cômodos: a ordem fica no próprio cômodo e vale no app todo (Casa, Rotina da casa, Wishlist)
  const roomDrag = useDragReorder('house_rooms', house.rooms)
  const roomsMove = pick === ALL

  return (
    <>
      <PageHeader page={page} />
      <div className="mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36">
        {house.isLoading ? (
          <p className="m-0 text-sm text-muted">Carregando…</p>
        ) : house.rooms.length === 0 && house.tasks.length === 0 ? (
          <FirstRooms onCustom={() => setCreatingRoom(true)} />
        ) : (
          <>
            <div className="page-toolbar">
              <ViewTabs label="Visualização do catálogo" options={OPTIONS} enabled={views.enabled} value={view} onChange={setPicked} />
              <div className="ml-auto flex flex-wrap items-center gap-2">
                <ViewsMenu pageLabel="Catálogo de cômodos" options={OPTIONS} enabled={views.enabled} onToggle={views.toggle} />
                {selectedRoom && (
                  <Button variant="secondary" size="sm" onClick={() => setEditingRoom(selectedRoom)}>
                    <Pencil /> Editar {selectedRoom.name}
                  </Button>
                )}
                <Button size="sm" onClick={() => setDraft({ roomId: draftRoom })}>
                  <Plus /> Nova tarefa
                </Button>
              </div>
            </div>
            <div className="filter-bar">
              <PillGroup active={pick} className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Cômodos">
                <button type="button" className="chip" aria-pressed={pick === ALL} onClick={() => setRoomPick(ALL)}>
                  Todos · {house.tasks.length}
                </button>
                {house.rooms.map((r) => (
                  <button key={r.id} type="button" className="chip" aria-pressed={pick === r.id} onClick={() => setRoomPick(r.id)}>
                    {r.color && <i className="room-dot" style={{ background: r.color }} aria-hidden />}
                    {roomLabel(r)} · {house.tasks.filter((t) => t.roomId === r.id).length}
                  </button>
                ))}
                {orphans.length > 0 && (
                  <button type="button" className="chip" aria-pressed={pick === NONE} onClick={() => setRoomPick(NONE)}>
                    Sem cômodo · {orphans.length}
                  </button>
                )}
                <button type="button" className="chip chip-dashed" onClick={() => setCreatingRoom(true)}>
                  + Cômodo
                </button>
              </PillGroup>
              <SearchBox label="Buscar no Catálogo" value={find} onChange={setFind} />
            </div>

            {view === 'frequency' && (
            <div className="house-cols">
              {COLUMNS.map((c) => {
                const items = shown.filter((t) => t.frequency === c.freq)
                return (
                  <section key={c.freq} className="card room-block" aria-label={c.label} style={{ '--c': FREQ_COLOR[c.freq] } as React.CSSProperties}>
                    <div className="room-block-head">
                      <h2 className="m-0">{c.label}</h2>
                      <span className="room-block-n">{items.length}</span>
                      <button type="button" className="icon-btn icon-btn-sm ml-auto" aria-label={`Nova tarefa de ${c.label.toLowerCase()}`} onClick={() => setDraft({ roomId: draftRoom, frequency: c.freq })}>
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                    {items.length === 0 ? (
                      <div className="room-block-body">
                        <p className="m-0 text-sm text-muted">Nada aqui ainda.</p>
                      </div>
                    ) : (
                      <TaskList tasks={items} className="room-block-body" label={`Tarefas: ${c.label}`}>
                        {(t, handle) => <TaskCard task={t} house={house} showRoom={pick === ALL} handle={handle} onOpen={() => openTask(t)} onEdit={() => setEditing(t)} />}
                      </TaskList>
                    )}
                  </section>
                )
              })}
            </div>
            )}
            {view === 'rooms' && (
              <div className="house-cols" {...(roomsMove ? roomDrag.gridProps : {})}>
                {[...house.rooms.filter((r) => pick === ALL || pick === r.id).map((r) => ({ id: r.id as string | null, label: roomLabel(r), color: r.color, items: shown.filter((t) => t.roomId === r.id) })), ...((pick === ALL || pick === NONE) && orphans.length ? [{ id: null, label: 'Sem cômodo', color: null, items: orphans }] : [])].map((g) => (
                  <section key={g.id ?? NONE} {...(roomsMove && g.id ? roomDrag.rowProps(g.id) : {})} className={cn('card room-block', roomsMove && g.id && roomDrag.rowProps(g.id).className)} aria-label={g.label} style={{ '--c': g.color ?? 'var(--v-muted)' } as React.CSSProperties}>
                    <div className="room-block-head">
                      {roomsMove && g.id && <DragHandle {...roomDrag.handleProps(g.id, g.label)} className="room-grip" />}
                      <h2 className="m-0">{g.label}</h2>
                      <span className="room-block-n">{g.items.length}</span>
                      <button type="button" className="icon-btn icon-btn-sm ml-auto" aria-label={`Nova tarefa em ${g.label}`} onClick={() => setDraft({ roomId: g.id })}>
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                    {g.items.length === 0 ? (
                      <div className="room-block-body">
                        <p className="m-0 text-sm text-muted">Nada aqui ainda.</p>
                      </div>
                    ) : (
                      <TaskList tasks={g.items} className="room-block-body" label={`Tarefas: ${g.label}`}>
                        {(t, handle) => <TaskCard task={t} house={house} showRoom={false} handle={handle} onOpen={() => openTask(t)} onEdit={() => setEditing(t)} />}
                      </TaskList>
                    )}
                  </section>
                ))}
              </div>
            )}
            {view === 'table' && <CatalogTable tasks={shown} house={house} onOpen={openTask} />}
            {view === 'cards' &&
              (shown.length ? (
                <TaskList tasks={shown} className="inspo-cats bcard-grid" label="Tarefas do catálogo" grid>
                  {(t, handle) => <TaskCard task={t} house={house} showRoom card handle={handle} onOpen={() => openTask(t)} onEdit={() => setEditing(t)} />}
                </TaskList>
              ) : (
                <p className="m-0 text-sm text-muted">Nada aqui ainda.</p>
              ))}
            {!isOwn(view) && <ForeignView key={view} id={view} data={viewData} today={today} options={views.optionsOf(view)} setOptions={(p) => views.setOptions(view, p)} />}
            <p className="m-0 text-xs text-muted">O Catálogo é a lista de tudo o que existe para fazer. Só o que está “na rotina” entra na Rotina da casa e no Calendário.</p>
          </>
        )}
      </div>
      <HouseTaskDialog
        house={house}
        task={editing}
        draft={draft}
        onOpenChange={(o) => {
          if (!o) {
            setEditing(null)
            setDraft(null)
          }
        }}
      />
      <RoomDialog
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

const minutesLabel = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, '0') : ''}` : `${m} min`)

/** Tarefas com o ⋮⋮: a ordem fica na própria tarefa (vale no catálogo todo). */
function TaskList({ tasks, className, label, grid, children }: { tasks: HouseTask[]; className: string; label: string; grid?: boolean; children: (t: HouseTask, handle: ReactNode) => ReactNode }) {
  const d = useDragReorder('house_tasks', tasks)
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

/** O bloco de uma tarefa: na cor do cômodo, o "quando" numa etiqueta cheia, o tempo, os produtos e o botão "na rotina". Tocar abre a paginazinha; o lápis edita. */
function TaskCard({ task, house, showRoom, card, handle, onOpen, onEdit }: { task: HouseTask; house: House; showRoom: boolean; card?: boolean; handle?: ReactNode; onOpen: () => void; onEdit: () => void }) {
  const on = house.inRoutine(task)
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
        title={task.title}
        onOpen={onOpen}
        lead={handle}
        actions={<EditPencil title={task.title} onClick={onEdit} />}
        capsules={task.products.map((pr) => ({ text: pr }))}
        meta={detail || null}
      >
        <span className="self-start">{routineSwitch}</span>
      </BlockCard>
    )
  return (
    <article className={cn('ct', card && 'is-card')} style={{ '--p': room?.color ?? 'var(--v-no-pillar)' } as React.CSSProperties}>
      <div className="ct-l1">
        {handle}
        <button type="button" className="pend-title flex-1 text-left" onClick={onOpen}>
          {task.title}
        </button>
        <EditPencil title={task.title} onClick={onEdit} />
      </div>
      <div className="ct-l2">
        <span className="ct-when">{when}</span>
        {detail && <span className="text-xs text-muted">{detail}</span>}
        {showRoom && room && <span className="text-xs text-muted">· {roomLabel(room)}</span>}
      </div>
      <div className="ct-l2">
        {task.products.length > 0 && (
          <ul className="m-0 flex list-none flex-wrap gap-1 p-0" aria-label="Produtos">
            {task.products.map((pr) => (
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

function CatalogTable({ tasks, house, onOpen }: { tasks: HouseTask[]; house: House; onOpen: (t: HouseTask) => void }) {
  const updateTask = useUpdate('house_tasks')
  if (!tasks.length) return <p className="m-0 text-sm text-muted">Nada aqui ainda.</p>
  const room = (t: HouseTask) => house.rooms.find((r) => r.id === t.roomId)
  const columns: NCol<HouseTask>[] = [
    textCol('title', 'Tarefa', (t) => t.title, {
      fixed: true,
      group: undefined,
      filter: undefined,
      cell: (t) => (
        <span className="flex items-center gap-1.5">
          <button type="button" className="pend-title text-left" onClick={() => onOpen(t)}>
            {t.title}
          </button>
          <PeekPencil tipo="casa" id={t.id} title={t.title} />
        </span>
      ),
    }),
    textCol('room', 'Cômodo', (t) => roomLabel(room(t)), {
      chipColor: (t) => room(t)?.color,
      pick: { options: () => [...house.rooms.map((r) => ({ value: r.id as string | null, label: roomLabel(r) })), { value: null, label: 'Sem cômodo' }], value: (t) => t.roomId ?? null, onPick: (t, v) => updateTask.mutate({ id: t.id, patch: { roomId: v } }) },
    }),
    textCol('when', 'Quando', (t) => describeWhen(t), { cell: (t) => <span className="whitespace-nowrap">{describeWhen(t)}</span> }),
    textCol('minutes', 'Tempo', (t) => t.minutes ?? 0, { group: undefined, filter: undefined, cell: (t) => (t.minutes ? minutesLabel(t.minutes) : <span className="text-muted">—</span>) }),
    textCol('products', 'Produtos', (t) => t.products.join(', '), { group: undefined, filter: undefined }),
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
      props="casa"
      label="Tarefas do catálogo"
      rows={tasks}
      columns={columns}
      rowKey={(t) => t.id}
      rowStyle={(t) => ({ '--p': room(t)?.color ?? 'var(--v-no-pillar)' }) as React.CSSProperties}
      searchText={(t) => `${t.title} ${roomLabel(room(t))} ${t.products.join(' ')}`}
      countLabel={(n) => (n === 1 ? '1 tarefa' : `${n} tarefas`)}
    />
  )
}

/** Primeiro uso: escolher os cômodos da casa (nenhum é criado sem ela tocar). */
function FirstRooms({ onCustom }: { onCustom: () => void }) {
  const insert = useInsert('house_rooms')
  const [picked, setPicked] = useState<string[]>([])
  const toggle = (n: string) => setPicked((p) => (p.includes(n) ? p.filter((x) => x !== n) : [...p, n]))
  return (
    <div className="card">
      <EmptyState title="Quais cômodos tem a sua casa?">
        <p className="m-0">Toque nos que quer criar. Depois dá para mudar o nome, o ícone e criar outros.</p>
      </EmptyState>
      <div className="flex flex-wrap justify-center gap-1.5" role="group" aria-label="Cômodos sugeridos">
        {SUGGESTED_ROOMS.map((r) => (
          <button key={r.name} type="button" className="chip" aria-pressed={picked.includes(r.name)} onClick={() => toggle(r.name)}>
            {r.icon} {r.name}
          </button>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        <Button variant="secondary" onClick={onCustom}>
          Criar outro cômodo
        </Button>
        <Button
          disabled={!picked.length}
          onClick={() =>
            SUGGESTED_ROOMS.forEach((r, i) => {
              if (picked.includes(r.name)) insert.mutate({ name: r.name, icon: r.icon, position: i })
            })
          }
        >
          Criar {picked.length || ''} {picked.length === 1 ? 'cômodo' : 'cômodos'}
        </Button>
      </div>
    </div>
  )
}
