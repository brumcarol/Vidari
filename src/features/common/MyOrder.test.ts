import { describe, expect, it } from 'vitest'
import { applyOrder, reorderKeys } from './MyOrder'

describe('Minha ordem', () => {
  it('move dentro da lista mostrada e guarda o lugar das escondidas', () => {
    expect(reorderKeys([], ['a', 'b', 'c'], 'c', 0)).toEqual(['c', 'a', 'b'])
    // b está escondida por um filtro: continua no lugar dela
    expect(reorderKeys(['a', 'b', 'c', 'd'], ['a', 'c', 'd'], 'd', 0)).toEqual(['d', 'b', 'a', 'c'])
  })
  it('coisas novas entram no começo, o resto na ordem guardada', () => {
    const items = [{ id: 'x' }, { id: 'a' }, { id: 'b' }]
    expect(applyOrder(items, (i) => i.id, ['b', 'a']).map((i) => i.id)).toEqual(['x', 'b', 'a'])
    expect(applyOrder(items, (i) => i.id, []).map((i) => i.id)).toEqual(['x', 'a', 'b'])
  })
})
