import { describe, expect, it } from 'vitest'
import type { CalendarEvent, EventLog, Inspiration, Place } from './entities'
import { categoriesOf, childrenOf, groupFields, groupOf, linkCount, matches, safeUrl } from './inspirations'
import { citiesOf, isFoodPlace, kindsOf, mapLink, placeCatOf, placeCats, placeCounts, placeMoney, placeScore, placeState } from './places'

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const stamp = { createdAt: '2026-12-01T00:00:00Z', updatedAt: '2026-12-01T00:00:00Z' }
const place = (n: number, p: Partial<Place>): Place => ({ id: id(n), name: `Lugar ${n}`, photos: [], links: [], tags: [], review: {}, status: 'quero', position: n, ...stamp, ...p })
const event = (n: number, date: string): CalendarEvent => ({ id: id(100 + n), title: 'Visita', date, allDay: false, ...stamp }) as CalendarEvent
const log = (e: CalendarEvent, done = true): EventLog => ({ id: id(200), eventId: e.id, date: e.date, done, ...stamp }) as EventLog
const today = '2026-12-04'

describe('Explorar: status pela visita no Calendário', () => {
  const futura = event(1, '2026-12-13')
  const passada = event(2, '2026-12-01')
  it('sem visita = quero; com visita = planejado; visita passada sem check = atrasada', () => {
    expect(placeState(place(1, {}), [], [], today).status).toBe('quero')
    expect(placeState(place(2, { visitEventId: futura.id, status: 'planejado' }), [futura], [], today)).toMatchObject({ status: 'planejado', overdue: false })
    expect(placeState(place(3, { visitEventId: passada.id, status: 'planejado' }), [passada], [], today)).toMatchObject({ status: 'planejado', overdue: true })
  })
  it('visita apagada do Calendário volta para Quero conhecer; feita no Calendário vira Visitado', () => {
    expect(placeState(place(4, { visitEventId: id(999), status: 'planejado' }), [futura], [], today).status).toBe('quero')
    expect(placeState(place(5, { visitEventId: passada.id, status: 'planejado' }), [passada], [log(passada)], today)).toMatchObject({ status: 'visitado', doneByCalendar: true })
    expect(placeState(place(6, { visitEventId: passada.id, status: 'planejado' }), [passada], [log(passada, false)], today).status).toBe('planejado')
    expect(placeState(place(7, { status: 'visitado' }), [], [], today).status).toBe('visitado')
  })
  it('contadores: Quero conhecer inclui os planejados', () => {
    const states = [place(1, {}), place(2, { visitEventId: futura.id }), place(3, { status: 'visitado' })].map((p) => placeState(p, [futura], [], today))
    expect(placeCounts(states)).toEqual({ quero: 2, planejado: 1, visitado: 1, todos: 3 })
  })
  it('mapa: o link colado, ou busca pelo endereço', () => {
    expect(mapLink({ name: 'x', mapUrl: 'https://maps.app/abc', address: 'Rua A' })).toBe('https://maps.app/abc')
    expect(mapLink({ name: 'x', address: 'Rua A, 10', city: 'Centro' })).toBe('https://www.google.com/maps/search/?api=1&query=Rua%20A%2C%2010%2C%20Centro')
    expect(mapLink({ name: 'x', mapUrl: 'javascript:alert(1)' })).toBeNull()
  })
  it('tipos e cidades sem repetir', () => {
    const ps = [place(1, { kind: 'Café', city: 'Centro' }), place(2, { kind: ' Café ', city: 'Bairro' }), place(3, { kind: 'Museu' })]
    expect(kindsOf(ps)).toEqual(['Café', 'Museu'])
    expect(citiesOf(ps)).toEqual(['Bairro', 'Centro'])
  })
})

describe('Inspirações', () => {
  const insp = (n: number, p: Partial<Inspiration>): Inspiration => ({ id: id(n), name: `Item ${n}`, links: {}, favorite: false, position: n, ...stamp, ...p })
  it('grupo: pilar, Casa ou Outros (e o contrário)', () => {
    expect(groupOf({ pillar: 'beleza' })).toBe('beleza')
    expect(groupOf({ pillar: null, area: 'casa' })).toBe('casa')
    expect(groupOf({})).toBe('outros')
    expect(groupFields('casa')).toEqual({ pillar: null, area: 'casa' })
    expect(groupFields('saude')).toEqual({ pillar: 'saude', area: null })
  })
  it('categorias e subcategorias, favoritos primeiro', () => {
    const cat = insp(1, {})
    const all = [cat, insp(2, { parentId: cat.id }), insp(3, { parentId: cat.id, favorite: true }), insp(4, { favorite: true })]
    expect(categoriesOf(all).map((i) => i.id)).toEqual([id(4), id(1)])
    expect(childrenOf(all, cat.id).map((i) => i.id)).toEqual([id(3), id(2)])
  })
  it('conta links e busca sem acento', () => {
    expect(linkCount({ instagram: { url: 'https://a' }, tiktok: { url: '' }, outros: [{ id: 'a', label: '', url: 'https://b' }] })).toBe(2)
    expect(matches(insp(1, { name: 'Decoração' }), 'decoracao')).toBe(true)
    expect(matches(insp(1, { name: 'Cortes' }), 'trança')).toBe(false)
  })
  it('só abre links http(s)', () => {
    expect(safeUrl(' https://pin.it/x ')).toBe('https://pin.it/x')
    expect(safeUrl('javascript:alert(1)')).toBeNull()
  })
})

describe('Explorar: categorias', () => {
  it('junta as salvas com os tipos dos lugares, com cor e símbolo', () => {
    const cats = placeCats([{ id: 'a', name: 'Museu', color: '#000', icon: 'landmark' }], [{ kind: 'museu' }, { kind: 'Sorveteria' }, { kind: null }])
    expect(cats.map((c) => c.name)).toEqual(['Museu', 'Sorveteria'])
    expect(cats[1]!.icon).toBe('ice-cream-cone')
    expect(placeCatOf(cats, 'MUSEU')?.id).toBe('a')
    expect(placeCatOf(cats, null)).toBeNull()
  })
})

describe('planejamento financeiro do lugar', () => {
  it('orçamento, estimativa e gasto real nunca se misturam', () => {
    const m = placeMoney(
      { budget: 300, visitBudget: 80, visits: [{ id: 'a', date: '2026-12-01', spent: 90 }, { id: 'b', date: '2026-12-08', spent: 50 }, { id: 'c', date: '2026-12-10' }] },
      [{ status: 'quero', price: 30 }, { status: 'quero', price: null }, { status: 'experimentei', price: 999 }, { status: 'sem_interesse', price: 40 }],
    )
    expect(m.spent).toBe(140)
    expect(m.balance).toBe(160)
    expect(m.perVisit).toBe(70)
    expect(m.estimate).toBe(30)
    expect(m.wantedCount).toBe(2)
    expect(m.wantedNoPrice).toBe(1)
    expect(m.overVisits).toBe(1)
  })
  it('sem orçamento não tem saldo; nota pelas visitas', () => {
    expect(placeMoney({ visits: [] }, []).balance).toBeNull()
    expect(placeScore({ rating: 3, visits: [{ id: 'a', date: '2026-12-01', rating: 5 }, { id: 'b', date: '2026-12-02', rating: 4 }] })).toEqual({ score: 4.5, count: 2 })
    expect(placeScore({ rating: 3, visits: [] })).toEqual({ score: 3, count: 0 })
  })
  it('lugar de comer', () => {
    expect(isFoodPlace('Cafeteria')).toBe(true)
    expect(isFoodPlace('Museu')).toBe(false)
  })
})
