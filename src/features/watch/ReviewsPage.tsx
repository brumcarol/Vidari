import { useState } from 'react'
import { Search } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { useCollection } from '@/data/hooks'
import { Button, EmptyState } from '@/design-system/components'
import type { Review, Title } from '@/domain/entities'
import { familyIds } from '@/domain/genres'
import { reviewLabel, toWrite, type ToWrite } from '@/domain/watch'
import { dayMonth, todayISO, addDaysISO } from '@/lib/format'
import { PageHeader } from '../common/PageHeader'
import { FilterSelect, Poster, Stars, GenreFilter, genreFilterId, NO_GENRE, type GenreFilterValue } from './parts'
import { ReviewWriter, type WriterTarget } from './ReviewWriter'

type Kind = 'tudo' | 'filme' | 'serie'
const EMPTY: never[] = []
const KIND_OF: Record<Review['targetType'], Exclude<Kind, 'tudo'> | null> = { filme: 'filme', franquia: 'filme', serie: 'serie', temporada: 'serie', episodio: 'serie', livro: null, lugar: null }

/** "terminou ontem", "terminou há 3 dias", "terminou em 2/11". */
export function endedLabel(date: string | null, today: string) {
  if (!date) return ''
  if (date === today) return 'terminou hoje'
  if (date === addDaysISO(today, -1)) return 'terminou ontem'
  for (let d = 2; d <= 6; d++) if (date === addDaysISO(today, -d)) return `terminou há ${d} dias`
  return `terminou em ${dayMonth(date)}`
}

/** Avaliações de Assistir: o que falta escrever e o que já foi escrito (filmes, séries, temporadas, episódios e franquias). */
export function ReviewsPage() {
  const page = pageByKey('assistir-avaliacoes')!
  const today = todayISO()
  const titles = useCollection('titles').data ?? EMPTY
  const franchises = useCollection('franchises').data ?? EMPTY
  const genres = useCollection('genres').data ?? EMPTY
  const rq = useCollection('reviews')
  const reviews = (rq.data ?? EMPTY).filter((r) => r.targetType !== 'livro')
  const [kind, setKind] = useState<Kind>('tudo')
  const [stars, setStars] = useState('')
  const [year, setYear] = useState('')
  const [genreF, setGenreF] = useState<GenreFilterValue>(NO_GENRE)
  const genre = genreFilterId(genreF)
  const [search, setSearch] = useState('')
  const [writer, setWriter] = useState<WriterTarget | null>(null)

  const titleOf = (r: Pick<Review, 'targetType' | 'targetId'>): Title | null => (r.targetType === 'franquia' ? null : (titles.find((t) => t.id === r.targetId) ?? null))
  const pending = toWrite(titles, franchises, reviews, kind === 'tudo' ? undefined : kind)
  const gIds = genre ? familyIds(genres, genre) : null
  const inGenre = (r: Review) => {
    if (!gIds) return true
    const ts = r.targetType === 'franquia' ? titles.filter((t) => t.franchiseId === r.targetId) : [titleOf(r)].filter((t): t is Title => !!t)
    return ts.some((t) => t.genreIds.some((id) => gIds.has(id)))
  }
  const words = search.trim().toLowerCase()
  const written = reviews
    .filter((r) => r.status === 'feita')
    .filter((r) => kind === 'tudo' || KIND_OF[r.targetType] === kind)
    .filter((r) => !stars || (r.rating ?? 0) >= Number(stars))
    .filter((r) => !year || (r.finishedOn ?? r.updatedAt).startsWith(year))
    .filter(inGenre)
    .filter((r) => !words || [reviewLabel(r, titles, franchises).label, ...Object.values(r.answers), ...Object.keys(r.answers), ...r.feelings].join(' ').toLowerCase().includes(words))
    .sort((a, b) => (b.finishedOn ?? b.updatedAt).localeCompare(a.finishedOn ?? a.updatedAt))
  const years = [...new Set(reviews.filter((r) => r.status === 'feita').map((r) => (r.finishedOn ?? r.updatedAt).slice(0, 4)))].sort().reverse()

  const openPending = (p: ToWrite) => {
    const t = 'kind' in p.source ? p.source : null
    setWriter({ ref: p.ref, label: p.label, kindLabel: p.kindLabel, poster: t?.poster ?? titles.find((x) => x.franchiseId === p.source.id)?.poster, finishedOn: p.date, ratingTitleId: p.ref.targetType === 'filme' || p.ref.targetType === 'serie' ? p.ref.targetId : null })
  }
  const openWritten = (r: Review) => {
    const info = reviewLabel(r, titles, franchises)
    const t = titleOf(r)
    setWriter({ ref: { targetType: r.targetType, targetId: r.targetId, season: r.season ?? null, episode: r.episode ?? null }, label: info.label, kindLabel: info.kind, poster: t?.poster ?? titles.find((x) => x.franchiseId === r.targetId)?.poster, finishedOn: r.finishedOn, ratingTitleId: r.targetType === 'filme' || r.targetType === 'serie' ? r.targetId : null })
  }
  const posterOf = (src: Title | null, fallbackId: string) => src?.poster ?? titles.find((x) => x.franchiseId === fallbackId)?.poster

  return (
    <>
      <PageHeader page={page} />
      <div className="mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36">
        <div className="page-toolbar">
          <div className="view-tabs" role="tablist" aria-label="Tipo">
            {(['tudo', 'filme', 'serie'] as const).map((k) => (
              <button key={k} type="button" role="tab" aria-selected={kind === k} className="view-tab" onClick={() => setKind(k)}>
                {{ tudo: 'Tudo', filme: 'Filmes', serie: 'Séries' }[k]}
              </button>
            ))}
          </div>
          <FilterSelect label="Nota" value={stars} onChange={setStars} options={[5, 4, 3, 2, 1].map((n) => ({ value: String(n), label: n === 5 ? '5 estrelas' : `${n} ou mais` }))} />
          {years.length > 0 && <FilterSelect label="Ano" value={year} onChange={setYear} options={years.map((y) => ({ value: y, label: y }))} />}
          <GenreFilter genres={genres} kind={['filme', 'serie']} value={genreF} onChange={setGenreF} />
          <label className="inspo-search ml-auto">
            <Search className="h-4 w-4 text-muted" aria-hidden />
            <input type="search" aria-label="Buscar nas reviews" placeholder="Buscar nas reviews" value={search} onChange={(e) => setSearch(e.target.value)} />
          </label>
        </div>

        <div className="reviews-cols">
          <section className="card reviews-todo flex flex-col gap-2" aria-label="Para escrever">
            <span className="lab lab-strong">Para escrever · {pending.length}</span>
            {pending.length === 0 && <p className="m-0 text-sm text-muted">Nada pendente. Quando você marcar um filme, uma série, uma temporada ou uma franquia inteira como terminada, ela aparece aqui pedindo a avaliação.</p>}
            {pending.map((p) => (
              <div key={JSON.stringify(p.ref)} className="review-row is-white">
                <Poster src={'kind' in p.source ? p.source.poster : posterOf(null, p.source.id)} title={p.label} className="poster-xs" />
                <div className="flex min-w-0 flex-1 flex-col">
                  <b className="truncate text-sm">{p.label}</b>
                  <span className="text-xs text-muted">{[p.kindLabel, p.draft ? 'começada' : endedLabel(p.date, today)].filter(Boolean).join(' · ')}</span>
                </div>
                <Button size="sm" onClick={() => openPending(p)}>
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
                const info = reviewLabel(r, titles, franchises)
                const t = titleOf(r)
                return (
                  <button key={r.id} type="button" className="review-row" onClick={() => openWritten(r)}>
                    <Poster src={posterOf(t, r.targetId)} title={info.label} className="poster-xs" />
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5 text-left">
                      <span className="truncate text-sm">
                        <b>{info.label}</b> <span className="text-xs text-muted">· {info.kind}</span>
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
