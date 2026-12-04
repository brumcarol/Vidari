import { useState } from 'react'
import { Pencil, Plus } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { useInsert } from '@/data/hooks'
import { Button, EmptyState } from '@/design-system/components'
import type { HouseRoom, HouseTask, RoutineFrequency } from '@/domain/entities'
import { describeWhen, roomLabel, SUGGESTED_ROOMS } from '@/domain/house'
import { PageHeader } from '../common/PageHeader'
import { HouseTaskDialog, type HouseTaskDraft } from './HouseTaskDialog'
import { RoomDialog } from './RoomDialog'
import { useHouse, type House } from './useHouse'

const COLUMNS: { freq: RoutineFrequency; label: string }[] = [
  { freq: 'diario', label: 'Todo dia' },
  { freq: 'semanal', label: 'Toda semana' },
  { freq: 'mensal', label: 'Todo mês' },
]
const ALL = '__todos'
const NONE = '__sem'

/** Catálogo de cômodos: tudo o que a casa pede, cômodo por cômodo, todo dia, toda semana e todo mês. */
export function CatalogPage() {
  const page = pageByKey('casa-catalogo')!
  const house = useHouse()
  const [roomPick, setRoomPick] = useState<string>(ALL)
  const [editingRoom, setEditingRoom] = useState<HouseRoom | null>(null)
  const [creatingRoom, setCreatingRoom] = useState(false)
  const [editing, setEditing] = useState<HouseTask | null>(null)
  const [draft, setDraft] = useState<HouseTaskDraft | null>(null)

  const roomExists = (id: string | null | undefined) => !!id && house.rooms.some((r) => r.id === id)
  const orphans = house.tasks.filter((t) => !roomExists(t.roomId))
  // o cômodo escolhido pode ter sido excluído
  const pick = roomPick === ALL || roomPick === NONE || roomExists(roomPick) ? roomPick : ALL
  const shown = pick === ALL ? house.tasks : pick === NONE ? orphans : house.tasks.filter((t) => t.roomId === pick)
  const selectedRoom = house.rooms.find((r) => r.id === pick) ?? null
  const draftRoom = selectedRoom?.id ?? null

  return (
    <>
      <PageHeader page={page} />
      <div className="mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-32 pt-6 tablet:px-8 tablet:pb-24">
        {house.isLoading ? (
          <p className="m-0 text-sm text-muted">Carregando…</p>
        ) : house.rooms.length === 0 && house.tasks.length === 0 ? (
          <FirstRooms onCustom={() => setCreatingRoom(true)} />
        ) : (
          <>
            <div className="page-toolbar">
              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Cômodos">
                <button type="button" className="chip" aria-pressed={pick === ALL} onClick={() => setRoomPick(ALL)}>
                  Todos · {house.tasks.length}
                </button>
                {house.rooms.map((r) => (
                  <button key={r.id} type="button" className="chip" aria-pressed={pick === r.id} onClick={() => setRoomPick(r.id)}>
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
              </div>
              <div className="ml-auto flex flex-wrap items-center gap-2">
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

            <div className="house-cols">
              {COLUMNS.map((c) => {
                const items = shown.filter((t) => t.frequency === c.freq)
                return (
                  <section key={c.freq} className="card flex min-w-0 flex-col gap-2" aria-label={c.label}>
                    <div className="flex items-center gap-2">
                      <h2 className="group-label m-0">{c.label}</h2>
                      <span className="text-xs text-muted">{items.length}</span>
                      <button type="button" className="icon-btn icon-btn-sm ml-auto" aria-label={`Nova tarefa de ${c.label.toLowerCase()}`} onClick={() => setDraft({ roomId: draftRoom, frequency: c.freq })}>
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                    {items.length === 0 ? (
                      <p className="m-0 text-sm text-muted">Nada aqui ainda.</p>
                    ) : (
                      items.map((t) => <TaskCard key={t.id} task={t} house={house} showRoom={pick === ALL} onOpen={() => setEditing(t)} />)
                    )}
                  </section>
                )
              })}
            </div>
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

function TaskCard({ task, house, showRoom, onOpen }: { task: HouseTask; house: House; showRoom: boolean; onOpen: () => void }) {
  const on = house.inRoutine(task)
  const room = house.rooms.find((r) => r.id === task.roomId)
  return (
    <article className="house-task">
      <div className="flex items-start gap-2">
        <button type="button" className="pend-title flex-1" onClick={onOpen}>
          {task.title}
        </button>
        {task.minutes ? <span className="tag">{task.minutes >= 60 ? `${Math.floor(task.minutes / 60)}h${task.minutes % 60 ? String(task.minutes % 60).padStart(2, '0') : ''}` : `${task.minutes} min`}</span> : null}
      </div>
      {showRoom && room && <span className="text-xs text-muted">{roomLabel(room)}</span>}
      {task.products.length > 0 && (
        <ul className="m-0 flex list-none flex-wrap gap-1 p-0" aria-label="Produtos">
          {task.products.map((p) => (
            <li key={p} className="tag">
              {p}
            </li>
          ))}
        </ul>
      )}
      {on ? (
        <span className="house-task-when">✓ na rotina · {describeWhen(task)}</span>
      ) : (
        <button type="button" className="house-task-add" onClick={() => house.putOnRoutine(task)}>
          + pôr na rotina <span className="text-muted">· {describeWhen(task)}</span>
        </button>
      )}
    </article>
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
