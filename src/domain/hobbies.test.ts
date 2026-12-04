import { describe, expect, it } from 'vitest'
import type { Book, Genre, Hobby, Title } from './entities'
import { categoryTree, coverOf, splitCategory, fmtMinutes, hobbyCounts, logPractice, minutesInMonth, photosInOrder, removePractice } from './hobbies'
import { drawCards, drawPool, pickCard } from './draw'

const base = { createdAt: '2026-12-01T00:00:00Z', updatedAt: '2026-12-01T00:00:00Z', position: 0 }
const hobby = (p: Partial<Hobby>): Hobby => ({ id: crypto.randomUUID(), name: 'Desenho', status: 'quero', links: [], photos: [], journal: [], ...base, ...p }) as Hobby
const T = '2026-12-04'

describe('hobbies', () => {
  it('conta por status', () => {
    expect(hobbyCounts([hobby({}), hobby({ status: 'praticando' }), hobby({ status: 'pausado' })])).toEqual({ todos: 3, quero: 1, praticando: 1, pausado: 1 })
  })
  it('anotar a prática passa para Praticando e atualiza a última vez; tirar volta a data', () => {
    const h = hobby({})
    const p = logPractice(h, { id: 'a', date: T, minutes: 60, note: 'rosa' }, T)
    expect(p.status).toBe('praticando')
    expect(p.startedOn).toBe(T)
    expect(p.lastPracticed).toBe(T)
    const h2 = { ...h, ...p }
    const p2 = logPractice(h2, { id: 'b', date: '2026-12-01', minutes: 30 }, T)
    expect(p2.lastPracticed).toBe(T)
    expect(p2.status).toBeUndefined()
    expect(minutesInMonth(p2.journal!, '2026-12')).toBe(90)
    expect(removePractice({ journal: p2.journal! }, 'a').lastPracticed).toBe('2026-12-01')
  })
  it('pausado volta para Praticando só com prática de hoje', () => {
    expect(logPractice(hobby({ status: 'pausado' }), { id: 'a', date: '2026-11-01' }, T).status).toBeUndefined()
    expect(logPractice(hobby({ status: 'pausado' }), { id: 'a', date: T }, T).status).toBe('praticando')
  })
  it('fotos em ordem de data e capa = escolhida ou a mais nova', () => {
    const photos = [
      { id: '1', ref: 'b', date: '2026-12-03' },
      { id: '2', ref: 'a', date: '2026-11-02' },
      { id: '3', ref: 'c', date: null },
    ]
    expect(photosInOrder(photos).map((p) => p.ref)).toEqual(['a', 'b', 'c'])
    expect(coverOf({ cover: null, photos: photos.slice(0, 2) })).toBe('b')
    expect(coverOf({ cover: 'x', photos })).toBe('x')
    expect(fmtMinutes(90)).toBe('1h30')
    expect(fmtMinutes(45)).toBe('45 min')
  })
})

describe('sorteio', () => {
  const g: Genre = { id: crypto.randomUUID(), name: 'Suspense', appliesTo: ['filme', 'livro'], ...base } as unknown as Genre
  const sub: Genre = { id: crypto.randomUUID(), name: 'Thriller', parentId: g.id, appliesTo: ['filme'], ...base } as unknown as Genre
  const titles = [
    { id: crypto.randomUUID(), kind: 'filme', title: 'Longo', status: 'quero', minutes: 170, platform: 'Netflix', genreIds: [sub.id], seasons: [], ...base },
    { id: crypto.randomUUID(), kind: 'filme', title: 'Curto', status: 'quero', minutes: 95, platform: 'Max', genreIds: [], seasons: [], ...base },
    { id: crypto.randomUUID(), kind: 'serie', title: 'Série', status: 'finalizado', genreIds: [], seasons: [], ...base },
  ] as unknown as Title[]
  const books = [{ id: crypto.randomUUID(), title: 'Livro', status: 'quero', genreIds: [g.id], pages: 320, ...base }] as unknown as Book[]
  const hobbies = [hobby({ status: 'pausado' }), hobby({ name: 'Crochê', status: 'praticando' })]
  const cards = drawCards({ titles, books, hobbies, genres: [g, sub] }, T)
  const f = { kind: 'geral' as const, onlyWant: true, genreId: '', maxMinutes: null, platform: '' }

  it('Geral junta tudo o que está em Quero (hobby pausado conta)', () => {
    expect(drawPool(cards, f, []).map((c) => c.title)).toEqual(['Longo', 'Curto', 'Livro', 'Desenho'])
    expect(drawPool(cards, { ...f, onlyWant: false }, []).length).toBe(6)
  })
  it('filtros: tipo, gênero (com subgêneros), tempo, plataforma e cartas tiradas', () => {
    expect(drawPool(cards, { ...f, kind: 'filme' }, []).map((c) => c.title)).toEqual(['Longo', 'Curto'])
    expect(drawPool(cards, { ...f, genreId: g.id }, [g, sub]).map((c) => c.title)).toEqual(['Longo', 'Livro'])
    expect(drawPool(cards, { ...f, kind: 'filme', maxMinutes: 120 }, []).map((c) => c.title)).toEqual(['Curto'])
    expect(drawPool(cards, { ...f, platform: 'Max' }, []).map((c) => c.title)).toEqual(['Curto'])
    expect(drawPool(cards, f, [], new Set([titles[0]!.id])).map((c) => c.title)).toEqual(['Curto', 'Livro', 'Desenho'])
  })
  it('informação da carta e sorteio', () => {
    expect(cards[0]!.info).toBe('Filme · Suspense · 2h50 · Netflix')
    expect(cards.find((c) => c.type === 'livro')!.info).toBe('Livro · Suspense · 320 páginas')
    expect(pickCard(['a', 'b', 'c'], 0.99)).toBe('c')
    expect(pickCard([], 0.5)).toBeNull()
  })
})

describe('categoria e subcategoria', () => {
  it('separa e monta a árvore', () => {
    expect(splitCategory('Arte · aquarela')).toEqual({ cat: 'Arte', sub: 'aquarela' })
    expect(splitCategory('Música')).toEqual({ cat: 'Música', sub: '' })
    expect(categoryTree([{ category: 'Arte · aquarela' }, { category: 'Arte › bordado' }, { category: 'Música' }, { category: null }])).toEqual([
      { cat: 'Arte', subs: ['aquarela', 'bordado'] },
      { cat: 'Música', subs: [] },
    ])
  })
})
