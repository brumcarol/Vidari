import { useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { GraduationCap } from 'lucide-react'
import { Button, Dialog, TextArea } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import { useCollection, useInsert, useUpdate } from '@/data/hooks'
import type { NoteBlock } from '@/domain/entities'
import { AREA_LABELS, blocksToPlain, newBlockId } from '@/domain/studies'
import { matchesQuery } from '@/lib/search'
import { SearchBox } from '../common/SearchBox'

const EMPTY: never[] = []
/**
 * Livro ou filme vira estudo (28/12): a citação ou a anotação entra no fim do caderno do tópico escolhido, com a origem,
 * e o tópico fica ligado à obra. O texto original continua onde está.
 */
export function ToStudyButton({ text, quote = true, source, from, compact }: { text: string; quote?: boolean; /** ex.: “Título, pág. 12” */ source: string; from: { type: 'livro' | 'titulo'; id: string }; compact?: boolean }) {
  const [open, setOpen] = useState(false)
  if (!text.trim()) return null
  return (
    <>
      {compact ? (
        <button type="button" className="icon-btn icon-btn-sm" aria-label="Levar para os Estudos" title="Levar para os Estudos" onClick={() => setOpen(true)}>
          <GraduationCap aria-hidden />
        </button>
      ) : (
        <Button size="sm" variant="secondary" onClick={() => setOpen(true)}>
          <GraduationCap aria-hidden /> Levar para os Estudos
        </Button>
      )}
      <Dialog open={open} onOpenChange={setOpen} title="Levar para os Estudos" eyebrow={source}>
        {open && <Form {...{ text, quote, source, from }} onDone={() => setOpen(false)} />}
      </Dialog>
    </>
  )
}

function Form({ text, quote, source, from, onDone }: { text: string; quote: boolean; source: string; from: { type: 'livro' | 'titulo'; id: string }; onDone: () => void }) {
  const topics = (useCollection('study_topics').data ?? EMPTY).filter((t) => !t.deletedAt)
  const groups = useCollection('study_groups').data ?? EMPTY
  const notes = useCollection('study_notes').data ?? EMPTY
  const links = useCollection('entity_links').data ?? EMPTY
  const insertNote = useInsert('study_notes')
  const updateNote = useUpdate('study_notes')
  const link = useInsert('entity_links')
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  const [id, setId] = useState<string | null>(null)
  const [mine, setMine] = useState('')
  const whereOf = (t: (typeof topics)[number]) => [AREA_LABELS[t.area], groups.find((g) => g.id === t.groupId)?.name].filter(Boolean).join(' › ')
  // sem busca, os cadernos mexidos por último vêm primeiro
  const at = (tid: string) => notes.find((n) => n.topicId === tid)?.updatedAt ?? ''
  const list = topics.filter((t) => !q.trim() || matchesQuery(`${t.title} ${whereOf(t)}`, q)).sort((a, b) => at(b.id).localeCompare(at(a.id)) || a.title.localeCompare(b.title)).slice(0, 12)
  const save = () => {
    const topic = topics.find((t) => t.id === id)
    if (!topic) return
    const add = [{ type: quote ? 'quote' : 'p', text: text.trim() }, { type: 'p', text: source }, ...(mine.trim() ? [{ type: 'p', text: mine.trim() }] : [])].map((b) => ({ ...b, id: newBlockId() })) as NoteBlock[]
    const note = notes.find((n) => n.topicId === topic.id)
    const blocks = [...(note?.blocks ?? []), ...add]
    const plain = blocksToPlain(blocks).slice(0, 20000)
    void import('../studies/data').then(({ noteIdOf }) => {
      if (note) updateNote.mutate({ id: note.id, patch: { blocks, plain } })
      else insertNote.mutate({ id: noteIdOf(topic.id), topicId: topic.id, blocks, plain } as never)
    })
    if (!links.some((l) => !l.deletedAt && l.fromType === 'estudo' && l.fromId === topic.id && l.toId === from.id)) link.mutate({ fromType: 'estudo', fromId: topic.id, toType: from.type, toId: from.id, relation: 'veio de', note: null })
    toast({ message: `No caderno de ${topic.title}.`, action: { label: 'Abrir', onClick: () => void navigate({ to: '/ver/$tipo/$id', params: { tipo: 'estudo', id: topic.id } } as never) } })
    onDone()
  }
  return (
    <div className="flex flex-col gap-3">
      <blockquote className="study-q">{text.length > 400 ? `${text.slice(0, 400)}…` : text}</blockquote>
      <TextArea label="O que você quer anotar junto (opcional)" rows={2} maxLength={4000} value={mine} onChange={(e) => setMine(e.target.value)} />
      <SearchBox label="Em qual matéria ou tópico" value={q} onChange={setQ} />
      <div className="flex max-h-56 flex-col gap-1 overflow-y-auto no-bar" role="radiogroup" aria-label="Tópico">
        {list.map((t) => (
          <button key={t.id} type="button" role="radio" aria-checked={id === t.id} className="pick-row" onClick={() => setId(t.id)}>
            <b>{t.title}</b>
            <small>{whereOf(t)}</small>
          </button>
        ))}
        {!list.length && <p className="m-0 text-sm text-muted">Nenhum tópico com esse nome. Crie em Estudos e volte aqui.</p>}
      </div>
      <Button className="self-end" disabled={!id} onClick={save}>
        Guardar no caderno
      </Button>
    </div>
  )
}
