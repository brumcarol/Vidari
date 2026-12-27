import { GroupList } from '../catalog/GroupList'
import { ReviewFeature, ReviewMini, ReviewParts, ReviewWait, type FeatureData } from './ReviewFeature'
import { SEE, trackReadId, useSeeTarget } from './readTarget'
import { PartsHub } from '../common/SubpageHub'
import { useState } from 'react'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { ForeignView } from '../catalog/ForeignView'
import { NO_DATES } from '../catalog/adapters'
import type { GItem } from '../catalog/ItemViews'
import { allViewOptions, type AnyView } from '../catalog/options'
import { usePageViews, ViewsMenu, ViewTabs } from '../common/PageViews'
import { useCollection, useUpdate } from '@/data/hooks'
import { fmtMoney, isRecipe, RECIPE_COLOR, recipeTypeOf } from '@/domain/food'
import { phraseOf, usesInOrder } from '../food/recipeUses'
import { Button, EmptyState } from '@/design-system/components'
import type { Book, MusicAlbum, Place, Review, Saga, Title, MusicTrack, ShopItem, WishlistItem } from '@/domain/entities'
import { sagaBooks, sagaFinishedOn, sagaStatus } from '@/domain/sagas'
import { HardBook, sagaAsBook, type HardLike } from '../books/HardBook'
import { useMigrateAlbumReviews } from './migrateAlbumReviews'
import { booksToReview } from '@/domain/books'
import { familyIds } from '@/domain/genres'
import { reviewLabel, toWrite } from '@/domain/watch'
import { addDaysISO, dayMonth, localDayOf, todayISO } from '@/lib/format'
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
import { ColorList, ColorRow } from '../common/ColorRow'

export type ReviewSearch = { aba?: 'escritas' | 'escrever'; cat?: 'itens' }
export const validateReviewSearch = (s: Record<string, unknown>): ReviewSearch => ({ aba: s.aba === 'escrever' ? 'escrever' : s.aba === 'escritas' ? 'escritas' : undefined, ...(s.cat === 'itens' ? { cat: 'itens' as const } : {}) })
/** Escritas e Para escrever: subpáginas na Avaliações geral (no menu) e abas no topo nas outras. */
export const REVIEW_SUBPAGES = [
  { aba: 'escritas', label: 'Escritas' },
  { aba: 'escrever', label: 'Para escrever' },
] as const

/** As Avaliações de cada página, em cartões na Avaliações geral. */
const OTHER_HUBS: { key: string; label: string; path: string; icon: string; color: string; kinds: HubKind[] }[] = [
  { key: 'assistir', label: 'Assistir', path: '/assistir/avaliacoes', icon: 'clapperboard', color: '#3c8a5c', kinds: ['filme', 'serie'] },
  { key: 'biblioteca', label: 'Biblioteca', path: '/biblioteca/diario-de-leitura', icon: 'library', color: '#7a5338', kinds: ['livro', 'saga'] },
  { key: 'explorar', label: 'Explorar', path: '/explorar/avaliacoes', icon: 'compass', color: '#8a4a7a', kinds: ['lugar'] },
  { key: 'ouvir', label: 'Ouvir', path: '/ouvir/avaliacoes', icon: 'headphones', color: '#2c6a80', kinds: ['album'] },
  { key: 'compras', label: 'Compras', path: '/pilares/financas/compras/avaliacoes', icon: 'shopping-basket', color: '#9a3560', kinds: ['desejo', 'compra'] },
]

/** Os tipos de avaliação que uma página de Avaliações mostra. */
export type HubKind = 'filme' | 'serie' | 'livro' | 'saga' | 'lugar' | 'album' | 'desejo' | 'compra'
const KIND_LABELS: Record<HubKind, string> = { filme: 'Filmes', serie: 'Séries', livro: 'Livros', saga: 'Sagas', lugar: 'Lugares', album: 'Álbuns', desejo: 'Wishlist', compra: 'Compras' }
const KIND_OF: Record<Review['targetType'], HubKind> = { filme: 'filme', franquia: 'filme', serie: 'serie', temporada: 'serie', episodio: 'serie', livro: 'livro', lugar: 'lugar', saga: 'saga', album: 'album', desejo: 'desejo', compra: 'compra' }
/** Sagas e Álbuns entraram depois: a chave das visualizações guardadas continua a mesma de antes deles. */
const LATER_KINDS: HubKind[] = ['saga', 'album', 'desejo', 'compra']
/** O gênero de cada tipo (o filtro de gênero usa o dos livros para as sagas e o das músicas para os álbuns). */
/** A cor do cartão de cada tipo (a mesma da página de ler) e os que têm capa em pé. */
const KIND_HEX: Record<HubKind, string> = { filme: '#6b4c9a', serie: '#4a6fa8', livro: '#3f7d5e', saga: '#8a5a3c', lugar: '#b8486a', album: '#2c6a80', desejo: '#9a3560', compra: '#9a3560' }
const TALL: HubKind[] = ['filme', 'serie', 'livro', 'saga']
const GENRE_KIND: Partial<Record<HubKind, 'filme' | 'serie' | 'livro' | 'musica'>> = { filme: 'filme', serie: 'serie', livro: 'livro', saga: 'livro', album: 'musica' }
/** A capa de frente: livros e sagas de capa dura (pedido de 09/12); o resto em pôster. */
function Front({ hard, poster, label, small }: { hard?: HardLike | null; poster: string | null | undefined; label: string; small?: boolean }) {
  if (hard) return <HardBook book={hard} className={small ? 'hc-sm' : undefined} />
  return <Poster src={poster} title={label} className={small ? 'poster-sm' : undefined} />
}
const EMPTY: never[] = []
const IDS = ['feature', 'list', 'table', 'posters', 'cards'] as const
type RView = (typeof IDS)[number] | AnyView
const OPTIONS = allViewOptions(IDS, {}, { feature: 'Página', cards: 'Cartões' }, { things: true })
const DEFAULTS: RView[] = ['feature']
/** O jeito dos lugares vem sempre primeiro, mesmo para quem já tinha escolhido outras visualizações (23/12). */
const withFeature = (list: RView[]): RView[] => (list.includes('feature') ? list : ['feature', ...list])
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
  genreIds: string[]
  /** livro ou saga: aparece de capa dura */
  hard?: HardLike | null
}
interface Done extends Item {
  review: Review
  words: string
}

/** O alvo da escrita guiada de um álbum (a nota vai também para o álbum). */
export function albumTarget(a: MusicAlbum, updateAlbum: (id: string, rating: number | null) => void): WriterTarget {
  return { ref: { targetType: 'album', targetId: a.id }, label: a.title, kindLabel: 'Álbum', poster: a.cover, finishedOn: null, onSaved: (d, status) => status === 'feita' && updateAlbum(a.id, d.rating ?? null) }
}

/** O alvo da escrita guiada de um desejo que chegou e de uma compra (as mesmas perguntas). */
export const wishTarget = (w: Pick<WishlistItem, 'id' | 'title' | 'image'>): WriterTarget => ({ ref: { targetType: 'desejo', targetId: w.id }, label: w.title, kindLabel: 'Wishlist', poster: w.image, finishedOn: null })
export const purchaseTarget = (s: Pick<ShopItem, 'id' | 'name' | 'image' | 'boughtOn'>): WriterTarget => ({ ref: { targetType: 'compra', targetId: s.id }, label: s.name, kindLabel: 'Compra', poster: s.image, finishedOn: s.boughtOn ?? null })

/** O alvo da escrita guiada de um lugar do Explorar (a nota vai também para o lugar). */
export function placeTarget(p: Place, updatePlace: (id: string, rating: number | null) => void): WriterTarget {
  return { ref: { targetType: 'lugar', targetId: p.id }, label: p.name, kindLabel: 'Lugar', poster: p.photo, finishedOn: p.visitedOn ?? null, onSaved: (d, status) => status === 'feita' && updatePlace(p.id, d.rating ?? null) }
}

/**
 * Página de Avaliações (Assistir, Biblioteca, Explorar e a geral da Organização):
 * abas "Escritas" e "Para escrever" no topo; filtros de tipo, gênero, nota, ano e busca; as escritas em lista, tabela, pôsteres ou cartões.
 */
export function ReviewsHub({ scope, emptyPending, withSummary = false, search: sharedSearch, onSearch }: { scope: HubKind[]; emptyPending: string; withSummary?: boolean; search?: string; onSearch?: (v: string) => void }) {
  const today = todayISO()
  useMigrateAlbumReviews()
  const tq = useCollection('titles')
  const fq = useCollection('franchises')
  const bq = useCollection('books')
  const plq = useCollection('places')
  const sgq = useCollection('sagas')
  const alq = useCollection('music_albums')
  const wq = useCollection('wishlist_items')
  const shq = useCollection('shop_items')
  const wishes = wq.data ?? EMPTY
  const shop = shq.data ?? EMPTY
  const sagas = sgq.data ?? EMPTY
  const albums = (alq.data ?? EMPTY).filter((a) => !a.deletedAt)
  const updateAlbum = useUpdate('music_albums')
  const titles = tq.data ?? EMPTY
  const franchises = fq.data ?? EMPTY
  const books = bq.data ?? EMPTY
  const places = plq.data ?? EMPTY
  const genres = useCollection('genres').data ?? EMPTY
  const rq = useCollection('reviews')
  const updatePlace = useUpdate('places')
  // a avaliação de uma coisa excluída some junto com ela (volta se a coisa sair da Lixeira) — pedido de 09/12
  const exists = (r: Review) => {
    const has = <T extends { id: string }>(list: T[] | undefined) => !list || list.some((x) => x.id === r.targetId)
    if (r.targetType === 'livro') return has(bq.data)
    if (r.targetType === 'saga') return has(sgq.data)
    if (r.targetType === 'album') return has(alq.data)
    if (r.targetType === 'desejo') return has(wq.data)
    if (r.targetType === 'compra') return has(shq.data)
    if (r.targetType === 'lugar') return has(plq.data)
    if (r.targetType === 'franquia') return has(fq.data)
    return has(tq.data)
  }
  const all = (rq.data ?? EMPTY).filter((r) => scope.includes(KIND_OF[r.targetType]) && exists(r))
  const navigate = useNavigate()
  const rs = useSearch({ strict: false }) as ReviewSearch
  // só a Avaliações geral tem resumo e subpáginas; nas outras, Escritas e Para escrever são abas dentro da página (07/12)
  const tab = rs.aba ?? (withSummary ? 'resumo' : 'escritas')
  // mantém o resto do endereço (no Diário de leitura, a parte ?parte=avaliacoes)
  const setTab = (aba: 'escrever' | 'escritas') => void navigate({ to: '.', search: ((s: Record<string, unknown>) => ({ ...s, aba: withSummary || aba !== 'escritas' ? aba : undefined })) as never } as never)
  const vkey = scope.filter((k) => !LATER_KINDS.includes(k)).join('-') || scope.join('-')
  const views = usePageViews(`avaliacoes-${vkey}`, 'reviews', OPTIONS, DEFAULTS)
  const [picked, setPicked] = useState<RView | null>(null)
  const viewIds = withFeature(views.enabled)
  const view: RView = picked && viewIds.includes(picked) ? picked : viewIds[0]!
  // Para escrever tem as próprias visualizações (o olho), separadas das Escritas
  const pViews = usePageViews(`avaliacoes-${vkey}-escrever`, 'reviews', OPTIONS, DEFAULTS)
  const [pPicked, setPPicked] = useState<RView | null>(null)
  const pViewIds = withFeature(pViews.enabled)
  const pView: RView = pPicked && pViewIds.includes(pPicked) ? pPicked : pViewIds[0]!
  const [onlyTracks, setOnlyTracks] = useState(false)
  const [onlyFood, setOnlyFood] = useState(false)
  const foods = useCollection('food_items').data ?? EMPTY
  const see = useSeeTarget()
  const tracks = useCollection('music_tracks').data ?? EMPTY
  const [pState, setPState] = useState('')
  const [kind, setKind] = useState<HubKind | ''>('')
  const [stars, setStars] = useState('')
  const [year, setYear] = useState('')
  const [onlyFav, setOnlyFav] = useState(false)
  const [when, setWhen] = useState('')
  const [genreF, setGenreF] = useState<GenreFilterValue>(NO_GENRE)
  const [ownSearch, setOwnSearch] = useState('')
  // Avaliações do Explorar: a mesma busca vale para os itens e produtos lá em cima (20/12: sem barra repetida)
  const search = sharedSearch ?? ownSearch
  const setSearch = onSearch ?? setOwnSearch
  const [writer, setWriter] = useState<WriterTarget | null>(null)
  /** Avaliação pronta: abre a leitura dela, a página de diário em duas partes (22/12). */
  const read = (d: Done) => void navigate({ to: '/ver/$tipo/$id', params: { tipo: 'avaliacao', id: d.review.id } } as never)
  const savePlaceRating = (id: string, rating: number | null) => updatePlace.mutate({ id, patch: { rating } })
  const saveAlbumRating = (id: string, rating: number | null) => updateAlbum.mutate({ id, patch: { rating } })
  const sagaTarget = (sg: Saga, finishedOn: string | null): WriterTarget => ({ ref: { targetType: 'saga', targetId: sg.id }, label: sg.name, kindLabel: 'Saga', poster: sg.cover ?? sagaBooks(books, sg.id)[0]?.cover, finishedOn })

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
        const gs = t ? t.genreIds : titles.filter((x) => x.franchiseId === p.source.id).flatMap((x) => x.genreIds)
        pending.push({ key: JSON.stringify(p.ref), kind: k, genreIds: gs, label: p.label, sub: p.kindLabel, poster: t?.poster ?? franchisePoster(p.source.id), date: p.date, draft: p.draft, target: { ref: p.ref, label: p.label, kindLabel: p.kindLabel, poster: t?.poster ?? franchisePoster(p.source.id), finishedOn: p.date, ratingTitleId: p.ref.targetType === 'filme' || p.ref.targetType === 'serie' ? p.ref.targetId : null } })
      }
  if (scope.includes('livro'))
    for (const p of booksToReview(books, all))
      pending.push({ key: `livro:${p.book.id}`, kind: 'livro', genreIds: p.book.genreIds, label: p.book.title, sub: 'Livro', poster: p.book.cover, hard: p.book, date: p.date, draft: p.draft, target: { ref: { targetType: 'livro', targetId: p.book.id }, label: p.book.title, kindLabel: 'Livro', poster: p.book.cover, finishedOn: p.book.finishedOn ?? null, ratingBookId: p.book.id } })
  // a saga pede avaliação quando fica completa (todos os livros lidos)
  if (scope.includes('saga'))
    for (const sg of sagas) {
      if (sg.deletedAt) continue
      const vols = sagaBooks(books, sg.id)
      if (sagaStatus(sg, vols) !== 'completa') continue
      const r = all.find((x) => x.targetType === 'saga' && x.targetId === sg.id)
      if (r?.status === 'feita') continue
      const date = sagaFinishedOn(vols)
      pending.push({ key: `saga:${sg.id}`, kind: 'saga', genreIds: vols.flatMap((b) => b.genreIds), label: sg.name, sub: 'Saga', poster: sg.cover ?? vols[0]?.cover, hard: sagaAsBook(sg, vols[0]), date, draft: r?.status === 'rascunho', target: sagaTarget(sg, date) })
    }
  // todo álbum sem avaliação pronta (como era na aba Avaliações da Música)
  if (scope.includes('album'))
    for (const a of albums) {
      const r = all.find((x) => x.targetType === 'album' && x.targetId === a.id)
      if (r?.status === 'feita') continue
      pending.push({ key: `album:${a.id}`, kind: 'album', genreIds: a.genreIds, label: a.title, sub: a.artist ? `Álbum · ${a.artist}` : 'Álbum', poster: a.cover, date: (r ? localDayOf(r.updatedAt) : localDayOf(a.createdAt)), draft: r?.status === 'rascunho', target: albumTarget(a, saveAlbumRating) })
    }
  // o que chegou da Wishlist e o que foi comprado em Compras gerais; do Mercado, só o que ela escolher (a estrela no Histórico)
  if (scope.includes('desejo'))
    for (const w of wishes) {
      if (w.deletedAt || w.status !== 'comprado') continue
      const r = all.find((x) => x.targetType === 'desejo' && x.targetId === w.id)
      if (r?.status === 'feita') continue
      pending.push({ key: `desejo:${w.id}`, kind: 'desejo', genreIds: [], label: w.title, sub: ['Wishlist', w.price != null ? fmtMoney(w.price) : null].filter(Boolean).join(' · '), poster: w.image, date: localDayOf(w.updatedAt), draft: r?.status === 'rascunho', target: wishTarget(w) })
    }
  if (scope.includes('compra'))
    for (const s of shop) {
      if (s.deletedAt || s.status !== 'comprado') continue
      const r = all.find((x) => x.targetType === 'compra' && x.targetId === s.id)
      // o que veio da Wishlist é avaliado lá, uma vez só
      if (r ? r.status === 'feita' : s.kind !== 'geral' || s.origin === 'wishlist') continue
      pending.push({ key: `compra:${s.id}`, kind: 'compra', genreIds: [], label: s.name, sub: [s.kind === 'geral' ? 'Compras gerais' : 'Mercado', s.paid != null ? fmtMoney(s.paid) : null].filter(Boolean).join(' · '), poster: s.image, date: s.boughtOn ?? localDayOf(s.updatedAt), draft: r?.status === 'rascunho', target: purchaseTarget(s) })
    }
  if (scope.includes('lugar'))
    for (const p of places) {
      if (p.status !== 'visitado') continue
      const r = all.find((x) => x.targetType === 'lugar' && x.targetId === p.id)
      if (r?.status === 'feita') continue
      pending.push({ key: `lugar:${p.id}`, kind: 'lugar', genreIds: [], label: p.name, sub: p.kind || 'Lugar', poster: p.photo, date: p.visitedOn ?? null, draft: r?.status === 'rascunho', target: placeTarget(p, savePlaceRating) })
    }
  pending.sort((a, b) => Number(b.draft) - Number(a.draft) || (b.date ?? '').localeCompare(a.date ?? ''))

  /* ---------- escritas ---------- */
  const done: Done[] = all
    .filter((r) => r.status === 'feita')
    .map((r): Done => {
      const k = KIND_OF[r.targetType]
      const date = r.finishedOn ?? localDayOf(r.updatedAt)
      const base = { review: r, kind: k, date, draft: false, key: r.id }
      const words = [deepText(r), ...Object.keys(r.answers)]
      if (r.targetType === 'saga') {
        const sg = sagas.find((x) => x.id === r.targetId)
        const vols = sagaBooks(books, r.targetId)
        const label = sg?.name ?? 'Saga excluída'
        const poster = sg?.cover ?? vols[0]?.cover
        return { ...base, label, sub: sg?.author ? `saga · ${sg.author}` : 'saga', poster, hard: sg ? sagaAsBook(sg, vols[0]) : null, genreIds: vols.flatMap((b) => b.genreIds), words: [label, sg?.synopsis ?? '', ...words].join(' '), target: sg ? sagaTarget(sg, r.finishedOn ?? null) : { ref: { targetType: 'saga', targetId: r.targetId }, label, kindLabel: 'Saga', poster, finishedOn: r.finishedOn ?? null } }
      }
      if (r.targetType === 'album') {
        const a = albums.find((x) => x.id === r.targetId)
        const label = a?.title ?? 'Álbum excluído'
        const target: WriterTarget = a ? albumTarget(a, saveAlbumRating) : { ref: { targetType: 'album', targetId: r.targetId }, label, kindLabel: 'Álbum', finishedOn: null }
        return { ...base, label, sub: a?.artist ? `álbum · ${a.artist}` : 'álbum', poster: a?.cover, genreIds: a?.genreIds ?? [], words: [label, deepText(a), ...words].join(' '), target }
      }
      if (r.targetType === 'desejo') {
        const w = wishes.find((x) => x.id === r.targetId)
        const label = w?.title ?? 'Desejo excluído'
        return { ...base, label, sub: ['Wishlist', w?.price != null ? fmtMoney(w.price) : null].filter(Boolean).join(' · '), poster: w?.image, genreIds: [], words: [label, deepText(w), ...words].join(' '), target: w ? wishTarget(w) : { ref: { targetType: 'desejo', targetId: r.targetId }, label, kindLabel: 'Wishlist' } }
      }
      if (r.targetType === 'compra') {
        const s = shop.find((x) => x.id === r.targetId)
        const label = s?.name ?? 'Compra excluída'
        return { ...base, label, sub: [s?.kind === 'geral' ? 'Compras gerais' : 'Mercado', s?.paid != null ? fmtMoney(s.paid) : null].filter(Boolean).join(' · '), poster: s?.image, genreIds: [], words: [label, deepText(s), ...words].join(' '), target: s ? purchaseTarget(s) : { ref: { targetType: 'compra', targetId: r.targetId }, label, kindLabel: 'Compra' } }
      }
      if (k === 'livro') {
        const b = bookOf(r.targetId)
        const label = b?.title ?? 'Livro excluído'
        return { ...base, label, sub: b?.author ? `livro · ${b.author}` : 'livro', poster: b?.cover, hard: b, genreIds: b?.genreIds ?? [], words: [label, deepText(b), ...words].join(' '), target: { ref: { targetType: 'livro', targetId: r.targetId }, label, kindLabel: 'Livro', poster: b?.cover, finishedOn: b?.finishedOn ?? r.finishedOn ?? null, ratingBookId: b?.id ?? null } }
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
  const favOf = (d: Done) =>
    d.kind === 'livro' ? !!bookOf(d.review.targetId)?.favorite : d.kind === 'saga' ? !!sagas.find((x) => x.id === d.review.targetId)?.favorite : d.kind === 'album' ? !!albums.find((x) => x.id === d.review.targetId)?.favorite : d.kind === 'desejo' ? !!wishes.find((x) => x.id === d.review.targetId)?.favorite : d.kind === 'lugar' || d.kind === 'compra' ? false : !!titles.find((x) => x.id === d.review.targetId)?.favorite
  // a página geral (todos os tipos) não tem gênero nem ano: não valem para tudo
  const general = scope.length > 2
  const genre = genreFilterId(genreF)
  const gIds = genre ? familyIds(genres, genre) : null
  const pendingShown = pending
    .filter((p) => !kind || p.kind === kind)
    .filter((p) => !pState || (pState === 'comecadas' ? p.draft : !p.draft))
    .filter((p) => !year || (p.date ?? '').startsWith(year))
    .filter((p) => !when || (p.date ?? '').startsWith(when === 'mes' ? today.slice(0, 7) : today.slice(0, 4)))
    .filter((p) => !gIds || p.genreIds.some((id) => gIds.has(id)))
    .filter((p) => matchesQuery(`${p.label} ${p.sub}`, search))
  const pYears = [...new Set(pending.map((p) => (p.date ?? '').slice(0, 4)).filter(Boolean))].sort().reverse()
  const doneShown = done
    .filter((d) => !kind || d.kind === kind)
    .filter((d) => !stars || (d.review.rating ?? 0) >= Number(stars))
    .filter((d) => !year || (d.date ?? '').startsWith(year))
    .filter((d) => !onlyFav || favOf(d))
    .filter((d) => !when || (d.date ?? '').startsWith(when === 'mes' ? today.slice(0, 7) : today.slice(0, 4)))
    .filter((d) => !gIds || d.genreIds.some((id) => gIds.has(id)))
    .filter((d) => matchesQuery(d.words, search))
    .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''))
  // músicas com nota (Ouvir): entram embaixo do álbum delas, como os itens de um lugar
  const rated = scope.includes('album') && !withSummary ? tracks.filter((t) => t.rating && !t.deletedAt) : EMPTY
  const ratedShown = rated
    .filter((t) => (!stars || (t.rating ?? 0) >= Number(stars)) && (!onlyFav || t.favorite) && (!gIds || t.genreIds.some((id) => gIds.has(id))) && !year)
    .filter((t) => !when || localDayOf(t.updatedAt).startsWith(when === 'mes' ? today.slice(0, 7) : today.slice(0, 4)))
    .filter((t) => matchesQuery(deepText(t), search))
  const years = [...new Set(done.map((d) => (d.date ?? '').slice(0, 4)).filter(Boolean))].sort().reverse()
  const mediaKinds = [...new Set(scope.map((k) => GENRE_KIND[k]).filter((k): k is 'filme' | 'serie' | 'livro' | 'musica' => !!k))]
  const showGenre = mediaKinds.length > 0 && kind !== 'lugar'
  const genreKind = kind ? (GENRE_KIND[kind] ?? mediaKinds) : mediaKinds
  const verb = (k: HubKind) => (k === 'lugar' ? 'foi' : 'terminou')
  const KIND_COLOR: Record<HubKind, string> = { filme: 'var(--v-brand)', serie: 'var(--v-status-em-andamento)', livro: 'var(--v-status-concluido)', saga: '#8a5a3c', lugar: 'var(--v-status-pendente)', album: '#2c6a80', desejo: '#9a3560', compra: '#9a3560' }
  const gItemOf = (d: Done): GItem => ({
    key: d.key,
    props: { scope: 'avaliacao', id: d.key },
    title: d.label,
    color: KIND_COLOR[d.kind],
    image: d.poster ?? null,
    status: d.review.rating ? { label: '★'.repeat(Math.round(d.review.rating)) } : null,
    facts: [{ label: 'Tipo', value: d.sub }, ...(d.date ? [{ label: 'Quando', value: dayMonth(d.date) }] : [])],
    group: { key: d.kind, label: KIND_LABELS[d.kind], color: KIND_COLOR[d.kind] },
    onOpen: () => read(d),
  })

  const show = (k: HubKind | '', only: boolean) => {
    setKind(k)
    setOnlyTracks(only)
    setOnlyFood(false)
  }
  const featureOf = (d: Done): FeatureData => ({
    name: d.label,
    kind: d.sub ? d.sub[0]!.toUpperCase() + d.sub.slice(1) : KIND_LABELS[d.kind],
    color: KIND_HEX[d.kind],
    image: d.poster,
    tall: TALL.includes(d.kind),
    rating: d.review.rating,
    quote: d.review.answers.frase?.trim() || null,
    meta: d.date ? `${verb(d.kind) === 'foi' ? 'fui' : d.kind === 'album' || d.kind === 'desejo' || d.kind === 'compra' ? 'avaliei' : 'terminei'} em ${dayMonth(d.date)}` : undefined,
  })
  const trackCard = (t: MusicTrack) => (
    <ReviewMini
      key={t.id}
      d={{ name: t.title, kind: ['Música', t.artist].filter(Boolean).join(' · '), color: KIND_HEX.album, image: albums.find((a) => a.id === t.albumId)?.cover, rating: t.rating, quote: t.notes?.trim() || null }}
      onRead={() => void navigate({ to: '/ver/$tipo/$id', params: { tipo: 'avaliacao', id: trackReadId(t.id) } } as never)}
    />
  )
  // cada coisa com o que é dela embaixo: a série e as temporadas, a franquia e os filmes, a saga e os livros, o álbum e as músicas
  const groups: { key: string; name: string; head: Done | null; list: Done[]; tracks: MusicTrack[] }[] = []
  const headKey = (d: Done) => `${d.review.targetType}:${d.review.targetId}`
  const heads = new Set(doneShown.map(headKey))
  const parentKey = (d: Done): string | null => {
    const t = d.review.targetType
    if (t === 'temporada' || t === 'episodio') return `serie:${d.review.targetId}`
    const up = t === 'filme' ? `franquia:${titleOf(d.review)?.franchiseId}` : t === 'livro' ? `saga:${bookOf(d.review.targetId)?.sagaId}` : null
    return up && heads.has(up) ? up : null
  }
  const groupAt = (key: string, name: string) => {
    let g = groups.find((x) => x.key === key)
    if (!g) groups.push((g = { key, name, head: null, list: [], tracks: [] }))
    return g
  }
  for (const d of doneShown) {
    const up = parentKey(d)
    if (up) groupAt(up, titleOf(d.review)?.title ?? d.label).list.push(d)
    else Object.assign(groupAt(headKey(d), d.label), { head: d, name: d.label })
  }
  if (!kind)
    for (const t of ratedShown) {
      const al = albums.find((a) => a.id === t.albumId)
      groupAt(al ? `album:${al.id}` : 'avulsas', al?.title ?? 'Músicas sem álbum').tracks.push(t)
    }

  // receitas (23/12): cada vez que ela avaliou uma receita aparece na página geral, e abre na página dela
  const cooked = withSummary
    ? foods
        .filter((f) => isRecipe(f))
        .flatMap((f) => usesInOrder(f).map((u, i) => ({ f, u, n: i + 1 })))
        .filter(({ u }) => u.rating || u.phrase || u.comment || u.change || u.photo)
        .sort((a, b) => b.u.day.localeCompare(a.u.day))
    : []
  const cookedShown = cooked.filter(
    ({ f, u }) => (!onlyFav || f.favorite) && (!stars || (u.rating ?? 0) >= Number(stars)) && (!when || u.day.startsWith(when === 'mes' ? today.slice(0, 7) : today.slice(0, 4))) && matchesQuery([f.name, u.phrase, u.comment, u.change].filter(Boolean).join(' '), search),
  )
  const cookedList = (
    <ul className="rv-lines" aria-label="Avaliações de receitas">
      {cookedShown.map(({ f, u, n }) => (
        <ReviewMini
          key={f.id + u.id}
          d={{ name: f.name, kind: 'Receita', color: recipeTypeOf(f)?.color ?? RECIPE_COLOR, image: u.photo ?? f.photo, rating: u.rating, quote: phraseOf(u), meta: `${n}ª vez, ${dayMonth(u.day)}` }}
          onRead={() => void navigate({ to: '/corpo/alimentacao/receitas', search: { item: f.id, vez: u.id } } as never)}
        />
      ))}
    </ul>
  )

  // a mais nova em destaque; as sozinhas em linha; e, no fim, as que têm coisas dentro (temporadas, filmes, volumes, músicas)
  const first = groups[0]?.head ? groups[0] : null
  const others = first ? groups.slice(1) : groups
  const alone = (g: (typeof groups)[number]) => !!g.head && !g.list.length && !g.tracks.length
  const singles = others.filter(alone)
  const families = others.filter((g) => !alone(g))
  const mini = (d: Done) => <ReviewMini key={d.key} d={featureOf(d)} onRead={() => read(d)} />
  const inside = (g: (typeof groups)[number]) =>
    (g.list.length > 0 || g.tracks.length > 0) && (
      <ul className="rv-lines is-in" aria-label={`Dentro de ${g.name}`}>
        {g.list.map(mini)}
        {g.tracks.map(trackCard)}
      </ul>
    )

  const reviewSheet = (layout: 'table' | 'list', stored: NotionSettings | undefined, onStore: (s: NotionSettings) => void) => (
    <NotionTable
      props="avaliacao"
      label="Escritas"
      layout={layout}
      stored={stored}
      onStore={onStore}
      rows={doneShown}
      rowKey={(d) => d.key}
      rowStyle={(d) => ({ '--p': KIND_COLOR[d.kind] }) as React.CSSProperties}
      searchText={(d) => `${d.label} ${d.sub} ${d.review.answers.frase ?? ''}`}
      countLabel={(n) => (n === 1 ? '1 avaliação' : `${n} avaliações`)}
      columns={[
        textCol<Done>('title', 'Título', (d) => d.label, {
          fixed: true,
          group: undefined,
          filter: undefined,
          cell: (d) => (
            <span className="flex items-center gap-1.5">
              <button type="button" className="rv-open" onClick={() => read(d)}>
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

  const inTodo = tab === 'escrever'
  return (
    <>
      <ReviewParts done={done.length + rated.length + cooked.length} todo={pending.length} drafts={pending.filter((p) => p.draft).length} value={tab === 'resumo' ? null : tab} onPick={(v) => (setKind(''), setOnlyTracks(false), setOnlyFood(false), setTab(v))} />
      {tab === 'resumo' && (
        <>
          {/* e as Avaliações de cada página (Assistir, Biblioteca, Explorar), com quantas faltam e quantas já foram escritas */}
          <PartsHub
            label="Avaliações de cada página"
            parts={[...OTHER_HUBS.map((h) => {
              const d = done.filter((x) => h.kinds.includes(x.kind)).length
              const pd = pending.filter((x) => h.kinds.includes(x.kind)).length
              return { key: h.key, label: h.label, info: `${pd} para escrever · ${d} ${d === 1 ? 'escrita' : 'escritas'}`, icon: h.icon, color: h.color, onOpen: () => void navigate({ to: h.path, search: h.key === 'biblioteca' ? { parte: 'avaliacoes' } : {} } as never) }
            }), { key: 'receitas', label: 'Receitas', info: `${cooked.length} ${cooked.length === 1 ? 'escrita' : 'escritas'}`, icon: 'cooking-pot', color: '#8a4a36', onOpen: () => (setOnlyFood(true), setTab('escritas')) }]}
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
                      <button type="button" className="review-row" onClick={() => read(d)}>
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
      {/* na Avaliações geral, Escritas e Para escrever são páginas inteiras (com o menu): sem as abas (09/12) */}
      {/* 24/12, pedido dela: a régua à esquerda e a busca com o olho à direita; embaixo da régua, à esquerda, o coração e os filtros */}
      {tab !== 'resumo' && (
        <div className="xbar">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label={withSummary ? 'Tipo' : 'Mostrar'}>
            <button type="button" className="chip" aria-pressed={!kind && !onlyTracks && !onlyFood} onClick={() => show('', false)}>
              Tudo · {inTodo ? pending.length : done.length + rated.length + cooked.length}
            </button>
            {(scope.length > 1 || rated.length > 0) &&
              scope.map((k) => (
                <button key={k} type="button" className="chip" aria-pressed={kind === k} onClick={() => show(k, false)}>
                  {KIND_LABELS[k]} · {(inTodo ? pending : done).filter((d) => d.kind === k).length}
                </button>
              ))}
            {!inTodo && cooked.length > 0 && (
              <button type="button" className="chip" aria-pressed={onlyFood} onClick={() => (show('', false), setOnlyFood(true))}>
                Receitas · {cooked.length}
              </button>
            )}
            {!inTodo && rated.length > 0 && (
              <button type="button" className="chip" aria-pressed={onlyTracks} onClick={() => show('', true)}>
                Músicas · {rated.length}
              </button>
            )}
          </div>
          <div className="xbar-find">
            <SearchBox className="tb-search" label="Buscar nas reviews" value={search} onChange={setSearch} />
            {tab === 'escritas' ? (
              <ViewsMenu pageLabel="Avaliações" options={OPTIONS} enabled={viewIds} onToggle={views.toggle} onMove={views.move} />
            ) : (
              <ViewsMenu pageLabel="Para escrever" options={OPTIONS} enabled={pViewIds} onToggle={pViews.toggle} onMove={pViews.move} />
            )}
          </div>
          <div className="xbar-filters">
            {tab === 'escritas' ? (
              <>
                {scope.some((k) => k !== 'lugar') && <FavFilter on={onlyFav} onChange={setOnlyFav} label="Só as favoritas" />}
                <FilterSelect label="Nota" value={stars} onChange={setStars} options={[5, 4, 3, 2, 1].map((n) => ({ value: String(n), label: n === 5 ? '5 estrelas' : `${n} ou mais` }))} />
                <FilterSelect label="Quando" value={when} onChange={setWhen} options={[{ value: 'mes', label: 'Este mês' }, { value: 'ano', label: 'Este ano' }]} />
                {!general && years.length > 0 && <FilterSelect label="Ano" value={year} onChange={setYear} options={years.map((y) => ({ value: y, label: y }))} />}
              </>
            ) : (
              <>
                <FilterSelect label="Estado" value={pState} onChange={setPState} options={[{ value: 'comecadas', label: 'Começadas' }, { value: 'novas', label: 'Ainda não começadas' }]} />
                <FilterSelect label="Terminou" value={when} onChange={setWhen} options={[{ value: 'mes', label: 'Este mês' }, { value: 'ano', label: 'Este ano' }]} />
                {pYears.length > 0 && <FilterSelect label="Ano" value={year} onChange={setYear} options={pYears.map((y) => ({ value: y, label: y }))} />}
              </>
            )}
            {showGenre && (tab === 'escrever' || !general) && <GenreFilter genres={genres} kind={genreKind} value={genreF} onChange={setGenreF} />}
          </div>
        </div>
      )}
      {tab === 'escritas' && viewIds.length > 1 && <ViewTabs label="Jeito de ver as escritas" options={OPTIONS} enabled={viewIds} value={view} onChange={setPicked} />}
      {tab === 'escrever' && pViewIds.length > 1 && <ViewTabs label="Jeito de ver o que falta escrever" options={OPTIONS} enabled={pViewIds} value={pView} onChange={setPPicked} />}

      {tab === 'resumo' ? null : tab === 'escrever' && pView === 'feature' && !rq.isLoading && pendingShown.length ? (
        <section aria-label="Para escrever">
          <ul className="rv-waits">
            {pendingShown.map((p) => (
              <ReviewWait
                key={p.key}
                d={{ name: p.label, kind: p.sub, color: KIND_HEX[p.kind], image: p.poster, meta: p.draft ? 'começada' : endedLabel(p.date, today, verb(p.kind)) }}
                onWrite={() => setWriter(p.target)}
                draft={p.draft}
                onSee={() => see(p.target.ref)}
              />
            ))}
          </ul>
        </section>
      ) : tab === 'escrever' ? (
        <PendingViews
          view={pView}
          views={pViews}
          loading={rq.isLoading}
          rows={pendingShown}
          empty={pending.length ? 'Nada com este filtro.' : emptyPending}
          today={today}
          describe={(p) => [p.sub, p.draft ? 'começada' : endedLabel(p.date, today, verb(p.kind))].filter(Boolean).join(' · ')}
          color={(p) => KIND_COLOR[p.kind]}
          group={(p) => ({ key: p.kind, label: KIND_LABELS[p.kind], color: KIND_COLOR[p.kind] })}
          onWrite={(p) => setWriter(p.target)}
        />
      ) : onlyFood ? (
        cookedShown.length ? cookedList : <p className="m-0 text-sm text-muted">Nada com este filtro.</p>
      ) : !isOwn(view) ? (
        <ForeignView key={view} id={view} data={NO_DATES} today={today} options={views.optionsOf(view)} setOptions={(p) => views.setOptions(view, p)} items={doneShown.map(gItemOf)} />
      ) : rq.isLoading ? (
        <p className="m-0 text-sm text-muted">Carregando…</p>
      ) : view === 'feature' && (doneShown.length > 0 || ratedShown.length > 0 || cookedShown.length > 0) ? (
        <section className="flex flex-col gap-4" aria-label="Escritas">
          {!onlyTracks && first?.head && <ReviewFeature d={featureOf(first.head)} onRead={() => read(first.head!)} see={{ label: SEE[first.head.review.targetType], go: () => see(first.head!.review) }} />}
          {!onlyTracks && first?.head && inside(first)}
          {!onlyTracks && singles.length > 0 && <ul className="rv-lines">{singles.map((g) => mini(g.head!))}</ul>}
          {!onlyTracks &&
            families.map((g) => (
              <section key={g.key} className="flex flex-col gap-3" aria-label={g.name}>
                <div className="pm-tt">
                  <h2>{g.name}</h2>
                </div>
                {g.head && <ul className="rv-lines">{mini(g.head)}</ul>}
                {inside(g)}
              </section>
            ))}
          {!onlyTracks && cookedShown.length > 0 && (
            <section className="flex flex-col gap-3" aria-label="Receitas">
              <div className="pm-tt">
                <h2>Receitas</h2>
              </div>
              {cookedList}
            </section>
          )}
          {onlyTracks && (
            <ul className="rv-lines" aria-label="Músicas avaliadas">
              {ratedShown.map(trackCard)}
            </ul>
          )}
        </section>
      ) : doneShown.length === 0 ? (
        <section className="card" aria-label="Escritas">
          <EmptyState title={done.length ? 'Nada com este filtro' : 'Nenhuma avaliação escrita ainda'}>
            <p className="m-0">As avaliações concluídas aparecem aqui, da mais nova para a mais antiga.</p>
          </EmptyState>
        </section>
      ) : view === 'table' ? (
        reviewSheet('table', views.optionsOf('table').nt as NotionSettings | undefined, (nt) => views.setOptions('table', { nt }))
      ) : view === 'posters' ? (
        <GroupList id="avaliacoes" items={doneShown} name={(d) => d.label} rowKey={(d) => d.key} count={['avaliação', 'avaliações']} facts={[{ label: 'Tipo', of: (d) => d.target.kindLabel }, { label: 'Nota', of: (d) => d.review.rating }, { label: 'Ano', of: (d) => d.date?.slice(0, 4) }]}>
          {(list) => (
        <section className="rv-posters" aria-label="Escritas">
          {list.map((d) => (
            <div key={d.key} className="relative">
              <button type="button" className={d.hard ? 'rv-poster is-hard' : 'rv-poster'} onClick={() => read(d)}>
                <Front hard={d.hard} poster={d.poster} label={d.label} />
                <b>{d.label}</b>
                <Stars value={d.review.rating} className="stars-sm" />
              </button>
              <EditPencil title={d.label} onClick={() => setWriter(d.target)} className="pencil-over" />
            </div>
          ))}
        </section>
          )}
        </GroupList>
      ) : view === 'cards' ? (
        <GroupList id="avaliacoes" items={doneShown} name={(d) => d.label} rowKey={(d) => d.key} count={['avaliação', 'avaliações']} facts={[{ label: 'Tipo', of: (d) => d.target.kindLabel }, { label: 'Nota', of: (d) => d.review.rating }, { label: 'Ano', of: (d) => d.date?.slice(0, 4) }]}>
          {(list) => (
        <section className="rv-cards" aria-label="Escritas">
          {list.map((d) => (
            <div key={d.key} className="relative">
              <button type="button" className="rv-card" onClick={() => read(d)}>
                <Front hard={d.hard} poster={d.poster} label={d.label} small />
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
          )}
        </GroupList>
      ) : listStyleOf(views.optionsOf('list')) === 'notion' ? (
        <>
          <ListStyleSwitch value="notion" onChange={(v) => views.setOptions('list', { listStyle: v })} />
          {reviewSheet('list', views.optionsOf('list').ntl as NotionSettings | undefined, (ntl) => views.setOptions('list', { ntl }))}
        </>
      ) : (
        <>
        <ListStyleSwitch value="cor" onChange={(v) => views.setOptions('list', { listStyle: v })} />
        <section aria-label="Escritas">
        <ColorList label="Escritas">
          {doneShown.map((d) => (
            <ColorRow
              key={d.key}
              color={KIND_COLOR[d.kind]}
              title={d.label}
              cover={d.poster ?? null}
              onOpen={() => read(d)}
              chips={[d.sub, d.review.rating ? <span key="nota" className="c-row-chip"><Stars value={d.review.rating} className="stars-sm" /></span> : null, d.date ? dayMonth(d.date) : null, d.review.answers.frase ? `“${d.review.answers.frase}”` : null]}
              onEdit={() => setWriter(d.target)}
            />
          ))}
        </ColorList>
        </section>
        </>
      )}
      <ReviewWriter target={writer} onClose={() => setWriter(null)} />
    </>
  )
}

type PViews = ReturnType<typeof usePageViews<RView>>

/** Para escrever: lista, tabela, pôsteres, cartões e as outras visualizações, com o botão Escrever (ou Continuar). */
function PendingViews({ view, views, loading, rows, empty, today, describe, color, group, onWrite }: { view: RView; views: PViews; loading: boolean; rows: Item[]; empty: string; today: string; describe: (p: Item) => string; color: (p: Item) => string; group: (p: Item) => GItem['group']; onWrite: (p: Item) => void }) {
  const write = (p: Item, size: 'sm' | undefined = 'sm') => (
    <Button size={size} onClick={() => onWrite(p)}>
      {p.draft ? 'Continuar' : 'Escrever'}
    </Button>
  )
  if (!isOwn(view))
    return (
      <ForeignView
        key={view}
        id={view}
        data={NO_DATES}
        today={today}
        options={views.optionsOf(view)}
        setOptions={(o) => views.setOptions(view, o)}
        items={rows.map((p) => ({ key: p.key, props: { scope: 'avaliacao', id: p.key }, title: p.label, color: color(p), image: p.poster ?? null, status: { label: p.draft ? 'Começada' : 'Para escrever' }, facts: [{ label: 'Tipo', value: p.sub }, ...(p.date ? [{ label: 'Terminou', value: dayMonth(p.date) }] : [])], group: group(p), onOpen: () => onWrite(p) }))}
      />
    )
  if (loading) return <p className="m-0 text-sm text-muted">Carregando…</p>
  if (!rows.length)
    return (
      <section className="card" aria-label="Para escrever">
        <p className="m-0 text-sm text-muted">{empty}</p>
      </section>
    )
  const sheet = (layout: 'table' | 'list', key: 'nt' | 'ntl') => (
    <NotionTable
      props="avaliacao"
      label="Para escrever"
      layout={layout}
      stored={views.optionsOf(layout)[key] as NotionSettings | undefined}
      onStore={(v) => views.setOptions(layout, { [key]: v })}
      rows={rows}
      rowKey={(p) => p.key}
      rowStyle={(p) => ({ '--p': color(p) }) as React.CSSProperties}
      searchText={(p) => `${p.label} ${p.sub}`}
      countLabel={(n) => (n === 1 ? '1 para escrever' : `${n} para escrever`)}
      columns={[
        textCol<Item>('title', 'Título', (p) => p.label, {
          fixed: true,
          group: undefined,
          filter: undefined,
          cell: (p) => (
            <button type="button" className="rv-open" onClick={() => onWrite(p)}>
              <Poster src={p.poster} title={p.label} className="poster-xs" />
              <b>{p.label}</b>
            </button>
          ),
        }),
        textCol<Item>('sub', 'Tipo', (p) => p.sub, { cell: (p) => <span className="text-muted">{p.sub}</span> }),
        textCol<Item>('state', 'Estado', (p) => (p.draft ? 'Começada' : 'Ainda não começada')),
        textCol<Item>('date', 'Terminou', (p) => p.date, { group: undefined, filter: undefined, cell: (p) => <span className="tabular-nums text-muted">{p.date ? dayMonth(p.date) : ''}</span> }),
        textCol<Item>('go', '', () => '', { group: undefined, filter: undefined, cell: (p) => write(p) }),
      ]}
    />
  )
  if (view === 'table') return sheet('table', 'nt')
  if (view === 'posters')
    return (
      <section className="rv-posters" aria-label="Para escrever">
        {rows.map((p) => (
          <div key={p.key} className={p.hard ? 'rv-poster is-hard' : 'rv-poster'}>
            <button type="button" className="contents" onClick={() => onWrite(p)} aria-label={`${p.draft ? 'Continuar' : 'Escrever'}: ${p.label}`}>
              <Front hard={p.hard} poster={p.poster} label={p.label} />
            </button>
            <b>{p.label}</b>
            <span className="text-xs text-muted">{p.draft ? 'começada' : endedLabel(p.date, today)}</span>
            {write(p)}
          </div>
        ))}
      </section>
    )
  if (view === 'cards')
    return (
      <section className="rv-cards" aria-label="Para escrever">
        {rows.map((p) => (
          <div key={p.key} className="rv-card">
            <Front hard={p.hard} poster={p.poster} label={p.label} small />
            <span className="flex min-w-0 flex-col items-start gap-1 text-left">
              <span className="text-[0.7rem] font-semibold uppercase tracking-wide text-muted">{p.sub}</span>
              <b className="rv-card-title">{p.label}</b>
              <span className="text-xs text-muted">{describe(p)}</span>
              {write(p)}
            </span>
          </div>
        ))}
      </section>
    )
  if (listStyleOf(views.optionsOf('list')) === 'notion')
    return (
      <>
        <ListStyleSwitch value="notion" onChange={(v) => views.setOptions('list', { listStyle: v })} />
        {sheet('list', 'ntl')}
      </>
    )
  return (
    <>
      <ListStyleSwitch value="cor" onChange={(v) => views.setOptions('list', { listStyle: v })} />
      <section aria-label="Para escrever">
      <ColorList label="Para escrever">
        {rows.map((p) => (
          <ColorRow key={p.key} color={color(p)} title={p.label} cover={p.poster ?? null} onOpen={() => onWrite(p)} chips={[p.draft ? 'Começada' : 'Para escrever', describe(p)]} extra={write(p)} />
        ))}
      </ColorList>
      </section>
    </>
  )
}

const SUB_SUMMARY: Record<'escritas' | 'escrever', string> = {
  escritas: 'As avaliações que você já escreveu, da mais nova para a mais antiga.',
  escrever: 'O que você terminou e ainda não avaliou. Os rascunhos aparecem primeiro.',
}

/** Uma página de Avaliações. A geral abre no resumo, com Escritas e Para escrever como subpáginas; as outras abrem nas abas. */
export function ReviewsPageShell({ pageKey, scope, emptyPending, top, replace }: { pageKey: string; scope: HubKind[]; emptyPending: string; top?: React.ReactNode; replace?: React.ReactNode }) {
  const page = pageByKey(pageKey)!
  const rs = useSearch({ strict: false }) as ReviewSearch
  const withSummary = pageKey === 'avaliacoes'
  const sub = withSummary ? REVIEW_SUBPAGES.find((r) => r.aba === rs.aba) : undefined
  const header = sub ? { ...page, label: sub.label, summary: SUB_SUMMARY[sub.aba], parent: page.key } : page
  const [search, setSearch] = useState('')
  return (
    <>
      <PageHeader page={header} />
      <div className="mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36">
        {top}
        {replace ?? (
          <>
            <ReviewsHub scope={scope} emptyPending={emptyPending} withSummary={withSummary} search={search} onSearch={setSearch} />
          </>
        )}
      </div>
    </>
  )
}
