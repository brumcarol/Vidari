import { useState } from 'react'
import { ArrowLeft, Pencil } from 'lucide-react'
import { Button, Dialog, EmptyState, TextArea, TextField } from '@/design-system/components'
import { useCollection, useUpdate } from '@/data/hooks'
import type { Book, Saga } from '@/domain/entities'
import { BOOK_MEDIA_LABELS, BOOK_STATUS_LABELS, readingPct, SHELF_POSE_LABELS } from '@/domain/books'
import { genrePair } from '@/domain/genres'
import { findReview } from '@/domain/watch'
import { dayMonth } from '@/lib/format'
import { cn } from '@/lib/cn'
import { ReviewView } from '../watch/ReviewView'
import { ReviewWriter, type WriterTarget } from '../watch/ReviewWriter'
import { ReviewMini } from '../reviews/ReviewMini'
import { cleanLinks, LinkListField, type NamedLink } from '../common/LinkListField'
import { HardBook } from './HardBook'
import { sagaBooks, sagaStats } from '@/domain/sagas'

const fmt = (n: number) => n.toLocaleString('pt-BR')

/**
 * A página da saga (versão 1, aprovada em 09/12): o nome, as informações, o progresso e a sinopse em cima,
 * com o livro escolhido grande; a avaliação da saga em pequeno; os livros de capa dura (tocar troca o livro);
 * e, do lado, o livro escolhido: progresso, avaliação, informações, sinopse e links.
 */
export function SagaPage({ sagaId, picked, onPick, onBack, onOpenBook }: { sagaId: string; picked?: string; onPick: (bookId: string) => void; onBack: () => void; onOpenBook: (id: string) => void }) {
  const sq = useCollection('sagas')
  const saga = (sq.data ?? []).find((x) => x.id === sagaId) ?? null
  const all = useCollection('books').data ?? []
  const genres = useCollection('genres').data ?? []
  const reviews = useCollection('reviews').data ?? []
  const [writer, setWriter] = useState<WriterTarget | null>(null)
  const [editing, setEditing] = useState(false)
  const [full, setFull] = useState(false)
  if (!saga)
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <div className="card">
          <EmptyState title={sq.isLoading ? 'Carregando…' : 'Esta saga não existe mais'}>
            <Button className="mt-3" onClick={onBack}>
              Voltar
            </Button>
          </EmptyState>
        </div>
      </div>
    )
  const books = sagaBooks(all, saga.id)
  const st = sagaStats(books, genres)
  const book = books.find((b) => b.id === picked) ?? books.find((b) => b.status === 'lendo') ?? books[0] ?? null
  const idx = book ? books.indexOf(book) : -1
  const sagaReview = findReview(reviews, { targetType: 'saga', targetId: saga.id })
  const author = saga.author ?? books.find((b) => b.author)?.author ?? null
  const writeSaga = () => setWriter({ ref: { targetType: 'saga', targetId: saga.id }, label: saga.name, kindLabel: 'Saga', poster: books[0]?.cover ?? null, finishedOn: books.at(-1)?.finishedOn ?? null })
  const showFull = () => {
    setFull(true)
    requestAnimationFrame(() => document.getElementById('saga-full')?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }
  return (
    <article className="saga-page" aria-label={`Saga: ${saga.name}`}>
      <div className="saga-main">
        <button type="button" className="item-back" onClick={onBack}>
          <ArrowLeft aria-hidden /> Livros
        </button>
        <div className="saga-top">
          <div className="flex min-w-0 flex-col gap-2">
            <span className="saga-kick">
              Saga · {books.length} {books.length === 1 ? 'livro' : 'livros'} · {st.read} {st.read === 1 ? 'lido' : 'lidos'}
            </span>
            <h1 className="saga-title">{saga.name}</h1>
            <div className="saga-caps">
              {author && <span>{author.split(',')[0]}</span>}
              {st.genre && <span>{st.genre}</span>}
              {st.years && <span>{st.years}</span>}
              {st.pages > 0 && <span>{fmt(st.pages)} páginas</span>}
            </div>
            {books.length > 0 && (
              <div className="saga-prog">
                <span className="goal-bar" style={{ '--p': 'var(--v-brand)' } as React.CSSProperties} aria-hidden>
                  <i style={{ width: `${st.pages ? (st.pagesRead / st.pages) * 100 : (st.read / books.length) * 100}%` }} />
                </span>
                <span className="text-xs text-muted">
                  {st.read} de {books.length} {books.length === 1 ? 'livro lido' : 'livros lidos'}
                  {st.pages ? ` · ${fmt(st.pagesRead)} de ${fmt(st.pages)} páginas` : ''}
                </span>
              </div>
            )}
            {saga.synopsis ? <p className="saga-syn">{saga.synopsis}</p> : <p className="item-empty">Sem sinopse da saga. Toque em Editar a saga para escrever.</p>}
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" variant="secondary" onClick={() => setEditing(true)}>
                <Pencil /> Editar a saga
              </Button>
              {saga.links.map((l, i) => (
                <a key={i} className="saga-link" href={l.url} target="_blank" rel="noopener noreferrer">
                  {l.label} ↗
                </a>
              ))}
            </div>
          </div>
          {book && (
            <div className="saga-big">
              <HardBook book={book} color={genrePair(genres, book.genreIds).genre?.color} />
            </div>
          )}
        </div>

        <ReviewMini review={sagaReview} title="Minha avaliação da saga" onAll={sagaReview ? showFull : undefined} onWrite={writeSaga} />

        <section aria-label="Os livros da saga" className="flex flex-col gap-1">
          <div className="saga-sec">
            <h2>Os livros da saga</h2>
            {books.length > 1 && <span>toque para ver</span>}
          </div>
          {books.length === 0 ? (
            <p className="item-empty">Nenhum livro nesta saga ainda. No Editar de um livro, escolha esta saga no campo Saga.</p>
          ) : (
            <div className="saga-vols" role="group" aria-label="Escolher o livro">
              {books.map((b, i) => (
                <button key={b.id} type="button" className="saga-vol" aria-pressed={b.id === book?.id} onClick={() => onPick(b.id)} aria-label={`Livro ${i + 1}: ${b.title}`}>
                  <HardBook book={b} color={genrePair(genres, b.genreIds).genre?.color} />
                  <b>{b.title}</b>
                  <small>
                    Livro {b.seriesOrder ?? i + 1} · {BOOK_STATUS_LABELS[b.status]}
                  </small>
                </button>
              ))}
            </div>
          )}
        </section>

        {full && sagaReview && (
          <div id="saga-full">
            <ReviewView type="saga" review={sagaReview} heading="Review da saga" empty="" onWrite={writeSaga} />
          </div>
        )}
      </div>

      {book && <BookSide book={book} n={idx + 1} total={books.length} onOpen={() => onOpenBook(book.id)} onWrite={setWriter} />}

      <SagaDialog saga={saga} books={books} open={editing} onOpenChange={setEditing} />
      <ReviewWriter target={writer} onClose={() => setWriter(null)} />
    </article>
  )
}

/** O lado direito: o livro escolhido. */
function BookSide({ book, n, total, onOpen, onWrite }: { book: Book; n: number; total: number; onOpen: () => void; onWrite: (t: WriterTarget) => void }) {
  const genres = useCollection('genres').data ?? []
  const reviews = useCollection('reviews').data ?? []
  const { genre, sub } = genrePair(genres, book.genreIds)
  const review = findReview(reviews, { targetType: 'livro', targetId: book.id })
  const pct = readingPct(book) ?? (book.status === 'lido' ? 100 : 0)
  const read = book.status === 'lido' ? (book.pages ?? 0) : (book.currentPage ?? 0)
  const write = () => onWrite({ ref: { targetType: 'livro', targetId: book.id }, label: book.title, kindLabel: 'Livro', poster: book.cover, finishedOn: book.finishedOn, ratingBookId: book.id })
  const times = (book.readLog ?? []).length
  const info = [
    { k: 'Gênero', v: [genre?.name, sub?.name].filter(Boolean).join(' › ') || '—' },
    { k: 'Editora', v: book.publisher ?? '—' },
    { k: 'Formato', v: [book.bookFormat ? BOOK_MEDIA_LABELS[book.bookFormat] : null, book.coverType === 'capa_dura' ? 'capa dura' : book.coverType === 'brochura' ? 'brochura' : null].filter(Boolean).join(', ') || '—' },
    { k: 'Idioma', v: book.language ?? '—' },
    { k: 'Leitura', v: book.startedOn && book.finishedOn ? `${dayMonth(book.startedOn)} a ${dayMonth(book.finishedOn)}` : book.startedOn ? `desde ${dayMonth(book.startedOn)}` : '—' },
    { k: 'Releituras', v: times > 1 ? `${times - 1} ${times - 1 === 1 ? 'vez' : 'vezes'}` : 'nenhuma' },
    { k: 'Onde comprei', v: book.boughtAt ?? '—' },
    { k: 'Emprestado', v: book.lentTo ? `para ${book.lentTo}` : '—' },
    { k: 'Na estante', v: SHELF_POSE_LABELS[book.shelfPose] },
    { k: 'Citações salvas', v: String(book.quotes.length) },
  ]
  return (
    <aside className="saga-side" aria-label="O livro escolhido">
      <span className="saga-kick">
        Livro {book.seriesOrder ?? n} de {total}
      </span>
      <h2 className="saga-side-title">
        <button type="button" onClick={onOpen}>
          {book.title}
        </button>
      </h2>
      <div className="saga-caps">
        <span>{BOOK_STATUS_LABELS[book.status]}</span>
        {book.year && <span>{book.year}</span>}
      </div>
      {book.pages ? (
        <div className="flex flex-col gap-1">
          <p className="saga-pg">
            <b>{fmt(read)}</b> / {fmt(book.pages)} páginas · {pct}%
          </p>
          <span className="goal-bar" style={{ '--p': 'var(--v-brand)' } as React.CSSProperties} aria-hidden>
            <i style={{ width: `${pct}%` }} />
          </span>
        </div>
      ) : null}
      <ReviewMini review={review} onAll={review ? onOpen : undefined} onWrite={write} notYet={!review && book.status !== 'lido' && 'A avaliação abre quando você terminar o livro.'} />
      <h3 className="saga-side-h">Informações</h3>
      <dl className="saga-info">
        {info.map((r) => (
          <div key={r.k}>
            <dt>{r.k}</dt>
            <dd>{r.v}</dd>
          </div>
        ))}
      </dl>
      <h3 className="saga-side-h">Sinopse</h3>
      {book.synopsis ? <p className="saga-side-syn">{book.synopsis}</p> : <p className="item-empty">Sem sinopse.</p>}
      <h3 className="saga-side-h">Links</h3>
      <div className={cn('bk-links')}>
        {(book.links ?? []).map((l, i) => (
          <a key={i} href={l.url} target="_blank" rel="noopener noreferrer">
            {l.label} ↗
          </a>
        ))}
        <button type="button" className="bk-link-btn" onClick={onOpen}>
          Abrir a página do livro ›
        </button>
      </div>
    </aside>
  )
}

/** Editar a saga: nome, autora, sinopse e links. Mudar o nome muda também nos livros. */
function SagaDialog({ saga, books, open, onOpenChange }: { saga: Saga; books: Book[]; open: boolean; onOpenChange: (o: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="Editar a saga" eyebrow="Biblioteca › Saga">
      {open && <SagaForm saga={saga} books={books} onDone={() => onOpenChange(false)} />}
    </Dialog>
  )
}

function SagaForm({ saga, books, onDone }: { saga: Saga; books: Book[]; onDone: () => void }) {
  const update = useUpdate('sagas')
  const updateBook = useUpdate('books')
  const [name, setName] = useState(saga.name)
  const [author, setAuthor] = useState(saga.author ?? '')
  const [synopsis, setSynopsis] = useState(saga.synopsis ?? '')
  const [links, setLinks] = useState<NamedLink[]>(saga.links)
  const [error, setError] = useState<string | null>(null)
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const n = name.trim().replace(/\s+/g, ' ')
    if (!n) return setError('Dê o nome da saga.')
    const ln = cleanLinks(links)
    if (ln.error) return setError(ln.error)
    update.mutate({ id: saga.id, patch: { name: n.slice(0, 200), author: author.trim() || null, synopsis: synopsis.trim() || null, links: ln.links } })
    if (n !== saga.name) for (const b of books) updateBook.mutate({ id: b.id, patch: { seriesName: n.slice(0, 200) } })
    onDone()
  }
  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <TextField label="Nome da saga" value={name} onChange={(e) => setName(e.target.value)} maxLength={200} required />
      <TextField label="Autora ou autor" value={author} onChange={(e) => setAuthor(e.target.value)} maxLength={300} />
      <TextArea label="Sinopse da saga" value={synopsis} onChange={(e) => setSynopsis(e.target.value)} maxLength={6000} />
      <LinkListField label="Links (Goodreads, Skoob…)" value={links} onChange={setLinks} />
      {error && (
        <p role="alert" className="m-0 text-sm text-[color:var(--v-status-atrasado)]">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button variant="secondary" onClick={onDone}>
          Cancelar
        </Button>
        <Button type="submit">Salvar</Button>
      </div>
    </form>
  )
}
