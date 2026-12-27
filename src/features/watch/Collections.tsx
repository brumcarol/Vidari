import { useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, Plus, X } from 'lucide-react'
import { Button, Dialog, TextArea, TextField } from '@/design-system/components'
import { useCollection, useInsert, useRemove, useUpdate } from '@/data/hooks'
import type { Franchise, Title } from '@/domain/entities'
import { byFranchiseOrder } from '@/domain/watch'
import { matchesQuery } from '@/lib/search'
import { SearchBox } from '../common/SearchBox'
import { Poster } from './parts'

export const filmsOf = (f: Franchise, titles: Title[]) => titles.filter((t) => t.franchiseId === f.id).sort(byFranchiseOrder)

/** Os cartões das coleções (prévia de 27/12): três cartazes em leque, o nome e quanto ela já viu. */
export function CollectionCards({ list, titles, onOpen }: { list: Franchise[]; titles: Title[]; onOpen: (id: string) => void }) {
  return (
    <ul className="colec" aria-label="Coleções">
      {list.map((f) => {
        const films = filmsOf(f, titles)
        const seen = films.filter((t) => t.status === 'finalizado').length
        return (
          <li key={f.id}>
            <button type="button" onClick={() => onOpen(f.id)} aria-label={`Abrir a coleção ${f.name}`}>
              <span className="colec-fan" aria-hidden>
                {films.length ? films.slice(0, 5).map((t) => <Poster key={t.id} src={t.poster} title={t.title} />) : <Poster src={null} title={f.name} />}
              </span>
              <b>
                {f.favorite ? '♥ ' : ''}
                {f.name}
              </b>
              <small>{films.length ? `${seen} de ${films.length} ${films.length === 1 ? 'visto' : 'vistos'}` : 'sem filmes ainda'}</small>
              <i aria-hidden>
                <u style={{ width: `${films.length ? (seen / films.length) * 100 : 0}%` }} />
              </i>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

/** Criar ou editar uma coleção: o nome, os filmes (dos que ela já cadastrou) e a ordem deles. */
export function CollectionDialog({ collection, onClose, onRemoved, onCreated }: { collection?: Franchise; onClose: () => void; onRemoved?: () => void; onCreated?: (id: string) => void }) {
  const titles = useCollection('titles').data
  const films = useMemo(() => (titles ?? []).filter((t) => t.kind === 'filme'), [titles])
  const insert = useInsert('franchises')
  const update = useUpdate('franchises')
  const updT = useUpdate('titles')
  const remove = useRemove('franchises')
  const [name, setName] = useState(collection?.name ?? '')
  const [notes, setNotes] = useState(collection?.notes ?? '')
  const [picked, setPicked] = useState<string[]>(() => (collection ? filmsOf(collection, films).map((t) => t.id) : []))
  const [q, setQ] = useState('')
  const chosen = picked.flatMap((id) => films.find((t) => t.id === id) ?? [])
  const free = films.filter((t) => !picked.includes(t.id) && (!q.trim() || matchesQuery(t.title, q))).sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'))
  const move = (i: number, d: -1 | 1) => setPicked(picked.map((x, k) => (k === i ? picked[i + d]! : k === i + d ? picked[i]! : x)))
  const save = () => {
    if (!name.trim()) return
    const data = { name: name.trim(), notes: notes.trim() || null }
    const id = collection?.id ?? insert.mutate({ ...data, position: Date.now() } as never)
    if (collection) update.mutate({ id, patch: data })
    for (const t of films) {
      const at = picked.indexOf(t.id)
      if (at >= 0 && (t.franchiseId !== id || t.franchiseOrder !== at + 1)) updT.mutate({ id: t.id, patch: { franchiseId: id, franchiseOrder: at + 1 } })
      if (at < 0 && t.franchiseId === id) updT.mutate({ id: t.id, patch: { franchiseId: null, franchiseOrder: null } })
    }
    onClose()
    if (!collection) onCreated?.(id)
  }
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={collection ? 'Editar coleção' : 'Nova coleção'} eyebrow="Assistir › Coleções">
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          save()
        }}
      >
        <TextField label="Nome da coleção" value={name} onChange={(e) => setName(e.target.value)} maxLength={200} required autoFocus={!collection} />
        {chosen.length > 0 && (
          <ol className="colec-pick" aria-label="Filmes nesta coleção">
            {chosen.map((t, i) => (
              <li key={t.id}>
                <em>{i + 1}</em>
                <Poster src={t.poster} title={t.title} className="poster-xs" />
                <span>{t.title}</span>
                <button type="button" className="icon-btn icon-btn-sm" aria-label={`Subir ${t.title}`} disabled={i === 0} onClick={() => move(i, -1)}>
                  <ArrowUp className="h-4 w-4" />
                </button>
                <button type="button" className="icon-btn icon-btn-sm" aria-label={`Descer ${t.title}`} disabled={i === chosen.length - 1} onClick={() => move(i, 1)}>
                  <ArrowDown className="h-4 w-4" />
                </button>
                <button type="button" className="icon-btn icon-btn-sm" aria-label={`Tirar ${t.title} da coleção`} onClick={() => setPicked(picked.filter((x) => x !== t.id))}>
                  <X className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ol>
        )}
        {films.length === 0 ? (
          <p className="m-0 text-sm text-muted">Quando cadastrar filmes, eles aparecem aqui para escolher.</p>
        ) : (
          <>
            <SearchBox label="Buscar filmes para pôr" placeholder="Buscar nos seus filmes" value={q} onChange={setQ} />
            <ul className="colec-pick is-free" aria-label="Filmes para pôr">
              {free.slice(0, 40).map((t) => (
                <li key={t.id}>
                  <Poster src={t.poster} title={t.title} className="poster-xs" />
                  <span>{t.title}</span>
                  <button type="button" className="icon-btn icon-btn-sm" aria-label={`Pôr ${t.title} na coleção`} onClick={() => setPicked([...picked, t.id])}>
                    <Plus className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
        <TextArea label="Notas" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={4000} />
        <div className="flex flex-wrap items-center justify-end gap-2">
          {collection && (
            <Button
              variant="ghost"
              className="mr-auto"
              onClick={() => {
                remove.mutate(collection, 'Coleção excluída (os filmes continuam)')
                onClose()
                onRemoved?.()
              }}
            >
              Excluir coleção
            </Button>
          )}
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit">{collection ? 'Salvar' : 'Criar'}</Button>
        </div>
      </form>
    </Dialog>
  )
}
