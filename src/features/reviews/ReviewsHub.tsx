import { HUB_DEFAULT_COLORS, PartsHub } from '../common/SubpageHub'
import { useState } from 'react'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { ForeignView } from '../catalog/ForeignView'
import { NO_DATES } from '../catalog/adapters'
import type { GItem } from '../catalog/ItemViews'
import { allViewOptions, type AnyView } from '../catalog/options'
import { usePageViews, ViewsMenu, ViewTabs } from '../common/PageViews'
import { useCollection, useUpdate } from '@/data/hooks'
import { Button, EmptyState, PillGroup } from '@/design-system/components'
import type { Book, Place, Review, Title } from '@/domain/entities'
import { booksToReview } from '@/domain/books'
import { familyIds } from '@/domain/genres'
import { reviewLabel, toWrite } from '@/domain/watch'
import { addDaysISO, dayMonth, todayISO } from '@/lib/format'
import { FilterSelect, Poster, Stars, GenreFilter, genreFilterId, NO_GENRE, type GenreFilterValue } from '../watch/parts'
import { ReviewWriter, type WriterTarget } from '../watch/ReviewWriter'
import { deepText, matchesQuery } from '@/lib/search'
import { EditPencil } from '../common/EditPencil'
import { NotionTable, textCol, type NotionSettings } from '../common/NotionTable'
import { FavFilter } from '../common/FavFilter'
import { SearchBox } from '../common/SearchBox'
import { pageByKey } from '@/config/navigation'
import { PageHeader } from '../common/PageHeader'
import { ListStyleSwitch, listStyleOf } from '../common/ListStyle'

export type ReviewSearch = { aba?: 'escritas' | 'escrever' }
export const validateReviewSearch = (s: Record<string, unknown>): ReviewSearch => ({ aba: s.aba === 'escrever' ? 'escrever' : s.aba === 'escritas' ? 'escritas' : undefined })
/** Escritas e Para escrever: subpáginas na Avaliações geral (no menu) e abas no topo nas outras. */
export const REVIEW_SUBPAGES = [
  { aba: 'escritas', label: 'Escritas' },
  { aba: 'escrever', label: 'Para escrever' },
] as const

/** Os tipos de avaliação que uma página de Avaliações mostra. */
export type HubKind = 'filme' | 'serie' | 'livro' | 'lugar'
const KIND_LABELS: Record<HubKind, string> = { filme: 'Filmes', serie: 'Séries', livro: 'Livros', lugar: 'Lugares' }
const KIND_OF: Record<Review['targetType'], HubKind> = { filme: 'filme', franquia: 'filme', serie: 'serie', temporada: 'serie', episodio: 'serie', livro: 'livro', lugar: 'lugar' }
const EMPTY: never[] = []
const IDS = ['list', 'table', 'posters', 'cards'] as const
type RView = (typeof IDS)[number] | AnyView
const OPTIONS = allViewOptions(IDS, {}, { cards: 'Cartões' })
const DEFAULTS: RView[] = ['list', 'table', 'posters', 'cards']
const isOwn = (v: RView) => (IDS as readonly string[]).includes(v)

/** "terminou ontem", "terminou há 3 dias", "terminou em 2/11". */
export function endedLabel(date: string | null, today: string, verb = 'terminou') {
  if (!date) return ''
  if (date === today) return `${verb} hoje`
  if (date === addDaysISO(today, -1)) return `${verb} ontem`
  for (let d = 2; d <= 6; d++) if (date === addDaysISO(today, -d)) return `${verb} há ${d} dias`
  return `${verb} em ${dayMonth(date)}`
}

interface Item {
  key: string
  kind: HubKind
  label: string
  sub: string
  poster: string | null | undefined
  date: string | null
  draft: boolean
  target: WriterTarget
}
interface Done extends Item {
  review: Review
  genreIds: string[]
  words: string
}

/** O alvo da escrita guiada de um lugar do Explorar (a nota vai também para o lugar). */
export function placeTarget(p: Place, updatePlace: (id: string, rating: number | null) => void): WriterTarget {
  return { ref: { targetType: 'lugar', targetId: p.id }, label: p.name, kindLabel: 'Lugar', poster: p.photo, finishedOn: p.visitedOn ?? null, onSaved: (d, status) => status === 'feita' && updatePlace(p.id, d.rating ?? null) }
}

/**
 * Página de Avaliações (Assistir, Biblioteca, Explorar e a geral da Organização):
 * abas "Escritas" e "Para escrever" no topo; filtros de tipo, gênero, nota, ano e busca; as escritas em lista, tabela, pôsteres ou cartões.
 */
export function ReviewsHub({ scope, emptyPending, withSummary = false }: { scope: HubKind[]; emptyPending: string; withSummary?: boolean }) {
  const today = todayISO()
  const titles = useCollection('titles').data ?? EMPTY
  const franchises = useCollection('franchises').data ?? EMPTY
  const books = useCollection('books').data ?? EMPTY
  const places = useCollection('places').data ?? EMPTY
  const genres = useCollection('genres').data ?? EMPTY
  const rq = useCollection('reviews')
  const updatePlace = useUpdate('places')
  const all = (rq.data ?? EMPTY).filter((r) => scope.includes(KIND_OF[r.targetType]))
  const navigate = useNavigate()
  const rs = useSearch({ strict: false }) as ReviewSearch
  // só a Avaliações geral tem resumo e subpáginas; nas outras, Escritas e Para escrever são abas dentro da página (07/12)
  const tab = rs.aba ?? (withSummary ? 'resumo' : 'escritas')
  const setTab = (aba: 'escrever' | 'escritas') => void navigate({ to: '.', search: withSummary || aba !== 'escritas' ? { aba } : {} } as never)
  const views = usePageViews(`avaliacoes-${scope.join('-')}`, 'reviews', OPTIONS, DEFAULTS)
  const [picked, setPicked] = useState<RView | null>(null)
  const view: RView = picked && views.enabled.includes(picked) ? picked : (views.enabled[0] ?? 'list')
  const [kind, setKind] = useState<HubKind | ''>('')
  const [stars, setStars] = useState('')
  const [year, setYear] = useState('')
  const [onlyFav, setOnlyFav] = useState(false)
  const [when, setWhen] = useState('')
  const [genreF, setGenreF] = useState<GenreFilterValue>(NO_GENRE)
  const [search, setSearch] = useState('')
  const [writer, setWriter] = useState<WriterTarget | null>(null)
  /** Avaliação pronta: abre a página da coisa, na avaliação (temporada, episódio e franquia abrem para editar). */
  const read = (t: WriterTarget) => {
    const { targetType: k, targetId: id } = t.ref
    if (k === 'filme' || k === 'serie') return void navigate({ to: k === 'filme' ? '/assistir/filmes' : '/assistir/series', search: { t: id } } as never)
    if (k === 'livro') return void navigate({ to: '/biblioteca/livros', search: { b: id } } as never)
    if (k === 'lugar') return void navigate({ to: '/ver/$tipo/$id', params: { tipo: 'lugar', id }, search: { aba: 'avaliacao' } } as never)
    setWriter(t)
  }
  const savePlaceRating = (id: string, rating: number | null) => updatePlace.mutate({ id, patch: { rating } })

  const titleOf = (r: Pick<Review, 'targetType' | 'targetId'>): Title | null => (r.targetType === 'franquia' ? null : (titles.find((t) => t.id === r.targetId) ?? null))
  const franchisePoster = (id: string) => titles.find((x) => x.franchiseId === id)?.poster
  const bookOf = (id: string): Book | null => books.find((b) => b.id === id) ?? null
  const placeOf = (id: string): Place | null => places.find((p) => p.id === id) ?? null

  /* ---------- para escrever ---------- */
  const pending: Item[] = []
  for (const k of ['filme', 'serie'] as const)
    if (scope.includes(k))
      for (const p of toWrite(titles, franchises, all, k)) {
        const t = 'kind' in p.source ? p.source : null
        pending.push({ key: JSON.stringify(p.ref), kind: k, label: p.label, sub: p.kindLabel, poster: t?.poster ?? franchisePoster(p.source.id), date: p.date, draft: p.draft, target: { ref: p.ref, label: p.label, kindLabel: p.kindLabel, poster: t?.poster ?? franchisePoster(p.source.id), finishedOn: p.date, ratingTitleId: p.ref.targetType === 'filme' || p.ref.targetType === 'serie' ? p.ref.targetId : null } })
      }
  if (scope.includes('livro'))
    for (const p of booksToReview(books, all))
      pending.push({ key: `livro:${p.book.id}`, kind: 'livro', label: p.book.title, sub: 'Livro', poster: p.book.cover, date: p.date, draft: p.draft, target: { ref: { targetType: 'livro', targetId: p.book.id }, label: p.book.title, kindLabel: 'Livro', poster: p.book.cover, finishedOn: p.book.finishedOn ?? null, ratingBookId: p.book.id } })
  if (scope.includes('lugar'))
    for (const p of places) {
      if (p.status !== 'visitado') continue
      const r = all.find((x) => x.targetType === 'lugar' && x.targetId === p.id)
      if (r?.status === 'feita') continue
      pending.push({ key: `lugar:${p.id}`, kind: 'lugar', label: p.name, sub: p.kind || 'Lugar', poster: p.photo, date: p.visitedOn ?? null, draft: r?.status === 'rascunho', target: placeTarget(p, savePlaceRating) })
    }
  pending.sort((a, b) => Number(b.draft) - Number(a.draft) || (b.date ?? '').localeCompare(a.date ?? ''))

  /* ---------- escritas ---------- */
  const done: Done[] = all
    .filter((r) => r.status === 'feita')
    .map((r): Done => {
      const k = KIND_OF[r.targetType]
      const date = r.finishedOn ?? r.updatedAt.slice(0, 10)
      const base = { review: r, kind: k, date, draft: false, key: r.id }
      const words = [deepText(r), ...Object.keys(r.answers)]
      if (k === 'livro') {
        const b = bookOf(r.targetId)
        const label = b?.title ?? 'Livro excluído'
        return { ...base, label, sub: b?.author ? `livro · ${b.author}` : 'livro', poster: b?.cover, genreIds: b?.genreIds ?? [], words: [label, deepText(b), ...words].join(' '), target: { ref: { targetType: 'livro', targetId: r.targetId }, label, kindLabel: 'Livro', poster: b?.cover, finishedOn: b?.finishedOn ?? r.finishedOn ?? null, ratingBookId: b?.id ?? null } }
      }
      if (k === 'lugar') {
        const p = placeOf(r.targetId)
        const label = p?.name ?? 'Lugar excluído'
        const target: WriterTarget = p ? placeTarget(p, savePlaceRating) : { ref: { targetType: 'lugar', targetId: r.targetId }, label, kindLabel: 'Lugar', finishedOn: r.finishedOn }
        return { ...base, label, sub: [p?.kind || 'lugar', p?.city].filter(Boolean).join(' · '), poster: p?.photo, genreIds: [], words: [label, deepText(p), ...words].join(' '), target }
      }
      const info = reviewLabel(r, titles, franchises)
      const t = titleOf(r)
      const ts = r.targetType === 'franquia' ? titles.filter((x) => x.franchiseId === r.targetId) : t ? [t] : []
      const poster = t?.poster ?? franchisePoster(r.targetId)
      return {
        ...base,
        label: info.label,
        sub: info.kind,
        poster,
        genreIds: ts.flatMap((x) => x.genreIds),
        words: [info.label, ...ts.map((x) => deepText(x)), ...words].join(' '),
        target: { ref: { targetType: r.targetType, targetId: r.targetId, season: r.season ?? null, episode: r.episode ?? null }, label: info.label, kindLabel: info.kind, poster, finishedOn: r.finishedOn, ratingTitleId: r.targetType === 'filme' || r.targetType === 'serie' ? r.targetId : null },
      }
    })

  // ★ Favoritas: o filme, a série ou o livro marcado com a estrelinha
  const favOf = (d: Done) => (d.kind === 'livro' ? !!bookOf(d.review.targetId)?.favorite : d.kind === 'lugar' ? false : !!titles.find((x) => x.id === d.review.targetId)?.favorite)
  // a página geral (todos os tipos) não tem gênero nem ano: não valem para tudo
  const general = scope.length > 2
  const genre = genreFilterId(genreF)
  const gIds = genre ? familyIds(genres, genre) : null
  const pendingShown = pending.filter((p) => (!kind || p.kind === kind) && matchesQuery(`${p.label} ${p.sub}`, search))
  const doneShown = done
    .filter((d) => !kind || d.kind === kind)
    .filter((d) => !stars || (d.review.rating ?? 0) >= Number(stars))
    .filter((d) => !year || (d.date ?? '').startsWith(year))
    .filter((d) => !onlyFav || favOf(d))
    .filter((d) => !when || (d.date ?? '').startsWith(when === 'mes' ? today.slice(0, 7) : today.slice(0, 4)))
    .filter((d) => !gIds || d.genreIds.some((id) => gIds.has(id)))
    .filter((d) => matchesQuery(d.words, search))
    .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''))
  const years = [...new Set(done.map((d) => (d.date ?? '').slice(0, 4)).filter(Boolean))].sort().reverse()
  const mediaKinds = scope.filter((k): k is 'filme' | 'serie' | 'livro' => k !== 'lugar')
  const showGenre = mediaKinds.length > 0 && kind !== 'lugar'
  const verb = (k: HubKind) => (k === 'lugar' ? 'foi' : 'terminou')
  const KIND_COLOR: Record<HubKind, string> = { filme: 'var(--v-brand)', serie: 'var(--v-status-em-andamento)', livro: 'var(--v-status-concluido)', lugar: 'var(--v-status-pendente)' }
  const gItemOf = (d: Done): GItem => ({
    key: d.key,
    props: { scope: 'avaliacao', id: d.key },
    title: d.label,
    color: KIND_COLOR[d.kind],
    image: d.poster ?? null,
    status: d.review.rating ? { label: '★'.repeat(Math.round(d.review.rating)) } : null,
    facts: [{ label: 'Tipo', value: d.sub }, ...(d.date ? [{ label: 'Quando', value: dayMonth(d.date) }] : [])],
    group: { key: d.kind, label: KIND_LABELS[d.kind], color: KIND_COLOR[d.kind] },
    onOpen: () => read(d.target),
  })

  const reviewSheet = (layout: 'table' | 'list', stored: NotionSettings | undefined, onStore: (s: NotionSettings) => void) => (
    <NotionTable
      props="avaliacao"
      label="Escritas"
      layout={layout}
      stored={stored}
      onStore={onStore}
      rows={doneShown}
      rowKey={(d) => d.key}
      searchText={(d) => `${d.label} ${d.sub} ${d.review.answers.frase ?? ''}`}
      countLabel={(n) => (n === 1 ? '1 avaliação' : `${n} avaliações`)}
      columns={[
        textCol<Done>('title', 'Título', (d) => d.label, {
          fixed: true,
          group: undefined,
          filter: undefined,
          cell: (d) => (
            <span className="flex items-center gap-1.5">
              <button type="button" className="rv-open" onClick={() => read(d.target)}>
                <Poster src={d.poster} title={d.label} className="poster-xs" />
                <b>{d.label}</b>
              </button>
              <EditPencil title={d.label} onClick={() => setWriter(d.target)} />
            </span>
          ),
        }),
        textCol<Done>('sub', 'Tipo', (d) => d.sub, { cell: (d) => <span className="text-muted">{d.sub}</span> }),
        textCol<Done>('rating', 'Nota', (d) => d.review.rating, { cell: (d) => <Stars value={d.review.rating} className="stars-sm" /> }),
        textCol<Done>('date', 'Quando', (d) => d.date, { group: undefined, filter: undefined, cell: (d) => <span className="tabular-nums text-muted">{d.date ? dayMonth(d.date) : ''}</span> }),
        textCol<Done>('frase', 'Em uma frase', (d) => d.review.answers.frase, { group: undefined, filter: undefined, cell: (d) => <span className="rv-quote">{d.review.answers.frase ? `“${d.review.answers.frase}”` : ''}</span> }),
      ]}
    />
  )

  return (
    <>
      {tab === 'resumo' && (
        <>
          {/* a página principal: as 2 subpáginas em cartões e um pouco de cada uma */}
          <PartsHub
            label="Subpáginas das Avaliações"
            parts={[
              { key: 'escritas', label: 'Escritas', info: `${done.length} ${done.length === 1 ? 'avaliação' : 'avaliações'}`, icon: 'notebook-pen', color: HUB_DEFAULT_COLORS[0], onOpen: () => setTab('escritas') },
              { key: 'escrever', label: 'Para escrever', info: `${pending.length} esperando`, icon: 'list-todo', color: HUB_DEFAULT_COLORS[1], onOpen: () => setTab('escrever') },
            ]}
          />
          <div className="grid gap-4 tablet:grid-cols-2">
            <section className="card flex flex-col gap-2" aria-label="Últimas escritas">
              <div className="flex items-center gap-2">
                <span className="lab">Últimas escritas</span>
                <button type="button" className="ml-auto text-xs font-semibold text-brand" onClick={() => setTab('escritas')}>
                  Ver todas
                </button>
              </div>
              {done.length === 0 ? (
                <p className="m-0 text-sm text-muted">Nenhuma avaliação escrita ainda.</p>
              ) : (
                [...done]
                  .sort((x, y) => (y.date ?? '').localeCompare(x.date ?? ''))
                  .slice(0, 3)
                  .map((d) => (
                    <div key={d.key} className="flex items-center gap-1.5">
                      <button type="button" className="review-row" onClick={() => read(d.target)}>
                        <Poster src={d.poster} title={d.label} className="poster-xs" />
                        <span className="flex min-w-0 flex-1 flex-col gap-0.5 text-left">
                          <span className="truncate text-sm">
                            <b>{d.label}</b> <span className="text-xs text-muted">· {d.sub}</span>
                          </span>
                          <Stars value={d.review.rating} className="stars-sm" />
                        </span>
                        <span className="text-xs text-muted">{d.date ? dayMonth(d.date) : ''}</span>
                      </button>
                      <EditPencil title={d.label} onClick={() => setWriter(d.target)} />
                    </div>
                  ))
              )}
            </section>
            <section className="card flex flex-col gap-2" aria-label="Próximas para escrever">
              <div className="flex items-center gap-2">
                <span className="lab">Para escrever</span>
                <button type="button" className="ml-auto text-xs font-semibold text-brand" onClick={() => setTab('escrever')}>
                  Ver todas
                </button>
              </div>
              {pending.length === 0 ? (
                <p className="m-0 text-sm text-muted">{emptyPending}</p>
              ) : (
                pending.slice(0, 3).map((p) => (
                  <div key={p.key} className="review-row is-white">
                    <Poster src={p.poster} title={p.label} className="poster-xs" />
                    <div className="flex min-w-0 flex-1 flex-col">
                      <b className="truncate text-sm">{p.label}</b>
                      <span className="text-xs text-muted">{[p.sub, p.draft ? 'começada' : endedLabel(p.date, today, verb(p.kind))].filter(Boolean).join(' · ')}</span>
                    </div>
                    <Button size="sm" onClick={() => setWriter(p.target)}>
                      {p.draft ? 'Continuar' : 'Escrever'}
                    </Button>
                  </div>
                ))
              )}
            </section>
          </div>
        </>
      )}
      {tab !== 'resumo' && (
        <PillGroup active={tab} className="view-tabs music-tabs self-start" role="tablist" aria-label="Partes das Avaliações">
          {REVIEW_SUBPAGES.map((t) => (
            <button key={t.aba} type="button" role="tab" aria-selected={tab === t.aba} className="view-tab" onClick={() => setTab(t.aba)}>
              {t.label}
              <span className="text-muted"> · {t.aba === 'escritas' ? done.length : pending.length}</span>
            </button>
          ))}
        </PillGroup>
      )}
      {tab === 'escritas' && (
        <div className="page-toolbar">
          <ViewTabs label="Jeito de ver as escritas" options={OPTIONS} enabled={views.enabled} value={view} onChange={setPicked} />
          <div className="ml-auto">
            <ViewsMenu pageLabel="Avaliações" options={OPTIONS} enabled={views.enabled} onToggle={views.toggle} />
          </div>
        </div>
      )}
      {tab !== 'resumo' && (
        <div className="filter-bar">
            {scope.length > 1 && (
              <PillGroup active={kind} className="flex flex-wrap gap-1.5" role="group" aria-label="Tipo">
                <button type="button" className="chip" aria-pressed={!kind} onClick={() => setKind('')}>
                  Tudo
                </button>
                {scope.map((k) => (
                  <button key={k} type="button" className="chip" aria-pressed={kind === k} onClick={() => setKind(k)}>
                    {KIND_LABELS[k]}
                  </button>
                ))}
              </PillGroup>
            )}
            {tab === 'escritas' && (
              <>
                {showGenre && !general && <GenreFilter genres={genres} kind={kind || mediaKinds} value={genreF} onChange={setGenreF} />}
                <FilterSelect label="Nota" value={stars} onChange={setStars} options={[5, 4, 3, 2, 1].map((n) => ({ value: String(n), label: n === 5 ? '5 estrelas' : `${n} ou mais` }))} />
                {!general && years.length > 0 && <FilterSelect label="Ano" value={year} onChange={setYear} options={years.map((y) => ({ value: y, label: y }))} />}
                <FilterSelect label="Quando" value={when} onChange={setWhen} options={[{ value: 'mes', label: 'Este mês' }, { value: 'ano', label: 'Este ano' }]} />
                {scope.some((k) => k !== 'lugar') && (
                  <FavFilter on={onlyFav} onChange={setOnlyFav} label="Só as favoritas" />
                )}
              </>
            )}
            <SearchBox label="Buscar nas reviews" value={search} onChange={setSearch} />
          </div>
      )}

      {tab === 'resumo' ? null : tab === 'escrever' ? (
        <section className="card reviews-todo flex flex-col gap-2" aria-label="Para escrever">
          {rq.isLoading ? (
            <p className="m-0 text-sm text-muted">Carregando…</p>
          ) : pendingShown.length === 0 ? (
            <p className="m-0 text-sm text-muted">{pending.length ? 'Nada com este filtro.' : emptyPending}</p>
          ) : (
            pendingShown.map((p) => (
              <div key={p.key} className="review-row is-white">
                <Poster src={p.poster} title={p.label} className="poster-xs" />
                <div className="flex min-w-0 flex-1 flex-col">
                  <b className="truncate text-sm">{p.label}</b>
                  <span className="text-xs text-muted">{[p.sub, p.draft ? 'começada' : endedLabel(p.date, today, verb(p.kind))].filter(Boolean).join(' · ')}</span>
                </div>
                <Button size="sm" onClick={() => setWriter(p.target)}>
                  {p.draft ? 'Continuar' : 'Escrever'}
                </Button>
              </div>
            ))
          )}
        </section>
      ) : !isOwn(view) ? (
        <ForeignView key={view} id={view} data={NO_DATES} today={today} options={views.optionsOf(view)} setOptions={(p) => views.setOptions(view, p)} items={doneShown.map(gItemOf)} />
      ) : rq.isLoading ? (
        <p className="m-0 text-sm text-muted">Carregando…</p>
      ) : doneShown.length === 0 ? (
        <section className="card" aria-label="Escritas">
          <EmptyState title={done.length ? 'Nada com este filtro' : 'Nenhuma avaliação escrita ainda'}>
            <p className="m-0">As avaliações concluídas aparecem aqui, da mais nova para a mais antiga.</p>
          </EmptyState>
        </section>
      ) : view === 'table' ? (
        reviewSheet('table', views.optionsOf('table').nt as NotionSettings | undefined, (nt) => views.setOptions('table', { nt }))
      ) : view === 'posters' ? (
        <section className="rv-posters" aria-label="Escritas">
          {doneShown.map((d) => (
            <div key={d.key} className="relative">
              <button type="button" className="rv-poster" onClick={() => read(d.target)}>
                <Poster src={d.poster} title={d.label} />
                <b>{d.label}</b>
                <Stars value={d.review.rating} className="stars-sm" />
              </button>
              <EditPencil title={d.label} onClick={() => setWriter(d.target)} className="pencil-over" />
            </div>
          ))}
        </section>
      ) : view === 'cards' ? (
        <section className="rv-cards" aria-label="Escritas">
          {doneShown.map((d) => (
            <div key={d.key} className="relative">
              <button type="button" className="rv-card" onClick={() => read(d.target)}>
                <Poster src={d.poster} title={d.label} className="poster-sm" />
                <span className="flex min-w-0 flex-col gap-1 text-left">
                  <span className="text-[0.7rem] font-semibold uppercase tracking-wide text-muted">{d.sub}</span>
                  <b className="rv-card-title">{d.label}</b>
                  <Stars value={d.review.rating} className="stars-sm" />
                  {d.review.answers.frase && <span className="rv-quote">“{d.review.answers.frase}”</span>}
                  {d.review.feelings.length > 0 && (
                    <span className="flex flex-wrap gap-1">
                      {d.review.feelings.slice(0, 4).map((f) => (
                        <span key={f} className="rv-feel">
                          {f}
                        </span>
                      ))}
                    </span>
                  )}
                  {d.date && <span className="text-xs text-muted">{dayMonth(d.date)}</span>}
                </span>
              </button>
              <EditPencil title={d.label} onClick={() => setWriter(d.target)} className="pencil-over" />
            </div>
          ))}
        </section>
      ) : listStyleOf(views.optionsOf('list')) === 'notion' ? (
        <>
          <ListStyleSwitch value="notion" onChange={(v) => views.setOptions('list', { listStyle: v })} />
          {reviewSheet('list', views.optionsOf('list').ntl as NotionSettings | undefined, (ntl) => views.setOptions('list', { ntl }))}
        </>
      ) : (
        <>
        <ListStyleSwitch value="cor" onChange={(v) => views.setOptions('list', { listStyle: v })} />
        <section className="card flex flex-col gap-2" aria-label="Escritas">
          {doneShown.map((d) => (
            <div key={d.key} className="flex items-center gap-1.5">
              <button type="button" className="review-row" onClick={() => read(d.target)}>
                <Poster src={d.poster} title={d.label} className="poster-xs" />
                <span className="flex min-w-0 flex-1 flex-col gap-0.5 text-left">
                  <span className="truncate text-sm">
                    <b>{d.label}</b> <span className="text-xs text-muted">· {d.sub}</span>
                  </span>
                  <Stars value={d.review.rating} className="stars-sm" />
                  {d.review.answers.frase && <span className="truncate text-xs text-muted">“{d.review.answers.frase}”</span>}
                </span>
                <span className="text-xs text-muted">{d.date ? dayMonth(d.date) : ''}</span>
              </button>
              <EditPencil title={d.label} onClick={() => setWriter(d.target)} />
            </div>
          ))}
        </section>
        </>
      )}
      <ReviewWriter target={writer} onClose={() => setWriter(null)} />
    </>
  )
}

const SUB_SUMMARY: Record<'escritas' | 'escrever', string> = {
  escritas: 'As avaliações que você já escreveu, da mais nova para a mais antiga.',
  escrever: 'O que você terminou e ainda não avaliou. Os rascunhos aparecem primeiro.',
}

/** Uma página de Avaliações. A geral abre no resumo, com Escritas e Para escrever como subpáginas; as outras abrem nas abas. */
export function ReviewsPageShell({ pageKey, scope, emptyPending }: { pageKey: string; scope: HubKind[]; emptyPending: string }) {
  const page = pageByKey(pageKey)!
  const rs = useSearch({ strict: false }) as ReviewSearch
  const withSummary = pageKey === 'avaliacoes'
  const sub = withSummary ? REVIEW_SUBPAGES.find((r) => r.aba === rs.aba) : undefined
  const header = sub ? { ...page, label: sub.label, summary: SUB_SUMMARY[sub.aba], parent: page.key } : page
  return (
    <>
      <PageHeader page={header} />
      <div className="mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36">
        <ReviewsHub scope={scope} emptyPending={emptyPending} withSummary={withSummary} />
      </div>
    </>
  )
}
