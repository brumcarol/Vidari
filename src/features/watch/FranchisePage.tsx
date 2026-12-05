import { useState } from 'react'
import { Pencil } from 'lucide-react'
import { Button, Dialog, TextArea, TextField } from '@/design-system/components'
import { useCollection, useRemove, useUpdate } from '@/data/hooks'
import type { Franchise, Title } from '@/domain/entities'
import { answeredList } from '@/domain/review-questions'
import { byFranchiseOrder, findReview } from '@/domain/watch'
import { Poster, Stars } from './parts'
import { ReviewWriter, type WriterTarget } from './ReviewWriter'
import { StatusTag } from './StatusTag'
import { WriteQ, WritingArea, WritingStyleToggle } from '../reviews/WritingBox'
import { useWritingStyle } from '../reviews/writing'

/** A página da franquia (série de filmes): a ordem dos filmes, a review de cada um e a review geral. */
export function FranchisePage({ franchise, onBack, onOpen }: { franchise: Franchise; onBack: () => void; onOpen: (t: Title) => void }) {
  const titles = useCollection('titles').data ?? []
  const reviews = useCollection('reviews').data ?? []
  const [writer, setWriter] = useState<WriterTarget | null>(null)
  const [editing, setEditing] = useState(false)
  const films = titles.filter((t) => t.franchiseId === franchise.id).sort(byFranchiseOrder)
  const r = findReview(reviews, { targetType: 'franquia', targetId: franchise.id })
  const qa = r ? answeredList('franquia', r.answers) : []
  const [style, setStyle] = useWritingStyle(true)
  const done = films.filter((t) => t.status === 'finalizado').length
  const write = () => setWriter({ ref: { targetType: 'franquia', targetId: franchise.id }, label: franchise.name, kindLabel: 'Franquia', poster: films[0]?.poster, finishedOn: films.map((t) => t.finishedOn ?? '').sort().pop() || null })

  return (
    <div className="mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36">
      <div className="flex flex-col gap-2">
        <button type="button" className="inspo-crumb" onClick={onBack}>
          ‹ Filmes
        </button>
        <span className="lab">Franquia</span>
        <h1 className="m-0 text-[clamp(1.75rem,3.4vw,2.15rem)] font-semibold leading-none">{franchise.name}</h1>
        {franchise.notes && <p className="m-0 max-w-[70ch] whitespace-pre-line text-sm text-muted">{franchise.notes}</p>}
        <div className="flex flex-wrap items-center gap-2">
          <span className="tag">
            {done} de {films.length} {films.length === 1 ? 'filme visto' : 'filmes vistos'}
          </span>
          <Button size="sm" variant="ghost" onClick={() => setEditing(true)}>
            <Pencil /> Editar franquia
          </Button>
        </div>
      </div>

      <section className="card flex flex-col gap-2">
        <span className="lab">A ordem dos filmes</span>
        <ol className="m-0 flex list-none flex-col gap-2 p-0" aria-label="Filmes da franquia">
          {films.map((t, i) => {
            const fr = findReview(reviews, { targetType: 'filme', targetId: t.id })
            return (
              <li key={t.id} className="franchise-row">
                <span className="franchise-n">{i + 1}</span>
                <Poster src={t.poster} title={t.title} className="poster-xs" />
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <button type="button" className="pend-title text-left" onClick={() => onOpen(t)}>
                    {t.title}
                    {t.year ? <span className="text-xs text-muted"> · {t.year}</span> : null}
                  </button>
                  <span className="flex flex-wrap items-center gap-1.5">
                    <StatusTag t={t} />
                    {fr?.answers.frase && <span className="text-xs italic text-muted">“{fr.answers.frase}”</span>}
                  </span>
                </span>
              </li>
            )
          })}
        </ol>
        <p className="m-0 text-xs text-muted">A ordem vem do campo “Ordem na franquia” de cada filme (em Editar informações).</p>
      </section>

      <section className="card flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="lab">Review da franquia inteira</span>
          {r?.status === 'rascunho' && <span className="tag">começada</span>}
          <Stars value={r?.rating} />
          <Button size="sm" variant={r ? 'secondary' : 'primary'} className="ml-auto" onClick={write}>
            {!r ? 'Escrever a review geral' : r.status === 'rascunho' ? 'Continuar a review' : 'Editar a review'}
          </Button>
        </div>
        {qa.length > 0 && (
          <>
            <WritingStyleToggle reviews value={style} onChange={setStyle} />
            <WritingArea style={style} label="Respostas">
              {qa.map((x) => (
                <WriteQ key={x.q} title={x.q}>
                  <p className="review-answer">{x.a}</p>
                </WriteQ>
              ))}
            </WritingArea>
          </>
        )}
        {!r && <p className="m-0 text-sm text-muted">Cada filme tem a sua review; aqui vai a review da série de filmes inteira (qual é o melhor, o pior, o que achou da história toda).</p>}
      </section>

      <ReviewWriter target={writer} onClose={() => setWriter(null)} />
      <FranchiseDialog franchise={franchise} open={editing} onOpenChange={setEditing} onRemoved={onBack} />
    </div>
  )
}

function FranchiseDialog({ franchise, open, onOpenChange, onRemoved }: { franchise: Franchise; open: boolean; onOpenChange: (o: boolean) => void; onRemoved: () => void }) {
  const update = useUpdate('franchises')
  const remove = useRemove('franchises')
  const [name, setName] = useState(franchise.name)
  const [notes, setNotes] = useState(franchise.notes ?? '')
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="Editar franquia" eyebrow="Assistir › Filmes">
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          if (!name.trim()) return
          update.mutate({ id: franchise.id, patch: { name: name.trim(), notes: notes.trim() || null } })
          onOpenChange(false)
        }}
      >
        <TextField label="Nome da franquia" value={name} onChange={(e) => setName(e.target.value)} maxLength={200} required />
        <TextArea label="Notas" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={4000} />
        <div className="flex flex-wrap items-center justify-end gap-2">
          <Button
            variant="ghost"
            className="mr-auto"
            onClick={() => {
              remove.mutate(franchise, 'Franquia excluída (os filmes continuam)')
              onOpenChange(false)
              onRemoved()
            }}
          >
            Excluir franquia
          </Button>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button type="submit">Salvar</Button>
        </div>
      </form>
    </Dialog>
  )
}
