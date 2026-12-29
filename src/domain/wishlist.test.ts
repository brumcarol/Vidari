import { describe, expect, it } from 'vitest'
import type { WishlistItem } from './entities'
import { DEFAULT_WISH_CATS, wishAreaOfCat, wishCats, wishGroupOf, wishGroups } from './wishlist'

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

describe('Wishlist: categorias dela', () => {
  const cats = [{ id: 'k1', name: 'Beleza', color: '#c2577f' }, ...DEFAULT_WISH_CATS]
  it('a área c:<id> vai para a categoria; categoria apagada vai para Outros', () => {
    expect(wishGroupOf('c:k1', hobbies, cats)).toMatchObject({ kind: 'cat', label: 'Beleza', catId: 'k1' })
    expect(wishGroupOf('c:sumiu', hobbies, cats).kind).toBe('outro')
  })
  it('agrupa na ordem das categorias e as prontas nunca somem', () => {
    const g = wishGroups([item('a', null), item('b', 'casa'), item('c', 'c:k1')], hobbies, cats)
    expect(g.map((x) => x.label)).toEqual(['Beleza', 'Casa', 'Outros'])
    expect(wishCats([{ id: 'k1', name: 'Beleza', color: '#000' }]).map((c) => c.id)).toEqual(['k1', 'casa', 'hobby', 'espiritualidade', 'outro'])
    expect(wishAreaOfCat('k1')).toBe('c:k1')
    expect(wishAreaOfCat('outro')).toBeNull()
  })
})
