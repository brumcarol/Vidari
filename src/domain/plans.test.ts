import { describe, expect, it } from 'vitest'
import { plannedPurchases, plannedTotal } from './plans'

const w = (id: string, plannedFor: string | null, status: 'quero' | 'pesquisando' | 'comprado' = 'quero', price: number | null = 100) => ({ id, title: id, price, status, plannedFor, deletedAt: null })
const it2 = (id: string, plannedFor: string | null, status: 'quero' | 'experimentei' | 'sem_interesse' = 'quero', price: number | null = 30) => ({ id, name: id, price, status, plannedFor, placeId: 'p', deletedAt: null })

describe('plannedPurchases', () => {
  it('pega só o mês pedido e tira o que já foi comprado', () => {
    const l = plannedPurchases('2026-12', '2026-12', [w('a', '2026-12-01'), w('b', '2027-01-01'), w('c', '2026-12-01', 'comprado'), w('d', null)], [it2('x', '2026-12-01'), it2('y', '2026-12-01', 'experimentei')])
    expect(l.map((p) => p.id)).toEqual(['a', 'x'])
    expect(plannedTotal(l)).toBe(130)
  })
  it('no mês de hoje, o atrasado aparece marcado; em outro mês, não', () => {
    expect(plannedPurchases('2026-12', '2026-12', [w('velho', '2026-10-01')], []).map((p) => [p.id, p.late])).toEqual([['velho', true]])
    expect(plannedPurchases('2027-01', '2026-12', [w('velho', '2026-10-01')], [])).toEqual([])
  })
  it('apagado não conta e sem preço soma zero', () => {
    const l = plannedPurchases('2026-12', '2026-12', [{ ...w('a', '2026-12-01'), deletedAt: '2026-12-02' }, w('b', '2026-12-01', 'quero', null)], [])
    expect(l.map((p) => p.id)).toEqual(['b'])
    expect(plannedTotal(l)).toBe(0)
  })
})
