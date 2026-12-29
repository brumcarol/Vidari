import { useMemo, useState } from 'react'
import { Plus } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { Button, EmptyState } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import { useCollection, useInsert, useUpdate } from '@/data/hooks'
import type { BookAuthor } from '@/domain/entities'
import { artistsToAdd } from '@/domain/artists'
import { authorFacts } from '@/domain/authors'
import { matchesQuery } from '@/lib/search'
import { PeekPencil } from '../calendar/ItemPencil'
import { FavStar } from '../common/FavStar'
import { PageHeader } from '../common/PageHeader'
import { SearchBox } from '../common/SearchBox'
import { useOpenItem } from '../item/useOpenItem'
import { ArtistArt } from '../music/ArtistArt'
import { useGenreNames } from '../music/MusicDialogs'
import { ShelfHead } from '../watch/TitleShelves'
import { AuthorDialog } from './AuthorDialog'

const EMPTY: never[] = []
const plural = (n: number) => `${n} ${n === 1 ? 'livro' : 'livros'}`

/** Biblioteca › Autores (28/12, prévia aprovada): os favoritos em cartazes, todos em fotos redondas e os nomes que já estão nos livros. */
export function AuthorsPage() {
  const q = useCollection('book_authors')
  const authors = useMemo(() => (q.data ?? EMPTY).filter((a) => !a.deletedAt), [q.data])
  const all = useCollection('books').data ?? EMPTY
  const books = useMemo(() => all.filter((b) => !b.deletedAt), [all])
  const names = useGenreNames()
  const insert = useInsert('book_authors')
  const [find, setFind] = useState('')
  const [creating, setCreating] = useState(false)
  const [more, setMore] = useState(false)
  const rows = authors
    .map((a) => {
      const f = authorFacts(a.name, books)
      const genre = names(a.genreIds.length ? a.genreIds : f.genreId ? [f.genreId] : [])[0]?.name
      return { a, f, genre, info: [genre, a.country].filter(Boolean).join(' · ') }
    })
    .filter((r) => !find.trim() || matchesQuery([r.a.name, r.info, r.a.notes, ...r.f.books.map((b) => b.title)].filter(Boolean).join(' '), find))
    .sort((x, y) => x.a.name.localeCompare(y.a.name, 'pt-BR'))
  const favs = rows.filter((r) => r.a.favorite)
  const toAdd = useMemo(() => artistsToAdd(authors, [], books.map((b) => ({ artist: b.author }))), [authors, books])
  const quick = (name: string) => {
    insert.mutate({ name, photo: null, genreIds: [], favorite: false, similarIds: [], position: Date.now() })
    toast({ message: `${name} entrou em Autores.` })
  }
  const tools = (
    <div className="ml-auto flex flex-wrap items-center gap-2">
      <SearchBox label="Buscar nos Autores" value={find} onChange={setFind} />
      <Button size="sm" onClick={() => setCreating(true)}>
        <Plus /> Autor
      </Button>
    </div>
  )
  return (
    <>
      <PageHeader page={pageByKey('biblioteca-autores')!} />
      <div className="mx-auto grid max-w-[1240px] gap-6 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36">
        <div className="page-toolbar">
          <span className="text-sm text-muted">{`${rows.length} ${rows.length === 1 ? 'autor' : 'autores'}`}</span>
          {tools}
        </div>
        {q.isLoading ? (
          <p className="m-0 text-sm text-muted">Carregando…</p>
        ) : !rows.length ? (
          <div className="card">
            <EmptyState title={authors.length ? 'Ninguém com esse nome' : 'Nenhum autor ainda'}>
              {!authors.length && (
                <>
                  <p className="m-0">Cadastre quem escreveu os livros que você ama. Os livros que já estão na Biblioteca aparecem sozinhos.</p>
                  <Button className="mt-3" onClick={() => setCreating(true)}>
                    Cadastrar autor
                  </Button>
                </>
              )}
            </EmptyState>
          </div>
        ) : (
          <>
            {favs.length > 0 && (
              <section aria-label="Favoritos">
                <ShelfHead title="Favoritos" />
                <div className="at-posters">
                  {favs.map((r) => (
                    <AuthorCard key={r.a.id} a={r.a} info={r.info || plural(r.f.books.length)} poster />
                  ))}
                </div>
              </section>
            )}
            <section aria-label="Todos os autores">
              <ShelfHead title="Todos" />
              <div className="at-grid">
                {rows.map((r) => (
                  <AuthorCard key={r.a.id} a={r.a} info={plural(r.f.books.length)} />
                ))}
              </div>
            </section>
          </>
        )}
        {toAdd.length > 0 && (
          <section className="card at-add" aria-label="Já estão nos seus livros">
            <h2>Já estão nos seus livros</h2>
            <p>Os nomes que você escreveu nos livros. Um toque cadastra e já junta os livros.</p>
            <div>
              {(more ? toAdd : toAdd.slice(0, 16)).map((x) => (
                <button key={x.name} type="button" onClick={() => quick(x.name)} aria-label={`Cadastrar ${x.name}`}>
                  <Plus aria-hidden /> {x.name}
                </button>
              ))}
              {!more && toAdd.length > 16 && (
                <button type="button" className="is-more" onClick={() => setMore(true)}>
                  mais {toAdd.length - 16}
                </button>
              )}
            </div>
          </section>
        )}
      </div>
      <AuthorDialog author={null} open={creating} onOpenChange={setCreating} />
    </>
  )
}

function AuthorCard({ a, info, poster }: { a: BookAuthor; info: string; poster?: boolean }) {
  const open = useOpenItem()
  const update = useUpdate('book_authors')
  return (
    <article className={poster ? 'at-po' : 'at-ar'}>
      <button type="button" className="at-open" onClick={() => open('autor', a.id)} aria-label={`Abrir ${a.name}`}>
        <ArtistArt a={{ ...a, kind: 'autor' }} className="at-ph" />
        <span className="at-tx">
          <b>{a.name}</b>
          <small>{info}</small>
        </span>
      </button>
      <PeekPencil tipo="autor" id={a.id} title={a.name} className="pencil-over" />
      <FavStar className="fav-over" on={a.favorite} label={a.name} onChange={(favorite) => update.mutate({ id: a.id, patch: { favorite } })} />
    </article>
  )
}
