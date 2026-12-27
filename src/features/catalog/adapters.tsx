import { BOOK_STATUS_LABELS } from '@/domain/books'
import { PLACE_STATUS_LABELS, PRIORITY_LABELS, WISH_STATUS_LABELS, type Book, type Genre, type Hobby, type Place, type Title, type TitleKind, type WishlistItem } from '@/domain/entities'
import type { CalendarData } from '@/domain/calendar'
import { wishCatIdOf, wishGroupOf, type WishCat } from '@/domain/wishlist'
import { genrePair } from '@/domain/genres'
import { HOBBY_STATUS_LABELS } from '@/domain/hobbies'
import { pillarVar } from '@/domain/pillars'
import { statusLabel } from '@/domain/watch'
import type { GItem } from './ItemViews'
import { BookStatusChip, HobbyStatusChip, PlaceStatusChip, TitleStatusChip, WishStatusChip } from './StatusChips'

/**
 * As coisas de cada página no formato das visões gerais (Planilha, Cartão com capa, Pôsteres…).
 * A cor é a do gênero (filmes, livros), a do pilar (hobbies) ou a principal.
 */
const EMPTY: never[] = []
/** Páginas sem datas: as visões gerais recebem as coisas da página em `items`. */
export const NO_DATES: CalendarData = { events: EMPTY, eventLogs: EMPTY, tasks: EMPTY, taskLogs: EMPTY, routine: EMPTY, routineLogs: EMPTY, habits: EMPTY, habitLogs: EMPTY }

const STATUS_COLOR: Record<string, string> = {
  caminho: 'var(--v-status-em-andamento)',
  quero: 'var(--v-status-pendente)',
  assistindo: 'var(--v-status-em-andamento)',
  lendo: 'var(--v-status-em-andamento)',
  praticando: 'var(--v-status-em-andamento)',
  planejado: 'var(--v-status-em-andamento)',
  finalizado: 'var(--v-status-concluido)',
  lido: 'var(--v-status-concluido)',
  visitado: 'var(--v-status-concluido)',
  pausado: 'var(--v-status-pausado)',
  pesquisando: 'var(--v-status-em-andamento)',
  comprado: 'var(--v-status-concluido)',
  abandonado: 'var(--v-status-cancelado)',
}
const stars = (n: number | null | undefined) => (n ? '★'.repeat(Math.round(n)) : null)
const fact = (label: string, value: string | number | null | undefined) => (value === null || value === undefined || value === '' ? [] : [{ label, value: String(value) }])
export const genreText = (genres: Genre[], ids: string[]) => {
  const { genre, sub } = genrePair(genres, ids)
  return { text: [genre?.name, sub?.name].filter(Boolean).join(' › '), color: sub?.color ?? genre?.color ?? null }
}

export function titleItem(t: Title, genres: Genre[], kind: TitleKind, onOpen: () => void, onEdit?: () => void): GItem {
  const g = genreText(genres, t.genreIds)
  return {
    props: { scope: 'titulo', id: t.id },
    favorite: !!t.favorite,
    key: t.id,
    title: t.title,
    color: g.color ?? 'var(--v-brand)',
    image: t.poster,
    status: { label: statusLabel(t.status, kind), color: STATUS_COLOR[t.status] },
    edit: <TitleStatusChip title={t} />,
    facts: [...fact('Ano', t.year), ...fact('Gênero', g.text), ...fact('Onde', t.platform), ...fact('Nota', stars(t.rating))],
    note: t.synopsis ?? null,
    group: g.text ? { key: g.text, label: g.text, color: g.color ?? 'var(--v-brand)' } : null,
    onOpen,
    onEdit,
  }
}

export function bookItem(b: Book, genres: Genre[], onOpen: () => void, onEdit?: () => void): GItem {
  const g = genreText(genres, b.genreIds)
  return {
    props: { scope: 'livro', id: b.id },
    favorite: !!b.favorite,
    key: b.id,
    title: b.title,
    color: g.color ?? 'var(--v-brand)',
    image: b.cover,
    status: { label: BOOK_STATUS_LABELS[b.status], color: STATUS_COLOR[b.status] },
    edit: <BookStatusChip book={b} />,
    facts: [...fact('Autor', b.author), ...fact('Ano', b.year), ...fact('Gênero', g.text), ...fact('Páginas', b.pages), ...fact('Nota', stars(b.rating))],
    note: b.synopsis ?? null,
    group: g.text ? { key: g.text, label: g.text, color: g.color ?? 'var(--v-brand)' } : null,
    onOpen,
    onEdit,
  }
}

export function hobbyItem(h: Hobby, onOpen: () => void, onEdit?: () => void): GItem {
  return {
    props: { scope: 'hobby', id: h.id },
    favorite: !!h.favorite,
    key: h.id,
    title: h.name,
    color: h.pillar ? pillarVar(h.pillar) : 'var(--v-brand)',
    pillar: h.pillar ?? null,
    image: h.cover ?? h.photos[0]?.ref ?? null,
    status: { label: HOBBY_STATUS_LABELS[h.status], color: STATUS_COLOR[h.status] },
    edit: <HobbyStatusChip hobby={h} />,
    facts: [...fact('Categoria', h.category), ...fact('Última vez', h.lastPracticed), ...fact('Fotos', h.photos.length || null)],
    note: h.description ?? null,
    onOpen,
    onEdit,
  }
}

export function placeItem(p: Place, onOpen: () => void, onEdit?: () => void): GItem {
  return {
    props: { scope: 'lugar', id: p.id },
    favorite: !!p.favorite,
    key: p.id,
    title: p.name,
    color: STATUS_COLOR[p.status] ?? 'var(--v-brand)',
    image: p.photo ?? p.photos[0] ?? null,
    status: { label: PLACE_STATUS_LABELS[p.status], color: STATUS_COLOR[p.status] },
    edit: <PlaceStatusChip place={p} />,
    facts: [...fact('Tipo', p.kind), ...fact('Cidade', p.city), ...fact('Preço', p.price), ...fact('Nota', stars(p.rating))],
    note: p.notes ?? null,
    group: p.kind ? { key: p.kind, label: p.kind, color: 'var(--v-brand)' } : null,
    onOpen,
    onEdit,
  }
}

const priceText = (v: number | null | undefined) => (v == null ? null : v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }))

export function wishItem(w: WishlistItem, hobbies: Hobby[], onOpen: () => void, onToggle: (done: boolean) => void, cats?: WishCat[], onEdit?: () => void): GItem {
  const g = wishGroupOf(w.area, hobbies, cats)
  const hobby = g.hobbyId ? hobbies.find((h) => h.id === g.hobbyId) : null
  const catColor = cats?.find((c) => c.id === wishCatIdOf(g))?.color
  const color = catColor ?? (g.kind === 'casa' ? 'var(--v-brand)' : hobby?.pillar ? pillarVar(hobby.pillar) : 'var(--v-no-pillar)')
  return {
    key: w.id,
    props: { scope: 'desejo', id: w.id },
    favorite: !!w.favorite,
    title: w.title,
    color,
    pillar: hobby?.pillar ?? null,
    image: w.image ?? null,
    status: { label: WISH_STATUS_LABELS[w.status], color: STATUS_COLOR[w.status] },
    edit: <WishStatusChip item={w} />,
    facts: [...fact('Preço', priceText(w.price)), ...fact('Loja', w.store), ...fact('De onde', g.kind === 'hobby' ? `Hobby · ${g.label}` : g.label), ...fact('Prioridade', w.priority ? PRIORITY_LABELS[w.priority] : null)],
    note: w.notes ?? null,
    group: { key: g.key, label: g.kind === 'hobby' ? `Hobby · ${g.label}` : g.label, color },
    done: w.status === 'comprado',
    onToggle,
    onOpen,
    onEdit,
  }
}
