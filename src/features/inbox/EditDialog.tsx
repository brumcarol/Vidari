import { useState } from 'react'
import { useUpdate } from '@/data/hooks'
import { Button, Dialog, TextArea, TextField } from '@/design-system/components'
import type { Task } from '@/domain/entities'

/** Editar uma captura da Caixa de entrada: só o título e a descrição. */
export function EditDialog({ item, onOpenChange }: { item: Task | null; onOpenChange: (o: boolean) => void }) {
  return (
    <Dialog open={!!item} onOpenChange={onOpenChange} title="Editar item">
      {item && <EditForm key={item.id} item={item} onDone={() => onOpenChange(false)} />}
    </Dialog>
  )
}

function EditForm({ item, onDone }: { item: Task; onDone: () => void }) {
  const update = useUpdate('tasks')
  const [title, setTitle] = useState(item.title)
  const [notes, setNotes] = useState(item.notes ?? '')
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault()
        if (!title.trim()) return
        update.mutate({ id: item.id, patch: { title: title.trim(), notes: notes.trim() || null } })
        onDone()
      }}
    >
      <TextField label="Título" value={title} maxLength={500} onChange={(e) => setTitle(e.target.value)} required autoFocus />
      <TextArea label="Descrição (opcional)" value={notes} maxLength={20000} onChange={(e) => setNotes(e.target.value)} />
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onDone}>
          Cancelar
        </Button>
        <Button type="submit" disabled={!title.trim()}>
          Salvar
        </Button>
      </div>
    </form>
  )
}
