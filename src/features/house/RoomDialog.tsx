import { useState } from 'react'
import { Button, Dialog, TextField } from '@/design-system/components'
import { useInsert, useRemove, useUpdate } from '@/data/hooks'
import type { HouseRoom } from '@/domain/entities'
import { ROOM_COLORS, ROOM_ICONS } from '@/domain/house'

/** Criar ou editar um cômodo: nome, ícone, cor e excluir. */
export function RoomDialog({ room, creating, taskCount, onOpenChange, onCreated }: { room: HouseRoom | null; creating: boolean; taskCount: number; onOpenChange: (o: boolean) => void; onCreated?: (id: string) => void }) {
  const open = !!room || creating
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={room ? 'Editar cômodo' : 'Novo cômodo'}>
      {open && <Form key={room?.id ?? 'novo'} room={room} taskCount={taskCount} onDone={() => onOpenChange(false)} onCreated={onCreated} />}
    </Dialog>
  )
}

function Form({ room, taskCount, onDone, onCreated }: { room: HouseRoom | null; taskCount: number; onDone: () => void; onCreated?: (id: string) => void }) {
  const insert = useInsert('house_rooms')
  const update = useUpdate('house_rooms')
  const remove = useRemove('house_rooms')
  const [name, setName] = useState(room?.name ?? '')
  const [icon, setIcon] = useState(room?.icon ?? '🏠')
  const [color, setColor] = useState<string | null>(room?.color ?? null)
  const [error, setError] = useState<string | null>(null)

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const n = name.trim()
    if (!n) return setError('Dê um nome ao cômodo.')
    if (room) update.mutate({ id: room.id, patch: { name: n, icon, color } })
    else onCreated?.(insert.mutate({ name: n, icon, color, position: Date.now() }))
    onDone()
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <TextField label="Nome do cômodo" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoFocus required />
      <fieldset className="m-0 border-0 p-0">
        <legend className="field-label mb-1.5">Ícone</legend>
        <div className="flex flex-wrap gap-1.5">
          {ROOM_ICONS.map((i) => (
            <button key={i} type="button" className="chip room-icon-chip" aria-pressed={icon === i} aria-label={`Ícone ${i}`} onClick={() => setIcon(i)}>
              {i}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset className="m-0 border-0 p-0">
        <legend className="field-label mb-1.5">Cor</legend>
        <p className="mb-2 mt-0 text-xs text-muted">As tarefas deste cômodo aparecem nessa cor no Calendário, na Rotina da casa e na página principal.</p>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="room-swatch is-none" aria-pressed={!color} aria-label="Sem cor" onClick={() => setColor(null)} />
          {ROOM_COLORS.map((c) => (
            <button key={c.hex} type="button" className="room-swatch" style={{ background: c.hex }} aria-pressed={color === c.hex} aria-label={`Cor ${c.name}`} title={c.name} onClick={() => setColor(c.hex)} />
          ))}
        </div>
      </fieldset>
      {error && (
        <p role="alert" className="m-0 text-sm text-[color:var(--v-status-atrasado)]">
          {error}
        </p>
      )}
      {room && taskCount > 0 && <p className="m-0 text-xs text-muted">Ao excluir, as {taskCount} tarefas deste cômodo continuam no Catálogo, em “Sem cômodo”.</p>}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {room && (
          <Button
            variant="ghost"
            className="mr-auto"
            onClick={() => {
              remove.mutate(room, 'Cômodo excluído')
              onDone()
            }}
          >
            Excluir cômodo
          </Button>
        )}
        <Button variant="secondary" onClick={onDone}>
          Cancelar
        </Button>
        <Button type="submit">{room ? 'Salvar' : 'Criar cômodo'}</Button>
      </div>
    </form>
  )
}
