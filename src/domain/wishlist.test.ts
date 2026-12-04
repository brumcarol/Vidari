import { describe, expect, it } from 'vitest'
import type { WishlistItem } from './entities'
import { wishGroupOf, wishGroups } from './wishlist'

const hobbies = [
  { id: 'h1', name: 'Desenho' },
  { id: 'h2', name: 'Bordado' },
]
const item = (id: string, area: string | null, price: number | null = null, status: WishlistItem['status'] = 'quero') => ({ id, title: id, area, price, status, position: 0 }) as WishlistItem

describe('Wishlist: áreas', () => {
  it('casa, hobby e outros', () => {
    expect(wishGroupOf('casa', hobbies).label).toBe('Casa')
    expect(wishGroupOf('h:h1', hobbies)).toMatchObject({ kind: 'hobby', label: 'Desenho', hobbyId: 'h1' })
    expect(wishGroupOf('h:apagado', hobbies).kind).toBe('outro')
    expect(wishGroupOf(null, hobbies).label).toBe('Outros')
  })
  it('agrupa na ordem e soma o que falta comprar', () => {
    const g = wishGroups([item('a', null, 10), item('b', 'h:h1', 30), item('c', 'casa', 50), item('d', 'h:h2', 5), item('e', 'casa', 20, 'comprado')], hobbies)
    expect(g.map((x) => x.label)).toEqual(['Casa', 'Bordado', 'Desenho', 'Outros'])
    expect(g[0]!.toBuy).toBe(50)
    expect(g[0]!.items).toHaveLength(2)
  })
})
