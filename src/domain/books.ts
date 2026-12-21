import { addDaysISO } from '@/lib/format'
import type { Book, BookMedia, BookSize, BookStatus, ReadingLog, Review, ShelfItem, ShelfOrnamentKind, ShelfPose } from './entities'
import { findReview } from './watch'

/**
 * Biblioteca: livros, leitura e a Estante.
 * Os lidos vão sozinhos para a Estante, na ordem em que foram lidos, no tamanho de verdade.
 */

export const BOOK_STATUS_LABELS: Record<BookStatus, string> = { quero: 'Quero ler', lendo: 'Lendo', lido: 'Lido', abandonado: 'Abandonado' }
export const BOOK_SIZE_LABELS: Record<BookSize, string> = { bolso: 'Bolso (11 × 18 cm)', padrao: 'Padrão (14 × 21 cm)', grande: 'Grande (16 × 23 cm)', outro: 'Outro (eu digo as medidas)' }
export const BOOK_MEDIA_LABELS: Record<BookMedia, string> = { fisico: 'Físico', ebook: 'E-book', audio: 'Audiolivro' }
export const SHELF_POSE_LABELS: Record<ShelfPose, string> = { em_pe: 'Em pé', inclinado_dir: 'Inclinado →', inclinado_esq: 'Inclinado ←', deitado: 'Deitado' }
export const ORNAMENT_LABELS: Record<ShelfOrnamentKind, string> = { vaso: 'Vaso de flores', vela: 'Vela', cristais: 'Cristais', planta: 'Plantinha', foto: 'Uma foto sua' }
export const WOODS = { clara: 'Madeira clara', media: 'Madeira média', escura: 'Madeira escura', branca: 'Branca' } as const
export type Wood = keyof typeof WOODS
/** O registro de ajustes da Estante (fica junto com os enfeites). */
export const SHELF_CONFIG = '_estante'

export function bookCounts(books: Pick<Book, 'status'>[]) {
  const c = { todos: books.length, quero: 0, lendo: 0, lido: 0, abandonado: 0 }
  for (const b of books) c[b.status]++
  return c
}

/** Mudar o status já anota as datas (e, ao terminar, a última página). */
export function bookStatusPatch(b: Pick<Book, 'startedOn' | 'finishedOn' | 'pages' | 'currentPage'>, status: BookStatus, today: string): Partial<Book> {
  if (status === 'lendo') return { status, startedOn: b.startedOn ?? today }
  if (status === 'lido') return { status, startedOn: b.startedOn ?? today, finishedOn: b.finishedOn ?? today, currentPage: b.pages ?? b.currentPage ?? null }
  return { status }
}

/** 0 a 100 (null sem o número de páginas). */
export function readingPct(b: Pick<Book, 'pages' | 'currentPage' | 'status'>) {
  if (b.status === 'lido') return 100
  if (!b.pages) return null
  return Math.max(0, Math.min(100, Math.round(((b.currentPage ?? 0) / b.pages) * 100)))
}

/**
 * "Estou na página X": guarda no diário de leitura (uma linha por dia) e na página atual.
 * Chegar na última página não muda o status sozinho: ela escolhe quando marcar como lido.
 */
export function logPage(b: Pick<Book, 'readingLog' | 'pages' | 'startedOn' | 'status'>, page: number, today: string, id: string): Partial<Book> {
  const p = Math.max(0, Math.min(Math.round(page), b.pages ?? 30000))
  const rest = b.readingLog.filter((l) => l.date !== today)
  const old = b.readingLog.find((l) => l.date === today)
  const log: ReadingLog = { ...(old ?? { id }), date: today, page: p }
  return {
    currentPage: p,
    readingLog: [...rest, log].sort((a, b2) => a.date.localeCompare(b2.date)),
    ...(b.status === 'quero' ? { status: 'lendo' as const, startedOn: b.startedOn ?? today } : {}),
  }
}

/** Páginas lidas em cada dia do diário (a diferença para o dia anterior). */
export function pagesPerDay(log: ReadingLog[]) {
  const sorted = [...log].sort((a, b) => a.date.localeCompare(b.date))
  return sorted.map((l, i) => ({ ...l, read: Math.max(0, l.page - (i ? sorted[i - 1]!.page : 0)) }))
}

/** Quantos dias de leitura (do começo ao fim, ou até hoje). */
export function readingDays(b: Pick<Book, 'startedOn' | 'finishedOn'>, today: string) {
  if (!b.startedOn) return null
  const end = b.finishedOn ?? today
  return Math.max(1, Math.round((Date.parse(end) - Date.parse(b.startedOn)) / 86400000) + 1)
}

/** Média de páginas por dia. */
export function pagesADay(b: Pick<Book, 'startedOn' | 'finishedOn' | 'pages' | 'currentPage' | 'status'>, today: string) {
  const days = readingDays(b, today)
  const read = b.status === 'lido' ? (b.pages ?? b.currentPage ?? 0) : (b.currentPage ?? 0)
  if (!days || !read) return null
  return Math.round(read / days)
}

/** O seu ano de leitura. */
export function readingYear(books: Book[], year: string) {
  const done = books.filter((b) => b.status === 'lido' && b.finishedOn?.startsWith(year))
  const rated = done.filter((b) => b.rating)
  return {
    lidos: done.length,
    paginas: done.reduce((n, b) => n + (b.pages ?? 0), 0),
    media: rated.length ? rated.reduce((n, b) => n + (b.rating ?? 0), 0) / rated.length : null,
    done,
  }
}

/** Livros lidos sem avaliação concluída (e os começados), do mais recente para o mais antigo. */
export function booksToReview(books: Book[], reviews: Review[]) {
  return books
    .map((b) => ({ b, r: findReview(reviews, { targetType: 'livro', targetId: b.id }) }))
    .filter(({ b, r }) => (b.status === 'lido' && (!r || r.status !== 'feita')) || r?.status === 'rascunho')
    .map(({ b, r }) => ({ book: b, draft: r?.status === 'rascunho', date: b.finishedOn ?? null }))
    .sort((a, b) => Number(b.draft) - Number(a.draft) || (b.date ?? '').localeCompare(a.date ?? ''))
}

/* ---------- ISBN ---------- */

/** Só os números (e o X final do ISBN-10). */
export const cleanIsbn = (s: string) => s.replace(/[^0-9Xx]/g, '').toUpperCase()
export function isIsbn(s: string) {
  const c = cleanIsbn(s)
  if (c.length === 13 && /^\d{13}$/.test(c)) return [...c].reduce((n, d, i) => n + Number(d) * (i % 2 ? 3 : 1), 0) % 10 === 0
  if (c.length === 10 && /^\d{9}[\dX]$/.test(c)) return [...c].reduce((n, d, i) => n + (d === 'X' ? 10 : Number(d)) * (10 - i), 0) % 11 === 0
  return false
}

/* ---------- Estante: tamanho de verdade ---------- */

const SIZE_CM: Record<Exclude<BookSize, 'outro'>, { w: number; h: number }> = { bolso: { w: 11, h: 18 }, padrao: { w: 14, h: 21 }, grande: { w: 16, h: 23 } }

/** Altura, largura e grossura em cm. Sem medidas, usa o formato; sem páginas, 250. */
export function bookDims(b: Pick<Book, 'format' | 'widthCm' | 'heightCm' | 'thicknessCm' | 'pages' | 'coverType'>) {
  const base = SIZE_CM[b.format && b.format !== 'outro' ? b.format : 'padrao']
  const pages = b.pages ?? 250
  const hard = b.coverType === 'capa_dura'
  const thick = b.thicknessCm ?? Math.max(0.4, pages * 0.0055 + (hard ? 0.5 : 0.08))
  return { h: b.heightCm ?? base.h, w: b.widthCm ?? base.w, t: Math.round(thick * 100) / 100 }
}

/** Letras das lombadas (todas guardadas junto com o app). */
export const SPINE_FONTS = [
  { id: 'playfair', label: 'Clássica', family: '"Playfair Display Variable", Georgia, serif', weight: 800 },
  { id: 'josefin-sans', label: 'Moderna', family: '"Josefin Sans Variable", system-ui, sans-serif', weight: 600, upper: true },
  { id: 'cinzel', label: 'Romana', family: 'Cinzel, Georgia, serif', weight: 600, upper: true },
  { id: 'libre-baskerville', label: 'Itálica', family: '"Libre Baskerville", Georgia, serif', weight: 400, italic: true },
  { id: 'montserrat', label: 'Geométrica', family: '"Montserrat Variable", system-ui, sans-serif', weight: 700, upper: true },
  { id: 'cormorant', label: 'Elegante', family: '"Cormorant Garamond", Georgia, serif', weight: 700 },
  { id: 'dm-serif-display', label: 'Editorial', family: '"DM Serif Display", Georgia, serif', weight: 400 },
  { id: 'yeseva-one', label: 'Romântica', family: '"Yeseva One", Georgia, serif', weight: 400 },
] as const

/** Cores de lombada de verdade (fundo, letras). */
export const SPINE_COLORS: [string, string][] = [
  ['#6e1b3f', '#f3e3c3'], ['#efe6d2', '#2b2233'], ['#1f4a63', '#f1e2bd'], ['#2f5b36', '#f3e7c9'], ['#e5d4b8', '#3a2a1d'], ['#7d4b2a', '#f6e8cf'],
  ['#2e2747', '#e9d9ff'], ['#9b2234', '#fff0e6'], ['#151519', '#e8d6a8'], ['#d6a530', '#2a1c06'], ['#4a1a31', '#f7d9e5'], ['#cfc0e0', '#2c2240'],
  ['#1f3a2a', '#d9c27e'], ['#5c2f73', '#fbe9ff'], ['#c46b83', '#fff6f8'], ['#14324f', '#e6c97a'], ['#f4efe6', '#5a1f2e'], ['#33415f', '#f2ead8'],
  ['#8a2f5f', '#fde8f2'], ['#46623f', '#fbf2dc'], ['#b5562b', '#fff1e2'], ['#1c2633', '#c9d6e8'],
]
const hash = (s: string) => [...s].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7)

/** Clara ou escura (para escolher a cor das letras). */
export function isLight(hex: string) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex)
  if (!m) return false
  const n = parseInt(m[1]!, 16)
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255]
  return 0.299 * r + 0.587 * g + 0.114 * b > 150
}

/** O visual da lombada: cor, letras e acabamento. */
export function spineLook(b: Pick<Book, 'id' | 'title' | 'spine' | 'coverType'>) {
  const h = hash(b.title + b.id)
  const [c, i] = SPINE_COLORS[h % SPINE_COLORS.length]!
  const color = b.spine.color ?? c
  const ink = b.spine.ink ?? (b.spine.color ? (isLight(color) ? '#2b2233' : '#f6ecd8') : i)
  const font = SPINE_FONTS[(b.spine.font ?? h % SPINE_FONTS.length) % SPINE_FONTS.length]!
  const finish: 'hard' | 'paper' | 'gloss' = b.coverType === 'capa_dura' ? 'hard' : h % 3 === 0 ? 'gloss' : 'paper'
  /** O desenho da lombada: de tecido com filetes, moderna de letra grossa ou com uma faixa de cor em cima. */
  const style: 'cl' | 'mod' | 'art' = finish === 'hard' ? 'cl' : 'upper' in font && font.upper ? 'mod' : h % 5 < 2 ? 'art' : 'cl'
  return { color, ink, font, finish, style, mark: h % 2 ? 'round' : 'square' }
}

/* ---------- Estante: arrumação ---------- */

/** Os filtros da estante. */
export const SHELF_FILTERS = ['todos', 'lendo', 'quero', 'lido'] as const
export type ShelfFilter = (typeof SHELF_FILTERS)[number]
export const SHELF_FILTER_LABELS: Record<ShelfFilter, string> = { todos: 'Todos', lendo: 'Lendo', quero: 'Quero ler', lido: 'Lidos' }
const SHELF_ORDER: Record<BookStatus, number> = { lido: 0, lendo: 1, quero: 2, abandonado: 3 }

/** Os livros da estante: os lidos na ordem em que foram lidos, depois os que está lendo e os que quer ler. */
export function shelfBooks(books: Book[], filter: ShelfFilter = 'lido') {
  return books
    .filter((b) => (filter === 'todos' ? true : b.status === filter))
    .sort(
      (a, b) =>
        SHELF_ORDER[a.status] - SHELF_ORDER[b.status] ||
        (a.finishedOn ?? '9999').localeCompare(b.finishedOn ?? '9999') ||
        (a.startedOn ?? '').localeCompare(b.startedOn ?? '') ||
        a.position - b.position,
    )
}

/** Um lugar na estante: livro em pé (ou inclinado), pilha de deitados ou enfeite. */
export type ShelfUnit = { type: 'book'; book: Book; lean: 0 | 1 | -1 } | { type: 'stack'; books: Book[] } | { type: 'ornament'; item: ShelfItem }

/**
 * Livros e pilhas na ordem da leitura. A pilha fica no lugar do primeiro livro dela;
 * dentro da pilha, o de baixo primeiro (quem está "em cima de" quem).
 */
export function shelfUnits(ordered: Book[]): ShelfUnit[] {
  const byId = new Map(ordered.map((b) => [b.id, b]))
  const lying = (b: Book | undefined) => !!b && b.shelfPose === 'deitado'
  const index = new Map(ordered.map((b, i) => [b.id, i]))
  const baseOf = (b: Book): { base: Book; depth: number } => {
    const path = [b]
    for (;;) {
      const cur = path.at(-1)!
      const below = cur.stackOn ? byId.get(cur.stackOn) : undefined
      if (!below || !lying(below)) return { base: cur, depth: path.length - 1 }
      const loop = path.findIndex((x) => x.id === below.id)
      if (loop >= 0) {
        // um em cima do outro e vice-versa: a base é o lido primeiro
        const base = path.slice(loop).sort((x, y) => index.get(x.id)! - index.get(y.id)!)[0]!
        return { base, depth: base.id === b.id ? 0 : path.length }
      }
      path.push(below)
    }
  }
  const stacks = new Map<string, { book: Book; depth: number; i: number }[]>()
  ordered.forEach((b, i) => {
    if (!lying(b)) return
    const { base, depth } = baseOf(b)
    stacks.set(base.id, [...(stacks.get(base.id) ?? []), { book: b, depth, i }])
  })
  const out: ShelfUnit[] = []
  const placed = new Set<string>()
  for (const b of ordered) {
    if (!lying(b)) {
      out.push({ type: 'book', book: b, lean: b.shelfPose === 'inclinado_dir' ? 1 : b.shelfPose === 'inclinado_esq' ? -1 : 0 })
      continue
    }
    const base = baseOf(b).base.id
    if (placed.has(base)) continue
    placed.add(base)
    out.push({ type: 'stack', books: stacks.get(base)!.sort((x, y) => x.depth - y.depth || x.i - y.i).map((x) => x.book) })
  }
  return out
}

export const LEAN_DEG = 12
const LEAN = Math.sin((LEAN_DEG * Math.PI) / 180)
export const ORNAMENT_PX: Record<ShelfOrnamentKind, { w: number; h: number }> = { vaso: { w: 64, h: 128 }, vela: { w: 40, h: 100 }, cristais: { w: 46, h: 62 }, planta: { w: 60, h: 92 }, foto: { w: 76, h: 98 } }

/** Largura e altura (px) de cada lugar, com a escala (px por cm). */
export function unitSize(u: ShelfUnit, scale: number, maxH: number) {
  if (u.type === 'book') {
    const d = bookDims(u.book)
    const w = Math.max(5, d.t * scale)
    const h = Math.min(maxH, d.h * scale)
    return { w: u.lean ? w + h * LEAN : w, h }
  }
  if (u.type === 'stack') {
    const w = Math.max(...u.books.map((b, i) => Math.min(maxH * 1.4, bookDims(b).h * scale) + (i % 2) * 6))
    return { w: w + 10, h: u.books.reduce((n, b) => n + Math.max(5, bookDims(b).t * scale), 0) }
  }
  const base = ORNAMENT_PX[(u.item.kind as ShelfOrnamentKind) in ORNAMENT_PX ? (u.item.kind as ShelfOrnamentKind) : 'vaso']
  const h = Math.min(maxH, base.h * u.item.size * (scale / 8))
  return { w: (base.w * h) / base.h + 16, h }
}

/**
 * Prateleiras: os livros seguem a ordem da leitura e passam para a de baixo quando não cabem.
 * Cada enfeite fica na prateleira escolhida, no começo, no meio ou no fim (e guarda o espaço dele).
 * Sempre pelo menos `min` prateleiras (as vazias ficam esperando os próximos livros).
 */
export function packShelves(units: ShelfUnit[], ornaments: ShelfItem[], width: number, scale: number, maxH: number, min = 3) {
  const rows: ShelfUnit[][] = []
  const size = (u: ShelfUnit) => unitSize(u, scale, maxH).w + 1
  let i = 0
  for (let r = 0; i < units.length || r < min || ornaments.some((o) => o.shelf >= r); r++) {
    const mine = ornaments.filter((o) => o.shelf === r).sort((a, b) => a.position - b.position)
    let free = width - mine.reduce((n, o) => n + size({ type: 'ornament', item: o }), 0)
    const row: ShelfUnit[] = []
    while (i < units.length) {
      const w = size(units[i]!)
      if (row.length && w > free) break
      row.push(units[i]!)
      free -= w
      i++
    }
    // os enfeites entram no lugar escolhido (0 = começo, 1 = fim)
    for (const o of [...mine].reverse()) row.splice(Math.round(Math.max(0, Math.min(1, o.position)) * row.filter((u) => u.type !== 'ornament').length), 0, { type: 'ornament', item: o })
    rows.push(row)
    if (r > 400) break
  }
  return rows
}

/**
 * Onde a prateleira tem espaço sobrando, o enfeite fica no ponto escolhido (a fração da largura),
 * sem empurrar os livros para fora. Devolve a margem à esquerda (px) de cada enfeite.
 */
export function ornamentGaps(row: ShelfUnit[], width: number, scale: number, maxH: number) {
  const ws = row.map((u) => unitSize(u, scale, maxH).w + 1)
  let free = width - ws.reduce((n, w) => n + w, 0)
  const gaps = new Map<string, number>()
  let left = 0
  row.forEach((u, i) => {
    const w = ws[i]!
    if (u.type === 'ornament' && free > 0) {
      const gap = Math.max(0, Math.min(free, Math.max(0, Math.min(1, u.item.position)) * (width - w) - left))
      if (gap > 0) gaps.set(u.item.id, gap)
      free -= gap
      left += gap
    }
    left += w
  })
  return gaps
}

/** Em que prateleira o livro está (1 = a de cima), ou null. */
export function shelfOf(rows: ShelfUnit[][], bookId: string) {
  const i = rows.findIndex((r) => r.some((u) => (u.type === 'book' && u.book.id === bookId) || (u.type === 'stack' && u.books.some((b) => b.id === bookId))))
  return i < 0 ? null : i + 1
}

/** Dias desde o último registro do diário (para "parou há 5 dias"). */
export const daysSince = (date: string | null | undefined, today: string) => (date ? Math.round((Date.parse(today) - Date.parse(date)) / 86400000) : null)
export const lastReadOn = (b: Pick<Book, 'readingLog'>) => [...b.readingLog].sort((a, c) => a.date.localeCompare(c.date)).at(-1)?.date ?? null
export const weekAgo = (today: string) => addDaysISO(today, -7)

/** Uma leitura terminada: a data de conclusão do livro ou uma das “Vezes que li”. A primeira é a leitura; as outras, releituras. */
export type FinishedRead = { key: string; book: Book; date: string; startedOn: string | null; days: number | null; reread: boolean }

/** Todas as leituras terminadas (só livros lidos) e os lidos sem nenhuma data, para o “Sem data”. */
export function finishedReads(books: Book[]) {
  const reads: FinishedRead[] = []
  const noDate: Book[] = []
  for (const b of books) {
    if (b.deletedAt || b.status !== 'lido') continue
    const dates = [...new Set([b.finishedOn, ...(b.readLog ?? []).map((l) => l.date)].filter((d): d is string => !!d))].sort()
    if (!dates.length) {
      noDate.push(b)
      continue
    }
    dates.forEach((d, i) => {
      const main = d === b.finishedOn
      const start = main && b.startedOn && b.startedOn <= d ? b.startedOn : null
      reads.push({ key: `${b.id}:${d}`, book: b, date: d, startedOn: start, days: start ? Math.round((Date.parse(d) - Date.parse(start)) / 86400000) + 1 : null, reread: i > 0 })
    })
  }
  return { reads: reads.sort((a, b) => a.date.localeCompare(b.date) || a.book.title.localeCompare(b.book.title)), noDate }
}

/** Um ano de leituras: quantas em cada mês (0 = janeiro), a média por mês e o mês com mais. */
export function readsYear(reads: FinishedRead[], year: number) {
  const list = reads.filter((r) => r.date.startsWith(`${year}-`))
  const months = Array.from({ length: 12 }, (_, m) => list.filter((r) => Number(r.date.slice(5, 7)) === m + 1))
  const counts = months.map((m) => m.length)
  const max = Math.max(0, ...counts)
  return { list, months, counts, total: list.length, perMonth: list.length / 12, best: max ? counts.indexOf(max) : null, years: [...new Set(reads.map((r) => Number(r.date.slice(0, 4))))].sort((a, b) => a - b) }
}
