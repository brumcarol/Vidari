import { useState } from 'react'
import { Search } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { useCollection } from '@/data/hooks'
import { EmptyState, Button } from '@/design-system/components'
import type { Book, Review } from '@/domain/entities'
import { booksToReview } from '@/domain/books'
import { familyIds } from '@/domain/genres'
import { dayMonth, todayISO } from '@/lib/format'
import { PageHeader } from '../common/PageHeader'
import { FilterSelect, Poster, Stars, GenreFilter, genreFilterId, NO_GENRE, type GenreFilterValue } from '../watch/parts'
import { endedLabel } from '../watch/ReviewsPage'
import { ReviewWriter, type WriterTarget } from '../watch/ReviewWriter'

const EMPTY: never[] = []

/** Avaliações da Biblioteca: os livros lidos que faltam escrever e as escritas guiadas já feitas. */
export function BookReviewsPage() {
  const page = pageByKey('biblioteca-avaliacoes')!
  const today = todayISO()
  const books = useCollection('books').data ?? EMPTY
  const genres = useCollection('genres').data ?? EMPTY
  const rq = useCollection('reviews')
  const reviews = (rq.data ?? EMPTY).filter((r) => r.targetType === 'livro')
  const [stars, setStars] = useState('')
  const [year, setYear] = useState('')
  const [genreF, setGenreF] = useState<GenreFilterValue>(NO_GENRE)
  const genre = genreFilterId(genreF)
  const [search, setSearch] = useState('')
  const [writer, setWriter] = useState<WriterTarget | null>(null)

  const bookOf = (r: Review): Book | null => books.find((b) => b.id === r.targetId) ?? null
  const pending = booksToReview(books, reviews)
  const gIds = genre ? familyIds(genres, genre) : null
  const words = search.trim().toLowerCase()
  const written = reviews
    .filter((r) => r.status === 'feita')
    .filter((r) => !stars || (r.rating ?? 0) >= Number(stars))
    .filter((r) => !year || (r.finishedOn ?? r.updatedAt).startsWith(year))
    .filter((r) => !gIds || !!bookOf(r)?.genreIds.some((id) => gIds.has(id)))
    .filter((r) => !words || [bookOf(r)?.title ?? '', bookOf(r)?.author ?? '', ...Object.values(r.answers), ...Object.keys(r.answers), ...r.feelings].join(' ').toLowerCase().includes(words))
    .sort((a, b) => (b.finishedOn ?? b.updatedAt).localeCompare(a.finishedOn ?? a.updatedAt))
  const years = [...new Set(reviews.filter((r) => r.status === 'feita').map((r) => (r.finishedOn ?? r.updatedAt).slice(0, 4)))].sort().reverse()
  const open = (b: Book | null, r?: Review) => setWriter({ ref: { targetType: 'livro', targetId: b?.id ?? r!.targetId }, label: b?.title ?? 'Livro excluído', kindLabel: 'Livro', poster: b?.cover, finishedOn: b?.finishedOn ?? r?.finishedOn ?? null, ratingBookId: b?.id ?? null })

  return (
    <>
      <PageHeader page={page} />
      <div className="mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36">
        <div className="page-toolbar">
          <FilterSelect label="Nota" value={stars} onChange={setStars} options={[5, 4, 3, 2, 1].map((n) => ({ value: String(n), label: n === 5 ? '5 estrelas' : `${n} ou mais` }))} />
          {years.length > 0 && <FilterSelect label="Ano" value={year} onChange={setYear} options={years.map((y) => ({ value: y, label: y }))} />}
          <GenreFilter genres={genres} kind={'livro'} value={genreF} onChange={setGenreF} />
          <label className="inspo-search ml-auto">
            <Search className="h-4 w-4 text-muted" aria-hidden />
            <input type="search" aria-label="Buscar nas reviews" placeholder="Buscar nas reviews" value={search} onChange={(e) => setSearch(e.target.value)} />
          </label>
        </div>

        <div className="reviews-cols">
          <section className="card reviews-todo flex flex-col gap-2" aria-label="Para escrever">
            <span className="lab lab-strong">Para escrever · {pending.length}</span>
            {pending.length === 0 && <p className="m-0 text-sm text-muted">Nada pendente. Quando você marcar um livro como Lido, ele aparece aqui pedindo a avaliação.</p>}
            {pending.map((p) => (
              <div key={p.book.id} className="review-row is-white">
                <Poster src={p.book.cover} title={p.book.title} className="poster-xs" />
                <div className="flex min-w-0 flex-1 flex-col">
                  <b className="truncate text-sm">{p.book.title}</b>
                  <span className="text-xs text-muted">{['Livro', p.draft ? 'começada' : endedLabel(p.date, today)].filter(Boolean).join(' · ')}</span>
                </div>
                <Button size="sm" onClick={() => open(p.book)}>
                  {p.draft ? 'Continuar' : 'Escrever'}
                </Button>
              </div>
            ))}
          </section>

          <section className="card flex flex-col gap-2" aria-label="Escritas">
            <span className="lab">Escritas · {written.length}</span>
            {rq.isLoading ? (
              <p className="m-0 text-sm text-muted">Carregando…</p>
            ) : written.length === 0 ? (
              <EmptyState title={reviews.some((r) => r.status === 'feita') ? 'Nada com este filtro' : 'Nenhuma avaliação escrita ainda'}>
                <p className="m-0">As avaliações concluídas aparecem aqui, da mais nova para a mais antiga.</p>
              </EmptyState>
            ) : (
              written.map((r) => {
                const b = bookOf(r)
                return (
                  <button key={r.id} type="button" className="review-row" onClick={() => open(b, r)}>
                    <Poster src={b?.cover} title={b?.title ?? 'Livro'} className="poster-xs" />
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5 text-left">
                      <span className="truncate text-sm">
                        <b>{b?.title ?? 'Livro excluído'}</b>
                        {b?.author && <span className="text-xs text-muted"> · {b.author}</span>}
                      </span>
                      <Stars value={r.rating} className="stars-sm" />
                      {r.answers.frase && <span className="truncate text-xs text-muted">“{r.answers.frase}”</span>}
                    </span>
                    <span className="text-xs text-muted">{dayMonth(r.finishedOn ?? r.updatedAt.slice(0, 10))}</span>
                  </button>
                )
              })
            )}
          </section>
        </div>
      </div>
      <ReviewWriter target={writer} onClose={() => setWriter(null)} />
    </>
  )
}
