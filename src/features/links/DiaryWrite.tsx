import { useState } from 'react'
import { NotebookPen } from 'lucide-react'
import { useInsert } from '@/data/hooks'
import { Button, Dialog, TextArea, TextField } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import type { Ref } from '@/domain/links'
import { useNavigate } from '@tanstack/react-router'
import { todayISO } from '@/lib/format'
import { nowISO } from '@/lib/id'
import { useLinkables } from './useLinkables'

/**
 * Escrever no Diário sobre qualquer coisa do app (um painel, um look, um poema, um filme…).
 * Vira uma descoberta no Diário (Ferramentas › Arquivo de descobertas) e uma ligação “escrevi sobre” com a coisa,
 * que aparece dos dois lados. Sem `about`, é um registro solto.
 */
export function DiaryWriteButton({ about, label, title, prompt, tags, variant = 'secondary', size = 'sm', className }: { about?: Ref; label: string; title?: string; prompt?: string; tags?: string[]; variant?: 'primary' | 'secondary' | 'ghost'; size?: 'sm' | 'md'; className?: string }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button size={size} variant={variant} className={className} onClick={() => setOpen(true)}>
        <NotebookPen aria-hidden /> Escrever no Diário
      </Button>
      <DiaryWriteDialog open={open} onOpenChange={setOpen} about={about} label={label} title={title} prompt={prompt} tags={tags} />
    </>
  )
}

export function DiaryWriteDialog({ open, onOpenChange, about, label, title, prompt, tags }: { open: boolean; onOpenChange: (o: boolean) => void; about?: Ref; label: string; title?: string; prompt?: string; tags?: string[] }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="Escrever no Diário" eyebrow={about ? `Sobre ${label}` : 'Diário terapêutico'} description="Fica no Diário, em Ferramentas › Arquivo de descobertas, ligado ao que você está vendo.">
      {open && <DiaryWriteForm about={about} label={label} title={title} prompt={prompt} tags={tags} onDone={() => onOpenChange(false)} />}
    </Dialog>
  )
}

function DiaryWriteForm({ about, label, title: t0, prompt, tags, onDone }: { about?: Ref; label: string; title?: string; prompt?: string; tags?: string[]; onDone: () => void }) {
  const navigate = useNavigate()
  const insert = useInsert('therapy_entries')
  const link = useInsert('entity_links')
  const { find } = useLinkables()
  const [title, setTitle] = useState(t0 ?? '')
  const [body, setBody] = useState('')
  const save = (e: React.FormEvent) => {
    e.preventDefault()
    if (!body.trim()) return
    const id = insert.mutate({ kind: 'descoberta', at: nowISO(), day: todayISO(), title: title.trim() || null, body: body.trim(), data: about ? { about: { ...about, label: find(about)?.title ?? label } } : {}, tags: tags ?? [], favorite: false, position: 0 })
    if (about) link.mutate({ fromType: 'diario', fromId: id, toType: about.type, toId: about.id, relation: 'escrevi sobre', note: null })
    toast({ message: 'Guardado no Diário.', action: { label: 'Abrir', onClick: () => void navigate({ to: '/palavras/diario/arquivo', search: { abrir: id } } as never) } })
    onDone()
  }
  return (
    <form className="flex flex-col gap-3" onSubmit={save}>
      <TextField label="Título" value={title} maxLength={300} placeholder="opcional" onChange={(e) => setTitle(e.target.value)} />
      <TextArea label={prompt ?? 'O que isso diz sobre você?'} value={body} rows={7} maxLength={100000} autoFocus required onChange={(e) => setBody(e.target.value)} hint="Como você se sente, o que lembra, o que quer mudar ou manter." />
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onDone}>
          Cancelar
        </Button>
        <Button type="submit" disabled={!body.trim()}>
          Guardar no Diário
        </Button>
      </div>
    </form>
  )
}
