import { FlowAnother, useCreateFlow } from '../common/createFlow'
import { useState } from 'react'
import { Button, ColorField, Dialog, TextField, PillGroup } from '@/design-system/components'
import { useInsert, useRemove, useUpdate } from '@/data/hooks'
import type { HouseRoom } from '@/domain/entities'
import { ROOM_COLORS } from '@/domain/house'
import type { Space } from './space'

/** Criar ou editar um cômodo: nome, ícone, cor e excluir. */
export function RoomDialog({ space, room, creating, taskCount, onOpenChange, onCreated }: { space: Space; room: HouseRoom | null; creating: boolean; taskCount: number; onOpenChange: (o: boolean) => void; onCreated?: (id: string) => void }) {
  const open = !!room || creating
  const W = space.w
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={room ? `Editar ${W.room}` : `${space.key === 'casa' ? 'Novo' : 'Nova'} ${W.room}`}>
      {open && <Form key={room?.id ?? 'novo'} space={space} room={room} taskCount={taskCount} onDone={() => onOpenChange(false)} onCreated={onCreated} />}
    </Dialog>
  )
}

function Form({ space, room, taskCount, onDone, onCreated }: { space: Space; room: HouseRoom | null; taskCount: number; onDone: () => void; onCreated?: (id: string) => void }) {
  const flow = useCreateFlow()
  const W = space.w
  const insert = useInsert(space.roomsCollection)
  const update = useUpdate(space.roomsCollection)
  const remove = useRemove(space.roomsCollection)
  const [name, setName] = useState(room?.name ?? '')
  const [icon, setIcon] = useState(room?.icon ?? space.icons[0] ?? '🏠')
  const [color, setColor] = useState<string | null>(room?.color ?? null)
  const [error, setError] = useState<string | null>(null)

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const n = name.trim()
    if (!n) return setError(`Dê um nome ${space.key === 'casa' ? 'ao' : 'à'} ${W.room}.`)
    if (room) update.mutate({ id: room.id, patch: { name: n, icon, color } })
    else {
      const id = insert.mutate({ name: n, icon, color, position: Date.now() })
      onCreated?.(id)
      return flow.after(id, onDone)
    }
    onDone()
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <TextField label={`Nome d${space.key === 'casa' ? 'o' : 'a'} ${W.room}`} value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoFocus required />
      <fieldset className="m-0 border-0 p-0">
        <legend className="field-label mb-1.5">Ícone</legend>
        <PillGroup active={icon} className="flex flex-wrap gap-1.5">
          {space.icons.map((i) => (
            <button key={i} type="button" className="chip room-icon-chip" aria-pressed={icon === i} aria-label={`Ícone ${i}`} onClick={() => setIcon(i)}>
              {i}
            </button>
          ))}
        </PillGroup>
      </fieldset>
      <fieldset className="m-0 border-0 p-0">
        <legend className="field-label mb-1.5">Cor</legend>
        <p className="mb-2 mt-0 text-xs text-muted">{space.g('As', 'Os')} {W.tasks} dest{space.key === 'casa' ? 'e' : 'a'} {W.room} aparecem nessa cor no Calendário, na {W.routine} e na página principal.</p>
        <ColorField label={`Cor d${space.key === 'casa' ? 'o' : 'a'} ${W.room}`} value={color} onChange={setColor} colors={ROOM_COLORS} allowNone />
      </fieldset>
      {error && (
        <p role="alert" className="m-0 text-sm text-[color:var(--v-status-atrasado)]">
          {error}
        </p>
      )}
      {room && taskCount > 0 && <p className="m-0 text-xs text-muted">Ao excluir, {space.g('as', 'os')} {taskCount} {W.tasks} dest{space.key === 'casa' ? 'e' : 'a'} {W.room} continuam no Catálogo, em “{W.noRoom}”.</p>}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {room && (
          <Button
            variant="ghost"
            className="mr-auto"
            onClick={() => {
              remove.mutate(room, space.key === 'casa' ? 'Cômodo excluído' : 'Área excluída')
              onDone()
            }}
          >
            Excluir {W.room}
          </Button>
        )}
        {!room && <FlowAnother flow={flow} />}
        <Button variant="secondary" onClick={onDone}>
          Cancelar
        </Button>
        <Button type="submit">{room ? 'Salvar' : `Criar ${W.room}`}</Button>
      </div>
    </form>
  )
}
