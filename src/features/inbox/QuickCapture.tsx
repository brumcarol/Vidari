import { useState } from 'react'
import { Feather } from 'lucide-react'
import { Button, Dialog, TextArea, TextField } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import { useInsert } from '@/data/hooks'
import { LOCALE } from '@/config/locale'

const stampFmt = new Intl.DateTimeFormat(LOCALE.language, { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', hourCycle: LOCALE.hourCycle, timeZone: LOCALE.timeZone })

/**
 * Captura rápida: botão flutuante que grava direto na Caixa de entrada
 * (tarefas com área "inbox"), sem pedir categoria, página ou prazo.
 */
export function QuickCapture() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Captura rápida"
        title="Captura rápida"
        className="fab fixed right-4 z-40 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] tablet:bottom-6 tablet:right-6"
      >
        <Feather className="h-5 w-5" />
      </button>
      <Dialog open={open} onOpenChange={setOpen} title="Captura rápida" description="Anote agora e organize depois, na Caixa de entrada.">
        {open && <Form onDone={() => setOpen(false)} />}
      </Dialog>
    </>
  )
}

function Form({ onDone }: { onDone: () => void }) {
  const insert = useInsert('tasks')
  const [title, setTitle] = useState('')
  const [notes, setNotes] = useState('')
  const [now] = useState(() => new Date())
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    insert.mutate({ title: title.trim(), notes: notes.trim() || null, area: 'inbox', status: 'pendente', position: now.getTime() })
    toast({ message: 'Salvo na Caixa de entrada.' })
    onDone()
  }
  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <TextField label="O que você não quer esquecer?" value={title} maxLength={500} onChange={(e) => setTitle(e.target.value)} autoFocus required />
      <TextArea label="Descrição (opcional)" value={notes} maxLength={20000} onChange={(e) => setNotes(e.target.value)} />
      <p className="m-0 text-xs text-muted first-letter:uppercase">Registrado em {stampFmt.format(now)}</p>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onDone}>
          Cancelar
        </Button>
        <Button type="submit" disabled={!title.trim()}>
          Salvar na Caixa de entrada
        </Button>
      </div>
    </form>
  )
}
