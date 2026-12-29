import { useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { Pencil, Users, X } from 'lucide-react'
import { useCollection, useUpdate } from '@/data/hooks'
import { Button } from '@/design-system/components'
import { PillMenu } from '../common/PillMenu'
import { authorFacts, similarTo } from '@/domain/authors'
import { BOOK_STATUS_LABELS } from '@/domain/books'
import type { Book } from '@/domain/entities'
import { AuthorDialog } from '../books/AuthorDialog'
import { HardBook } from '../books/HardBook'
import { MiniShelf } from '../books/MiniShelf'
import { FavStar } from '../common/FavStar'
import { LinksPanel } from '../links/LinksPanel'
import { colorOfName } from '../music/ambient'
import { ArtistArt } from '../music/ArtistArt'
import { useGenreNames } from '../music/MusicDialogs'
import { Stars } from '../watch/parts'
import { TextNote } from './GoalPage'
import { ItemBody, ItemHero, ItemPage, Panel, Props, useGoBack } from './ItemShell'
import { ShelfHero } from './ShelfHero'
import { useInPeek, usePeek } from './peek'
import { useOpenItem } from './useOpenItem'

const EMPTY: never[] = []
const books = (n: number) => `${n} ${n === 1 ? 'livro' : 'livros'}`

/** Quem escreveu: os livros que já estão na Biblioteca, as frases guardadas, por que ela gosta, o que quer ler e os parecidos. */
export function AuthorPage({ id }: { id: string }) {
  const q = useCollection('book_authors')
  const authors = (q.data ?? EMPTY).filter((x) => !x.deletedAt)
  const all = useCollection('books').data ?? EMPTY
  const names = useGenreNames()
  const update = useUpdate('book_authors')
  const open = useOpenItem()
  const peek = usePeek((s) => s.open)
  const navigate = useNavigate()
  const back = useGoBack(() => navigate({ to: '/biblioteca/autores' } as never))
  const [editing, setEditing] = useState(false)
  const [more, setMore] = useState(false)
  const inPeek = useInPeek()
  const a = authors.find((x) => x.id === id)
  if (!a)
    return (
      <ItemPage color="var(--v-brand)" label="Não encontrado">
        <ItemHero back={{ label: 'Voltar', onClick: back }} kind="Autor" title={q.isLoading ? 'Carregando…' : 'Não encontrado'} subtitle={q.isLoading ? undefined : 'Pode ter sido excluído. Veja na Lixeira, em Configurações.'} />
      </ItemPage>
    )
  const f = authorFacts(a.name, all)
  const genre = names(a.genreIds.length ? a.genreIds : f.genreId ? [f.genreId] : [])[0]?.name ?? null
  const bc = colorOfName(a.name)
  const patch = (p: Partial<typeof a>) => update.mutate({ id: a.id, patch: p })
  const openBook = (b: Book) => peek({ tipo: 'livro', id: b.id })
  const close = similarTo(a, authors)
  const others = authors.filter((x) => x.id !== a.id && !close.includes(x)).sort((x, y) => x.name.localeCompare(y.name, 'pt-BR'))
  const unlink = (other: typeof a) => {
    if (a.similarIds.includes(other.id)) patch({ similarIds: a.similarIds.filter((x) => x !== other.id) })
    if (other.similarIds.includes(a.id)) update.mutate({ id: other.id, patch: { similarIds: other.similarIds.filter((x) => x !== a.id) } })
  }
  const art = { ...a, kind: 'autor' as const }
  const site = a.url && (
    <a className={inPeek ? 'btn btn-primary' : 'bk-btn is-main'} href={a.url} target="_blank" rel="noopener noreferrer">
      Site ↗
    </a>
  )
  const quotes = more ? f.quotes : f.quotes.slice(0, 4)
  return (
    <ItemPage color={`color-mix(in oklab, ${bc} 72%, #1a1020)`} label={`Autor: ${a.name}`}>
      <ShelfHero
        wide
        bc={bc}
        back={{ label: 'Voltar', onClick: back }}
        kind={inPeek ? [genre, a.country].filter(Boolean).join(' · ') || 'Autor' : `Autor · ${books(f.books.length)} na Biblioteca`}
        title={a.name}
        sub={
          <>
            {inPeek ? '' : [genre, a.country].filter(Boolean).join(' · ')}
            {a.rating ? <Stars value={a.rating} className="stars-sm" /> : null}
          </>
        }
        media={<ArtistArt a={art} className="at-ph is-hero" />}
        buttons={
          <>
            {site}
            <button type="button" className="bk-btn" onClick={() => setEditing(true)} data-edit>
              <Pencil aria-hidden /> Editar
            </button>
            <FavStar className="bk-fav" on={a.favorite} label={a.name} onChange={(favorite) => patch({ favorite })} />
          </>
        }
        peek={{
          media: <ArtistArt a={art} className="at-ph is-peek" />,
          actions: (
            <>
              {site}
              <Button size="sm" variant="ghost" onClick={() => setEditing(true)} data-edit>
                <Pencil /> Editar
              </Button>
              <FavStar on={a.favorite} label={a.name} onChange={(favorite) => patch({ favorite })} />
            </>
          ),
          info: {
            extra: (
              <div className="au-peek">
                {f.books.length > 0 && <MiniShelf books={f.books} scale={5} label={`Livros de ${a.name}`} onOpen={openBook} />}
                <p>{`${books(f.books.length)} na sua Biblioteca, ${f.read} ${f.read === 1 ? 'lido' : 'lidos'}`}</p>
              </div>
            ),
            text: a.notes,
          },
        }}
      />
      <ItemBody
        main={
          <>
            <Panel title="Os livros">
              {f.books.length ? (
                <ul className="hb-grid au-books" aria-label={`Livros de ${a.name}`}>
                  {f.books.map((b) => (
                    <li key={b.id} className="hb-item">
                      <button type="button" className="hb-open" onClick={() => openBook(b)} aria-label={`Abrir ${b.title}`}>
                        <HardBook book={b} />
                        <b className="line-clamp-2">{b.title}</b>
                        <span className="hb-sub">{BOOK_STATUS_LABELS[b.status]}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="item-empty">Nenhum livro com este nome no campo do autor ainda. Quando você puser um na Biblioteca, ele aparece aqui.</p>
              )}
            </Panel>
            <TextNote label="Por que eu gosto" initial={a.notes ?? ''} onSave={(v) => patch({ notes: v || null })} />
            <Panel title="Frases que eu guardei">
              {quotes.map((x) => (
                <blockquote key={`${x.book.id}-${x.id}`} className="au-quote">
                  <p>“{x.text}”</p>
                  <button type="button" onClick={() => openBook(x.book)}>
                    {[x.book.title, x.page && `p. ${x.page}`].filter(Boolean).join(' · ')}
                  </button>
                </blockquote>
              ))}
              {!more && f.quotes.length > 4 && (
                <Button size="sm" variant="secondary" onClick={() => setMore(true)}>
                  Ver as {f.quotes.length}
                </Button>
              )}
              <p className="item-empty">{f.quotes.length ? 'Vêm sozinhas das frases dos livros.' : 'As frases que você guardar nos livros aparecem aqui sozinhas.'}</p>
            </Panel>
            <Panel title="Ligações">
              <LinksPanel me={{ type: 'autor', id: a.id }} name={a.name} />
            </Panel>
          </>
        }
        side={
          <>
            <Panel title="Sobre">
              <Props
                rows={[
                  { k: 'Gênero principal', v: genre },
                  { k: 'País', v: a.country },
                  { k: 'Livros', v: String(f.books.length) },
                  { k: 'Lidos', v: String(f.read) },
                  { k: 'Nota média', v: f.average ? f.average.toFixed(1).replace('.', ',') : null },
                  { k: 'Frases', v: f.quotes.length ? String(f.quotes.length) : null },
                ]}
              />
            </Panel>
            {f.wanted.length > 0 && (
              <Panel title="Quero ler">
                <ul className="au-want">
                  {f.wanted.map((b) => (
                    <li key={b.id}>
                      <button type="button" onClick={() => openBook(b)}>
                        {b.title}
                      </button>
                    </li>
                  ))}
                </ul>
              </Panel>
            )}
            <Panel title="Parecidos">
              <div className="au-like">
                {close.map((x) => (
                  <span key={x.id}>
                    <button type="button" onClick={() => open('autor', x.id)}>
                      <Users aria-hidden /> {x.name}
                    </button>
                    <button type="button" aria-label={`Desligar ${x.name}`} title="Desligar" onClick={() => unlink(x)}>
                      <X aria-hidden />
                    </button>
                  </span>
                ))}
                {others.length > 0 ? (
                  <PillMenu label="Ligar autor parecido" value="" onChange={(v) => v && patch({ similarIds: [...a.similarIds, v] })} options={[{ value: '', label: '+ Ligar' }, ...others.map((x) => ({ value: x.id, label: x.name }))]} />
                ) : (
                  !close.length && <p className="item-empty">Cadastre outro autor para ligar aqui.</p>
                )}
              </div>
            </Panel>
          </>
        }
      />
      <AuthorDialog author={a} open={editing} onOpenChange={setEditing} />
    </ItemPage>
  )
}
