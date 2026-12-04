import type { Book, Draw, DrawTarget, Genre, Hobby, Title } from './entities'
import { familyIds, genrePair } from './genres'
import { agoLabel, fmtMinutes } from './hobbies'

/**
 * Sorteio: um joguinho de cartas para escolher o que ver, ler ou praticar.
 * Em "Geral" entram filmes, séries, livros e hobbies; ou só um tipo.
 * "Sortear de novo" tira a carta da rodada. "Bora!" passa para Assistindo, Lendo ou Praticando.
 */

export type DrawKind = 'geral' | DrawTarget
export const DRAW_KIND_LABELS: Record<DrawKind, string> = { geral: 'Geral', filme: 'Filme', serie: 'Série', livro: 'Livro', hobby: 'Hobby' }
export const DRAW_VERB: Record<DrawTarget, string> = { filme: 'Assistindo', serie: 'Assistindo', livro: 'Lendo', hobby: 'Praticando' }

export interface DrawCard {
  type: DrawTarget
  id: string
  title: string
  image: string | null
  info: string
  genreIds: string[]
  minutes: number | null
  platform: string | null
  /** está em "Quero" (ou pausado, no caso do hobby) */
  want: boolean
  /** já está em andamento (Assistindo, Lendo, Praticando) */
  active: boolean
}

export interface DrawFilters {
  kind: DrawKind
  onlyWant: boolean
  genreId: string
  maxMinutes: number | null
  platform: string
}

export function drawCards(src: { titles: Title[]; books: Book[]; hobbies: Hobby[]; genres: Genre[] }, today: string): DrawCard[] {
  const gName = (ids: string[]) => genrePair(src.genres, ids).genre?.name
  const titles = src.titles.map<DrawCard>((t) => ({
    type: t.kind,
    id: t.id,
    title: t.title,
    image: t.poster ?? null,
    info: [t.kind === 'filme' ? 'Filme' : 'Série', gName(t.genreIds), t.kind === 'serie' ? (t.seasons.length ? `${t.seasons.length} ${t.seasons.length === 1 ? 'temporada' : 'temporadas'}` : null) : t.minutes ? fmtMinutes(t.minutes) : null, t.platform].filter(Boolean).join(' · '),
    genreIds: t.genreIds,
    minutes: t.kind === 'filme' ? (t.minutes ?? null) : null,
    platform: t.platform?.trim() || null,
    want: t.status === 'quero',
    active: t.status === 'assistindo',
  }))
  const books = src.books.map<DrawCard>((b) => ({
    type: 'livro',
    id: b.id,
    title: b.title,
    image: b.cover ?? null,
    info: ['Livro', b.author, gName(b.genreIds), b.pages ? `${b.pages} páginas` : null].filter(Boolean).join(' · '),
    genreIds: b.genreIds,
    minutes: null,
    platform: null,
    want: b.status === 'quero',
    active: b.status === 'lendo',
  }))
  const hobbies = src.hobbies.map<DrawCard>((h) => {
    const ago = agoLabel(h.lastPracticed, today)
    return {
      type: 'hobby',
      id: h.id,
      title: h.name,
      image: h.cover || [...h.photos].sort((a, b) => (a.date ?? '').localeCompare(b.date ?? '')).at(-1)?.ref || null,
      info: ['Hobby', h.category, ago ? `última vez ${ago}` : null].filter(Boolean).join(' · '),
      genreIds: [],
      minutes: null,
      platform: null,
      want: h.status !== 'praticando',
      active: h.status === 'praticando',
    }
  })
  return [...titles, ...books, ...hobbies]
}

/**
 * As cartas que entram na rodada.
 * Gênero: só quem tem o gênero (hobbies ficam de fora). Plataforma: só filmes e séries dessa plataforma.
 * Tempo: tira os filmes mais longos (sem duração anotada continua valendo).
 */
export function drawPool(cards: DrawCard[], f: DrawFilters, genres: Genre[], removed: ReadonlySet<string> = new Set()): DrawCard[] {
  const gIds = f.genreId ? familyIds(genres, f.genreId) : null
  return cards.filter(
    (c) =>
      (f.kind === 'geral' || c.type === f.kind) &&
      !removed.has(c.id) &&
      (f.onlyWant ? c.want : true) &&
      (!gIds || c.genreIds.some((id) => gIds.has(id))) &&
      (f.maxMinutes === null || c.minutes === null || c.minutes <= f.maxMinutes) &&
      (!f.platform || c.platform === f.platform),
  )
}

/** Uma carta ao acaso (rand em [0, 1)). */
export function pickCard<T>(pool: T[], rand: number = Math.random()): T | null {
  return pool.length ? pool[Math.min(pool.length - 1, Math.floor(rand * pool.length))]! : null
}

/** Os últimos sorteios, do mais novo para o mais velho. */
export const recentDraws = (draws: Draw[], n = 6) => [...draws].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, n)
