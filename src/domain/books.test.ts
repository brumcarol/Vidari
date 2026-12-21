import { describe, expect, it } from 'vitest'
import type { Book, Review, ShelfItem } from './entities'
import { bookCounts, bookDims, bookStatusPatch, booksToReview, finishedReads, readsYear, isIsbn, logPage, ornamentGaps, packShelves, pagesADay, pagesPerDay, readingPct, readingYear, shelfBooks, shelfOf, shelfUnits, spineLook, unitSize } from './books'

let n = 0
const id = () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`
const book = (p: Partial<Book> = {}): Book => ({
  id: id(),
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
  title: 'Livro',
  status: 'quero',
  genreIds: [],
  spine: {},
  shelfPose: 'em_pe',
  quotes: [],
  readingLog: [],
  position: 0,
  ...p,
})

describe('livros', () => {
  it('conta por status', () => {
    expect(bookCounts([book(), book({ status: 'lido' }), book({ status: 'lido' }), book({ status: 'lendo' })])).toEqual({ todos: 4, quero: 1, lendo: 1, lido: 2, abandonado: 0 })
  })

  it('ao mudar o status anota as datas e a última página', () => {
    const b = book({ pages: 320 })
    expect(bookStatusPatch(b, 'lendo', '2026-12-01')).toEqual({ status: 'lendo', startedOn: '2026-12-01' })
    expect(bookStatusPatch({ ...b, startedOn: '2026-11-02' }, 'lido', '2026-12-04')).toEqual({ status: 'lido', startedOn: '2026-11-02', finishedOn: '2026-12-04', currentPage: 320 })
  })

  it('progresso, diário e páginas por dia', () => {
    const b = book({ pages: 200, currentPage: 50, status: 'lendo' })
    expect(readingPct(b)).toBe(25)
    expect(readingPct({ ...b, pages: null })).toBeNull()
    const p1 = logPage(book({ pages: 200 }), 40, '2026-12-01', 'a')
    expect(p1.status).toBe('lendo')
    expect(p1.startedOn).toBe('2026-12-01')
    const b2 = book({ pages: 200, status: 'lendo', readingLog: p1.readingLog })
    const p2 = logPage(b2, 90, '2026-12-02', 'b')
    // mesma data troca a linha do dia
    const p3 = logPage({ ...b2, readingLog: p2.readingLog! }, 110, '2026-12-02', 'c')
    expect(p3.readingLog!.map((l) => [l.date, l.page])).toEqual([
      ['2026-12-01', 40],
      ['2026-12-02', 110],
    ])
    expect(pagesPerDay(p3.readingLog!).map((l) => l.read)).toEqual([40, 70])
    expect(logPage(b2, 999, '2026-12-03', 'd').currentPage).toBe(200)
    expect(pagesADay(book({ status: 'lido', pages: 300, startedOn: '2026-11-01', finishedOn: '2026-11-10' }), '2026-12-04')).toBe(30)
  })

  it('o ano de leitura e o que falta avaliar', () => {
    const a = book({ status: 'lido', finishedOn: '2026-03-01', pages: 100, rating: 4 })
    const b = book({ status: 'lido', finishedOn: '2026-06-01', pages: 300, rating: 5 })
    const c = book({ status: 'lido', finishedOn: '2025-06-01', pages: 50 })
    const y = readingYear([a, b, c], '2026')
    expect([y.lidos, y.paginas, y.media]).toEqual([2, 400, 4.5])
    const r: Review = { id: id(), createdAt: '', updatedAt: '', targetType: 'livro', targetId: a.id, status: 'feita', feelings: [], answers: {}, aspects: {}, links: [] }
    const draft: Review = { ...r, id: id(), targetId: c.id, status: 'rascunho' }
    expect(booksToReview([a, b, c], [r, draft]).map((x) => [x.book.id, x.draft])).toEqual([
      [c.id, true],
      [b.id, false],
    ])
  })

  it('reconhece ISBN-10 e ISBN-13 (com o dígito verificador)', () => {
    expect(isIsbn('978-85-359-1484-9')).toBe(true)
    expect(isIsbn('9788535914848')).toBe(false)
    expect(isIsbn('0-306-40615-2')).toBe(true)
    expect(isIsbn('Dom Casmurro')).toBe(false)
  })
})

describe('estante', () => {
  it('tamanho de verdade: formato, páginas e capa', () => {
    expect(bookDims(book({ format: 'bolso', pages: 200 }))).toEqual({ h: 18, w: 11, t: 1.18 })
    const hard = bookDims(book({ pages: 200, coverType: 'capa_dura' }))
    expect(hard.h).toBe(21)
    expect(hard.t).toBeGreaterThan(1.5)
    expect(bookDims(book({ format: 'outro', heightCm: 30, widthCm: 20, thicknessCm: 4 }))).toEqual({ h: 30, w: 20, t: 4 })
    // inclinado ocupa mais espaço (abre o lugar certo, sem sobrepor)
    const up = unitSize({ type: 'book', book: book(), lean: 0 }, 8, 260)
    const lean = unitSize({ type: 'book', book: book(), lean: 1 }, 8, 260)
    expect(lean.w).toBeGreaterThan(up.w + 30)
  })

  it('só os lidos, na ordem da leitura', () => {
    const a = book({ status: 'lido', finishedOn: '2026-05-01', title: 'A' })
    const b = book({ status: 'lido', finishedOn: '2026-02-01', title: 'B' })
    const c = book({ status: 'lendo', title: 'C' })
    expect(shelfBooks([a, b, c]).map((x) => x.title)).toEqual(['B', 'A'])
  })

  it('filtros da estante: todos (lidos, lendo, quero ler), só lendo, só quero ler', () => {
    const a = book({ status: 'quero', title: 'Q' })
    const b = book({ status: 'lido', finishedOn: '2026-02-01', title: 'L' })
    const c = book({ status: 'lendo', title: 'E' })
    expect(shelfBooks([a, b, c], 'todos').map((x) => x.title)).toEqual(['L', 'E', 'Q'])
    expect(shelfBooks([a, b, c], 'lendo').map((x) => x.title)).toEqual(['E'])
    expect(shelfBooks([a, b, c], 'quero').map((x) => x.title)).toEqual(['Q'])
  })

  it('deitados formam pilhas no lugar do primeiro, com quem fica em cima de quem', () => {
    const a = book({ title: 'A' })
    const b = book({ title: 'B', shelfPose: 'deitado' })
    const c = book({ title: 'C' })
    const d = book({ title: 'D', shelfPose: 'deitado', stackOn: b.id })
    const e = book({ title: 'E', shelfPose: 'deitado' })
    const f = book({ title: 'F', shelfPose: 'deitado', stackOn: e.id })
    // E foi lido antes de F, mas F fica embaixo se E disser que está em cima de F
    const e2 = { ...e, stackOn: f.id }
    const f2 = { ...f, stackOn: null }
    const u = shelfUnits([a, b, c, d, e2, f2])
    expect(u.map((x) => (x.type === 'book' ? x.book.title : x.type === 'stack' ? x.books.map((y) => y.title).join('+') : '?'))).toEqual(['A', 'B+D', 'C', 'F+E'])
    // um ciclo (um em cima do outro e vice-versa) não trava
    const g = book({ title: 'G', shelfPose: 'deitado' })
    const h = book({ title: 'H', shelfPose: 'deitado', stackOn: g.id })
    expect(shelfUnits([{ ...g, stackOn: h.id }, h]).length).toBe(1)
  })

  it('prateleiras: quebra quando não cabe, enfeites no lugar escolhido e no mínimo 3', () => {
    const books = Array.from({ length: 30 }, (_, i) => book({ title: `L${i}`, status: 'lido', pages: 300 }))
    const units = shelfUnits(books)
    const vase: ShelfItem = { id: id(), createdAt: '', updatedAt: '', kind: 'vaso', shelf: 0, position: 1, size: 1, data: {} }
    const candle: ShelfItem = { ...vase, id: id(), kind: 'vela', shelf: 4, position: 0 }
    const rows = packShelves(units, [vase, candle], 400, 8, 260)
    expect(rows.flat().filter((u) => u.type === 'book').length).toBe(30)
    expect(rows[0]!.at(-1)!.type).toBe('ornament')
    expect(rows.length).toBe(5)
    expect(rows[4]![0]!.type).toBe('ornament')
    for (const r of rows) expect(r.reduce((s, u) => s + unitSize(u, 8, 260).w + 1, 0)).toBeLessThanOrEqual(400)
    expect(shelfOf(rows, books[0]!.id)).toBe(1)
    expect(shelfOf(rows, books[29]!.id)).toBeGreaterThan(1)
    expect(packShelves([], [], 400, 8, 260).length).toBe(3)
  })

  it('enfeite numa prateleira com espaço fica no ponto escolhido, sem passar da largura', () => {
    const vase: ShelfItem = { id: id(), createdAt: '', updatedAt: '', kind: 'vaso', shelf: 0, position: 0.5, size: 1, data: {} }
    const row = packShelves([], [vase], 400, 8, 260)[0]!
    const w = unitSize(row[0]!, 8, 260).w + 1
    expect(ornamentGaps(row, 400, 8, 260).get(vase.id)).toBeCloseTo((400 - w) / 2)
    const end = packShelves([], [{ ...vase, position: 1 }], 400, 8, 260)[0]!
    expect(ornamentGaps(end, 400, 8, 260).get(vase.id)! + w).toBeLessThanOrEqual(400)
    // prateleira cheia: nada de margem
    const full = packShelves(shelfUnits(Array.from({ length: 30 }, (_, i) => book({ title: `L${i}`, pages: 300 }))), [vase], 400, 8, 260)[0]!
    const left = 400 - full.reduce((n, u) => n + unitSize(u, 8, 260).w + 1, 0)
    expect(ornamentGaps(full, 400, 8, 260).get(vase.id) ?? 0).toBeLessThanOrEqual(left)
  })

  it('lombada: cor escolhida e letra que contrasta', () => {
    const b = book({ title: 'Clarinha', spine: { color: '#f4efe6' } })
    expect(spineLook(b).ink).toBe('#2b2233')
    expect(spineLook({ ...b, spine: { color: '#151519' } }).ink).toBe('#f6ecd8')
    expect(spineLook({ ...b, coverType: 'capa_dura' }).finish).toBe('hard')
  })
})

describe('finishedReads / readsYear', () => {
  const base = { genreIds: [], spine: {}, shelfPose: 'em_pe', quotes: [], readingLog: [], position: 0, createdAt: '', updatedAt: '', deletedAt: null } as const
  const bk = (id: string, x: Partial<Book>) => ({ ...base, id, title: id, status: 'lido', ...x }) as Book
  it('conta só os lidos, marca releituras e separa os sem data', () => {
    const { reads, noDate } = finishedReads([
      bk('a', { startedOn: '2026-10-02', finishedOn: '2026-11-04' }),
      bk('b', { finishedOn: '2026-11-21', readLog: [{ id: '1', date: '2025-03-01' }, { id: '2', date: '2026-11-21' }] }),
      bk('c', {}),
      bk('d', { status: 'lendo', finishedOn: '2026-11-01' }),
    ])
    expect(reads.map((r) => [r.book.id, r.date, r.reread, r.days])).toEqual([
      ['b', '2025-03-01', false, null],
      ['a', '2026-11-04', false, 34],
      ['b', '2026-11-21', true, null],
    ])
    expect(noDate.map((b) => b.id)).toEqual(['c'])
    const y = readsYear(reads, 2026)
    expect(y.total).toBe(2)
    expect(y.counts[10]).toBe(2)
    expect(y.best).toBe(10)
    expect(y.years).toEqual([2025, 2026])
  })
})
