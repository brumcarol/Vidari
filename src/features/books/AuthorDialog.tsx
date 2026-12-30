import { useRef, useState } from 'react'
import { Button, Dialog, TextArea, TextField, Toggle } from '@/design-system/components'
import { useCollection, useInsert, useRemove, useUpdate } from '@/data/hooks'
import { deletePhoto } from '@/data/media'
import type { BookAuthor } from '@/domain/entities'
import { renamedAuthor } from '@/domain/artists'
import { AUTHOR_COLOR } from '@/domain/authors'
import { AndOpenButton, FlowAnother, useCreateFlow } from '../common/createFlow'
import { GenrePicker, PosterField, StarInput } from '../watch/parts'

export function AuthorDialog({ author, open, onOpenChange }: { author: BookAuthor | null; open: boolean; onOpenChange: (o: boolean) => void }) {
  return (
    <Dialog side open={open} onOpenChange={onOpenChange} title={author ? author.name : 'Novo autor'} eyebrow="Autor" accent={AUTHOR_COLOR}>
      {open && <AuthorForm key={author?.id ?? 'novo'} author={author} onDone={() => onOpenChange(false)} />}
    </Dialog>
  )
}

function AuthorForm({ author: a, onDone }: { author: BookAuthor | null; onDone: () => void }) {
  const flow = useCreateFlow('autor')
  const insert = useInsert('book_authors')
  const update = useUpdate('book_authors')
  const books = useCollection('books').data ?? []
  const sagas = useCollection('sagas').data ?? []
  const updateBook = useUpdate('books')
  const updateSaga = useUpdate('sagas')
  const remove = useRemove('book_authors')
  const uploaded = useRef<string[]>([])
  const [name, setName] = useState(a?.name ?? '')
  const [photo, setPhoto] = useState<string | null>(a?.photo ?? null)
  const [genreIds, setGenreIds] = useState<string[]>(a?.genreIds ?? [])
  const [country, setCountry] = useState(a?.country ?? '')
  const [url, setUrl] = useState(a?.url ?? '')
  const [notes, setNotes] = useState(a?.notes ?? '')
  const [rating, setRating] = useState<number | null>(a?.rating ?? null)
  const [favorite, setFavorite] = useState(a?.favorite ?? false)
  const [error, setError] = useState<string | null>(null)
  const cancel = () => {
    for (const r of uploaded.current) void deletePhoto(r)
    onDone()
  }
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault()
        if (!name.trim()) return setError('Escreva o nome.')
        if (url.trim() && !/^https?:\/\/\S+$/i.test(url.trim())) return setError('O link precisa começar com https://')
        if (a?.photo && a.photo !== photo) void deletePhoto(a.photo)
        const data = { name: name.trim(), photo, genreIds, country: country.trim() || null, url: url.trim() || null, notes: notes.trim() || null, rating, favorite }
        if (!a) return flow.after(insert.mutate({ ...data, similarIds: [], position: Date.now() }), onDone, 'Autor cadastrado')
        update.mutate({ id: a.id, patch: data })
        // o livro guarda o nome do autor: mudar o nome aqui muda nos livros e nas sagas dele, para nada se soltar (31/12)
        if (data.name !== a.name) {
          for (const b of books) if (b.author && renamedAuthor(b.author, a.name, data.name) !== b.author) updateBook.mutate({ id: b.id, patch: { author: renamedAuthor(b.author, a.name, data.name) } })
          for (const g of sagas) if (g.author && renamedAuthor(g.author, a.name, data.name) !== g.author) updateSaga.mutate({ id: g.id, patch: { author: renamedAuthor(g.author, a.name, data.name) } })
        }
        onDone()
      }}
    >
      <TextField label="Nome" value={name} onChange={(e) => setName(e.target.value)} maxLength={200} required autoFocus={!a} />
      <PosterField label="Foto" value={photo} onChange={setPhoto} folder="autores" onUploaded={(r) => uploaded.current.push(r)} />
      <GenrePicker kind="livro" value={genreIds} onChange={setGenreIds} />
      <div className="grid grid-cols-2 gap-3">
        <TextField label="País" value={country} onChange={(e) => setCountry(e.target.value)} maxLength={80} />
      </div>
      <TextField label="Site" value={url} onChange={(e) => setUrl(e.target.value)} maxLength={2000} placeholder="https://…" />
      <TextArea label="Por que eu gosto" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={20000} />
      <StarInput value={rating} onChange={setRating} />
      <Toggle checked={favorite} onChange={setFavorite} label="Favorito" />
      {error && (
        <p role="alert" className="m-0 text-sm text-danger">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {a && (
          <Button variant="ghost" className="mr-auto" onClick={() => (remove.mutate(a, 'Autor excluído'), onDone())}>
            Excluir
          </Button>
        )}
        {!a && <FlowAnother flow={flow} />}
        <Button variant="secondary" onClick={cancel}>
          Cancelar
        </Button>
        {!a && <AndOpenButton flow={flow} />}
        <Button type="submit">{a ? 'Salvar' : 'Criar'}</Button>
      </div>
    </form>
  )
}
