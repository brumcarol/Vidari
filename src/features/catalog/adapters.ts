import { BOOK_STATUS_LABELS } from '@/domain/books'
import { PLACE_STATUS_LABELS, type Book, type Genre, type Hobby, type Place, type Title, type TitleKind } from '@/domain/entities'
import { genrePair } from '@/domain/genres'
import { HOBBY_STATUS_LABELS } from '@/domain/hobbies'
import { pillarVar } from '@/domain/pillars'
import { statusLabel } from '@/domain/watch'
import type { GItem } from './ItemViews'

/**
 * As coisas de cada página no formato das visões gerais (Planilha, Cartão com capa, Pôsteres…).
 * A cor é a do gênero (filmes, livros), a do pilar (hobbies) ou a principal.
 */
const STATUS_COLOR: Record<string, string> = {
  quero: 'var(--v-status-pendente)',
  assistindo: 'var(--v-status-em-andamento)',
  lendo: 'var(--v-status-em-andamento)',
  praticando: 'var(--v-status-em-andamento)',
  planejado: 'var(--v-status-em-andamento)',
  finalizado: 'var(--v-status-concluido)',
  lido: 'var(--v-status-concluido)',
  visitado: 'var(--v-status-concluido)',
  pausado: 'var(--v-status-pausado)',
  abandonado: 'var(--v-status-cancelado)',
}
const stars = (n: number | null | undefined) => (n ? '★'.repeat(Math.round(n)) : null)
const fact = (label: string, value: string | number | null | undefined) => (value === null || value === undefined || value === '' ? [] : [{ label, value: String(value) }])
const genreText = (genres: Genre[], ids: string[]) => {
  const { genre, sub } = genrePair(genres, ids)
  return { text: [genre?.name, sub?.name].filter(Boolean).join(' › '), color: sub?.color ?? genre?.color ?? null }
}

export function titleItem(t: Title, genres: Genre[], kind: TitleKind, onOpen: () => void): GItem {
  const g = genreText(genres, t.genreIds)
  return {
    key: t.id,
    title: t.title,
    color: g.color ?? 'var(--v-brand)',
    image: t.poster,
    status: { label: statusLabel(t.status, kind), color: STATUS_COLOR[t.status] },
    facts: [...fact('Ano', t.year), ...fact('Gênero', g.text), ...fact('Onde', t.platform), ...fact('Nota', stars(t.rating))],
    note: t.synopsis ?? null,
    group: g.text ? { key: g.text, label: g.text, color: g.color ?? 'var(--v-brand)' } : null,
    onOpen,
  }
}

export function bookItem(b: Book, genres: Genre[], onOpen: () => void): GItem {
  const g = genreText(genres, b.genreIds)
  return {
    key: b.id,
    title: b.title,
    color: g.color ?? 'var(--v-brand)',
    image: b.cover,
    status: { label: BOOK_STATUS_LABELS[b.status], color: STATUS_COLOR[b.status] },
    facts: [...fact('Autor', b.author), ...fact('Ano', b.year), ...fact('Gênero', g.text), ...fact('Páginas', b.pages), ...fact('Nota', stars(b.rating))],
    note: b.synopsis ?? null,
    group: g.text ? { key: g.text, label: g.text, color: g.color ?? 'var(--v-brand)' } : null,
    onOpen,
  }
}

export function hobbyItem(h: Hobby, onOpen: () => void): GItem {
  return {
    key: h.id,
    title: h.name,
    color: h.pillar ? pillarVar(h.pillar) : 'var(--v-brand)',
    pillar: h.pillar ?? null,
    image: h.cover ?? h.photos[0]?.ref ?? null,
    status: { label: HOBBY_STATUS_LABELS[h.status], color: STATUS_COLOR[h.status] },
    facts: [...fact('Categoria', h.category), ...fact('Última vez', h.lastPracticed), ...fact('Fotos', h.photos.length || null)],
    note: h.description ?? null,
    onOpen,
  }
}

export function placeItem(p: Place, onOpen: () => void): GItem {
  return {
    key: p.id,
    title: p.name,
    color: STATUS_COLOR[p.status] ?? 'var(--v-brand)',
    image: p.photo ?? p.photos[0] ?? null,
    status: { label: PLACE_STATUS_LABELS[p.status], color: STATUS_COLOR[p.status] },
    facts: [...fact('Tipo', p.kind), ...fact('Cidade', p.city), ...fact('Preço', p.price), ...fact('Nota', stars(p.rating))],
    note: p.notes ?? null,
    group: p.kind ? { key: p.kind, label: p.kind, color: 'var(--v-brand)' } : null,
    onOpen,
  }
}
