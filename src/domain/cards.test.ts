import { describe, expect, it } from 'vitest'
import { cardArt, layoutOf, marksOf, MEANING_GROUPS, readingOf, withField } from './cards'
import type { SpiritNode } from './entities'
import { spreadSeed } from './spirit'

const node = (p: Partial<SpiritNode>) => ({ book: 'taro', kind: 'carta', title: 'x', meta: {}, fields: [], builtinKey: null, ...p }) as SpiritNode

describe('cartas', () => {
  it('cada carta do Tarô tem o seu desenho; as dela e as do Cigano, não', () => {
    expect(cardArt(node({ builtinKey: 'taro:M8' }))).toBe('/cartas/m8.webp')
    expect(cardArt(node({ builtinKey: 'taro:Copas:14' }))).toBe('/cartas/copas-14.webp')
    expect(cardArt(node({ builtinKey: 'taro:naipe:Copas' }))).toBeNull()
    expect(cardArt(node({ book: 'cigano', builtinKey: 'cigano:3' }))).toBeNull()
  })
  it('um campo que ela tirou volta quando ela escreve', () => {
    expect(withField(node({}), 'a', 'A', 'oi')).toEqual([{ id: 'a', label: 'A', type: 'longo', origin: null, value: 'oi' }])
  })
  it('a leitura junta só o que está marcado e escrito', () => {
    const [a, b] = MEANING_GROUPS.taro
    const groups = [{ ...a!, items: [{ id: '1', t: 'Em pé', m: 'ação. ' }, { id: '2', t: 'Sentada', m: 'espera' }] }, { ...b!, items: [{ id: '3', t: 'Direita', m: '' }] }]
    expect(readingOf(groups, marksOf(node({ meta: { simbolos: ['1', '3'] } })))).toBe('Em pé: ação.')
  })
  it('a mesa se ajeita quando muda o número de cartas', () => {
    expect(layoutOf(node({ meta: { positions: ['', '', ''], layout: [[0, 0]] } }))).toEqual([[-1, 0], [0, 0], [1, 0]])
    expect(spreadSeed('x').map((n) => n.id).length).toBe(new Set(spreadSeed('x').map((n) => n.id)).size)
  })
})
