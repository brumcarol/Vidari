import { describe, expect, it } from 'vitest'
import type { Book, ReadingEntry } from './entities'
import { DEFAULT_JOURNAL_CATS, dayProgress, finishedIn, finishedReadings, inPeriod, periodLabel, periodMonths, readingPoints, readingStats, toggleMonth, toggleYear } from './journal'

const cats = [
  { id: 'a', name: 'A', qs: [{ id: 'a-1', text: 'P1' }, { id: 'a-2', text: 'P2' }] },
  { id: 'b', name: 'B', qs: [{ id: 'b-1', text: 'P3' }] },
]

describe('dayProgress', () => {
  it('vazio, parcial e completo', () => {
    expect(dayProgress(null, cats).status).toBe('vazio')
    expect(dayProgress({ answers: {}, title: null, freeText: null }, cats, 1).status).toBe('parcial')
    expect(dayProgress({ answers: { 'a-1': { q: 'P1', c: 'a', a: 'sim' } }, title: null, freeText: null }, cats).status).toBe('parcial')
    const full = dayProgress({ answers: { 'a-1': { q: 'P1', c: 'a', a: 'sim' }, 'b-1': { q: 'P3', c: 'b', a: 'ok' } }, title: null, freeText: null }, cats)
    expect(full.status).toBe('completo')
    expect(full.n).toBe(2)
    expect(full.pct).toBe(67)
  })
  it('resposta em branco não conta', () => {
    expect(dayProgress({ answers: { 'a-1': { q: 'P1', c: 'a', a: '  ' } }, title: null, freeText: null }, cats).status).toBe('vazio')
  })
  it('as perguntas de fábrica são 38 em 6 categorias', () => {
    expect(DEFAULT_JOURNAL_CATS).toHaveLength(6)
    expect(DEFAULT_JOURNAL_CATS.reduce((s, c) => s + c.qs.length, 0)).toBe(38)
  })
})

describe('períodos (meses de anos independentes)', () => {
  it('liga meses e anos', () => {
    let s = toggleMonth({}, '2025', 12)
    s = toggleMonth(s, '2026', 12)
    expect(periodLabel(s)).toBe('dez 2025 + dez 2026')
    expect(inPeriod('2025-12-03', s)).toBe(true)
    expect(inPeriod('2025-11-03', s)).toBe(false)
    s = toggleYear(s, '2024')
    expect(inPeriod('2024-05-01', s)).toBe(true)
    expect(periodMonths(s, []).length).toBe(14)
    expect(toggleMonth(toggleMonth({}, '2026', 3), '2026', 3)).toEqual({})
  })
  it('vazio = tudo', () => {
    expect(inPeriod('1999-01-01', {})).toBe(true)
    expect(periodLabel({})).toBe('tudo')
  })
})

const book = (p: Partial<Book>) => ({ id: 'b1', title: 'X', status: 'lendo', readLog: [], readingLog: [], quotes: [], startedOn: '2026-01-01', finishedOn: null, ...p }) as unknown as Book
const entry = (p: Partial<ReadingEntry>) => ({ id: Math.random().toString(36).slice(2), bookId: 'b1', date: '2026-01-02', page: 10, pageFrom: null, minutes: null, topic: null, quotes: [], createdAt: '2026-01-02', ...p }) as unknown as ReadingEntry

describe('leituras', () => {
  it('páginas lidas: da página até a página, ou desde o registro anterior', () => {
    const pts = readingPoints(book({}), [entry({ date: '2026-01-02', page: 40, pageFrom: 10 }), entry({ date: '2026-01-03', page: 70 }), entry({ date: '2026-01-04', topic: 'Teorias', page: null })])
    expect(pts.map((p) => p.read)).toEqual([30, 30])
  })
  it('releitura recomeça a contagem e conta como releitura', () => {
    const b = book({ status: 'lido', readLog: [{ id: 'r', date: '2025-06-01', withWhom: null, note: null }], startedOn: '2026-01-01', finishedOn: '2026-02-01' })
    expect(finishedReadings(b).map((r) => r.n)).toEqual([1, 2])
    const s = readingStats([b], [entry({ date: '2025-05-01', page: 300 }), entry({ date: '2026-01-10', page: 50 })], { '2026': [] })
    expect(s.pages).toBe(50)
    expect(s.finished).toBe(1)
    expect(s.rereads).toBe(1)
  })
  it('Estante: lidos no período pela data em que terminou', () => {
    const b = book({ status: 'lido', finishedOn: '2025-12-20' })
    expect(finishedIn(b, { '2025': [12] })).toBe(true)
    expect(finishedIn(b, { '2026': [12] })).toBe(false)
    expect(finishedIn(book({}), { '2026': [] })).toBe(false)
  })
})
