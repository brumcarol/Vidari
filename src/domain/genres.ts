import type { Book, Genre, MediaKind, Title } from './entities'

/**
 * Gêneros e subgêneros. Filmes, séries e livros guardam os ids em `genreIds` (gênero e subgênero juntos);
 * a página Gêneros conta o que está ligado a cada um e quanto ela já consumiu (filmes e séries finalizados, livros lidos).
 */

export const topGenres = (all: Genre[]) => all.filter((g) => !g.parentId).sort(byPos)
export const subsOf = (all: Genre[], id: string) => all.filter((g) => g.parentId === id).sort(byPos)
const byPos = (a: Genre, b: Genre) => a.position - b.position || a.name.localeCompare(b.name, 'pt-BR')

/** Ids que contam para um gênero: ele e, se for gênero principal, os subgêneros. */
export function familyIds(all: Genre[], id: string): Set<string> {
  return new Set([id, ...all.filter((g) => g.parentId === id).map((g) => g.id)])
}

type Linked = { genreIds: string[] }
const linkedTo = <T extends Linked>(items: T[], ids: Set<string>) => items.filter((i) => i.genreIds.some((g) => ids.has(g)))

export interface GenreCount {
  filmes: number
  series: number
  livros: number
  /** músicas e álbuns da página Música */
  musicas: number
  /** já consumidos: filmes e séries finalizados, livros lidos */
  vistos: { filmes: number; series: number; livros: number }
  media: number | null
  titles: Title[]
  books: Book[]
}

export function genreCount(all: Genre[], id: string, titles: Title[], books: Book[], music: Linked[] = []): GenreCount {
  const ids = familyIds(all, id)
  const t = linkedTo(titles, ids)
  const b = linkedTo(books, ids)
  const done = [...t.filter((x) => x.status === 'finalizado'), ...b.filter((x) => x.status === 'lido')]
  const rated = done.filter((x) => x.rating)
  return {
    filmes: t.filter((x) => x.kind === 'filme').length,
    series: t.filter((x) => x.kind === 'serie').length,
    livros: b.length,
    musicas: linkedTo(music, ids).length,
    vistos: { filmes: t.filter((x) => x.kind === 'filme' && x.status === 'finalizado').length, series: t.filter((x) => x.kind === 'serie' && x.status === 'finalizado').length, livros: b.filter((x) => x.status === 'lido').length },
    media: rated.length ? rated.reduce((n, x) => n + (x.rating ?? 0), 0) / rated.length : null,
    titles: t,
    books: b,
  }
}

/** "9 filmes · 4 séries · 7 livros" (só o que vale para o gênero). */
export function countLine(c: Pick<GenreCount, 'filmes' | 'series' | 'livros'> & { musicas?: number }, applies: MediaKind[] = ['filme', 'serie', 'livro']) {
  const parts: string[] = []
  if (applies.includes('filme')) parts.push(`${c.filmes} ${c.filmes === 1 ? 'filme' : 'filmes'}`)
  if (applies.includes('serie')) parts.push(`${c.series} ${c.series === 1 ? 'série' : 'séries'}`)
  if (applies.includes('livro')) parts.push(`${c.livros} ${c.livros === 1 ? 'livro' : 'livros'}`)
  if (applies.includes('musica')) parts.push(`${c.musicas ?? 0} ${c.musicas === 1 ? 'música' : 'músicas'}`)
  return parts.join(' · ')
}

/** Gênero principal e subgênero de um título (os primeiros escolhidos), para mostrar no cartão. */
export function genrePair(all: Genre[], ids: string[]): { genre: Genre | null; sub: Genre | null } {
  const chosen = ids.map((id) => all.find((g) => g.id === id)).filter((g): g is Genre => !!g)
  const sub = chosen.find((g) => g.parentId) ?? null
  const genre = chosen.find((g) => !g.parentId) ?? (sub ? (all.find((g) => g.id === sub.parentId) ?? null) : null)
  return { genre, sub }
}

/** Os gêneros que mais aparecem entre estes títulos (o principal de cada um). */
export function topGenresOf(all: Genre[], items: Linked[], n = 3): { genre: Genre; count: number }[] {
  const counts = new Map<string, number>()
  for (const i of items) {
    const tops = new Set(i.genreIds.map((id) => all.find((g) => g.id === id)).filter((g): g is Genre => !!g).map((g) => g.parentId ?? g.id))
    for (const id of tops) counts.set(id, (counts.get(id) ?? 0) + 1)
  }
  return [...counts.entries()]
    .map(([id, count]) => ({ genre: all.find((g) => g.id === id)!, count }))
    .filter((x) => x.genre)
    .sort((a, b) => b.count - a.count || a.genre.name.localeCompare(b.genre.name, 'pt-BR'))
    .slice(0, n)
}

/** Cor do cartão do gênero (a partir do nome), em degradê escuro. */
export function genreHue(name: string) {
  return [...name].reduce((n, c) => n * 31 + c.charCodeAt(0), 7) % 360
}

/**
 * Lista pronta (só os nomes, sem títulos): ela edita, apaga ou cria os seus.
 * Cada linha: nome, onde vale (f = filme, s = série, l = livro, m = música) e subgêneros.
 */
export const STARTER_GENRES: { name: string; applies: string; subs: string[] }[] = [
  { name: 'Suspense', applies: 'fsl', subs: ['Psicológico', 'Policial', 'Thriller doméstico', 'Mistério aconchegante', 'Espionagem', 'Gótico'] },
  { name: 'Romance', applies: 'fsl', subs: ['Comédia romântica', 'Romance de época', 'Dark romance', 'Jovem adulto', 'Inimigos que se apaixonam', 'Romance lento'] },
  { name: 'Fantasia', applies: 'fsl', subs: ['Alta fantasia', 'Fantasia urbana', 'Romantasia', 'Mitologia', 'Contos de fadas'] },
  { name: 'Ficção científica', applies: 'fsl', subs: ['Distopia', 'Space opera', 'Cyberpunk', 'Viagem no tempo'] },
  { name: 'Terror', applies: 'fsl', subs: ['Sobrenatural', 'Slasher', 'Terror psicológico', 'Folk horror'] },
  { name: 'Drama', applies: 'fsl', subs: ['Familiar', 'Histórico', 'Biográfico', 'Amadurecimento'] },
  { name: 'Comédia', applies: 'fs', subs: ['Sitcom', 'Comédia dramática', 'Paródia'] },
  { name: 'Aventura', applies: 'fsl', subs: [] },
  { name: 'Ação', applies: 'fs', subs: [] },
  { name: 'Animação', applies: 'fs', subs: ['Anime'] },
  { name: 'Documentário', applies: 'fs', subs: ['True crime', 'Natureza'] },
  { name: 'Musical', applies: 'fs', subs: [] },
  { name: 'Clássicos', applies: 'l', subs: [] },
  { name: 'Não ficção', applies: 'l', subs: ['Autoajuda', 'Biografia', 'História', 'Ensaios'] },
  { name: 'Poesia', applies: 'l', subs: [] },
  { name: 'MPB', applies: 'm', subs: ['Bossa nova', 'Tropicália', 'Nova MPB'] },
  { name: 'Rock', applies: 'm', subs: ['Indie', 'Alternativo', 'Clássico'] },
  { name: 'Pop', applies: 'm', subs: [] },
  { name: 'Folk', applies: 'm', subs: ['Indie folk'] },
  { name: 'Lo-fi', applies: 'm', subs: [] },
  { name: 'Clássica', applies: 'm', subs: ['Piano', 'Orquestra'] },
  { name: 'Jazz', applies: 'm', subs: [] },
  { name: 'Eletrônica', applies: 'm', subs: ['Ambient', 'House'] },
  { name: 'Samba e pagode', applies: 'm', subs: [] },
  { name: 'Rap e hip-hop', applies: 'm', subs: [] },
  { name: 'Trilha sonora', applies: 'm', subs: [] },
]

export const appliesFromCode = (code: string): MediaKind[] => [...(code.includes('f') ? ['filme' as const] : []), ...(code.includes('s') ? ['serie' as const] : []), ...(code.includes('l') ? ['livro' as const] : []), ...(code.includes('m') ? ['musica' as const] : [])]

/** Perguntas guiadas para descrever um gênero ou subgênero (as respostas ficam em `answers`). */
export const GENRE_QUESTIONS: { id: string; q: string }[] = [
  { id: 'explicar', q: 'Como você explicaria este gênero para alguém?' },
  { id: 'sentimento', q: 'Qual sentimento ele te dá?' },
  { id: 'estetica', q: 'Que cores, lugares e roupas lembram ele?' },
  { id: 'sentidos', q: 'Que cheiro, estação do ano e hora do dia?' },
  { id: 'essencial', q: 'Quais elementos não podem faltar?' },
  { id: 'nao-gosto', q: 'O que você não gosta nele?' },
  { id: 'primeiro', q: 'Qual foi o primeiro que você viu ou leu?' },
  { id: 'humor', q: 'Para qual humor ele é bom?' },
  { id: 'diferenca', q: 'Como ele se diferencia dos parecidos?' },
]

/** Cor do gênero: a escolhida, senão a do gênero principal, senão uma cor calma a partir do nome. */
export function genreColor(all: Genre[], g: Genre): string {
  if (g.color) return g.color
  const parent = g.parentId ? all.find((x) => x.id === g.parentId) : null
  if (parent?.color) return parent.color
  // sem os tons de mostarda e oliva (ela não gosta de amarelo): viram roxos e rosas
  const h = genreHue(parent?.name ?? g.name)
  return `oklch(.55 .09 ${h >= 55 && h <= 125 ? (h + 230) % 360 : h})`
}

/* ---------- Página de cada gênero (14/12) ---------- */

/** Gênero de música (só vale para música) ou de filmes, séries e livros. Os dois ficam separados (pedido de 14/12). */
export const isMusicGenre = (g: Pick<Genre, 'appliesTo'>) => g.appliesTo.length > 0 && g.appliesTo.every((k) => k === 'musica')
export const genreKindLabel = (g: Pick<Genre, 'appliesTo' | 'parentId'>) => `${g.parentId ? 'Subgênero' : 'Gênero'} ${isMusicGenre(g) ? 'de música' : 'de filmes, séries e livros'}`

type WithGenres = { id: string; genreIds: string[]; deletedAt?: string | null }
type Saga = { id: string; name: string; deletedAt?: string | null }
type Playlist = { id: string; name: string; trackIds: string[]; deletedAt?: string | null }
type Track = WithGenres & { title: string; artist?: string | null; albumId?: string | null }
type Album = WithGenres & { title: string; artist?: string | null }

/**
 * Tudo o que é do gênero (ele e, se for principal, os subgêneros): filmes, séries, livros, as sagas desses livros,
 * músicas, álbuns, as playlists que têm músicas do gênero e os artistas (pelas músicas e álbuns).
 */
export function genreItems<T extends WithGenres & { kind: string }, B extends WithGenres & { sagaId?: string | null }, S extends Saga, M extends Track, A extends Album, P extends Playlist>(
  all: Genre[],
  id: string,
  d: { titles: T[]; books: B[]; sagas: S[]; tracks: M[]; albums: A[]; playlists: P[] },
) {
  const ids = familyIds(all, id)
  const live = <X extends { deletedAt?: string | null }>(xs: X[]) => xs.filter((x) => !x.deletedAt)
  const titles = linkedTo(live(d.titles), ids)
  const books = linkedTo(live(d.books), ids)
  const sagaIds = new Set(books.map((b) => b.sagaId).filter((x): x is string => !!x))
  const sagas = live(d.sagas).filter((s) => sagaIds.has(s.id))
  // músicas: as ligadas ao gênero e as de álbuns do gênero
  const albums = linkedTo(live(d.albums), ids)
  const albumIds = new Set(albums.map((a) => a.id))
  const tracks = live(d.tracks).filter((t) => t.genreIds.some((g) => ids.has(g)) || (t.albumId && albumIds.has(t.albumId)))
  const trackIds = new Set(tracks.map((t) => t.id))
  const playlists = live(d.playlists)
    .map((p) => ({ playlist: p, count: p.trackIds.filter((t) => trackIds.has(t)).length }))
    .filter((x) => x.count > 0)
    .sort((a, b) => b.count - a.count)
  const artistCount = new Map<string, number>()
  for (const x of [...tracks, ...albums]) {
    const a = x.artist?.trim()
    if (a) artistCount.set(a, (artistCount.get(a) ?? 0) + 1)
  }
  const artists = [...artistCount.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'pt-BR'))
  return { films: titles.filter((t) => t.kind === 'filme'), series: titles.filter((t) => t.kind === 'serie'), books, sagas, tracks, albums, playlists, artists }
}

const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLocaleLowerCase('pt-BR').trim()

/** Os exemplos escritos que já estão no VIDARI viram link: acha pelo nome (sem ligar para maiúsculas e acentos). */
export function matchExamples<X extends { name: string }>(names: string[], pool: X[]): { name: string; match: X | null }[] {
  const byName = new Map<string, X>()
  for (const x of pool) if (!byName.has(fold(x.name))) byName.set(fold(x.name), x)
  return names.map((name) => ({ name, match: byName.get(fold(name)) ?? null }))
}
