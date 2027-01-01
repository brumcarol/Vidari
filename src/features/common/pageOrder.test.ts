import { describe, expect, it } from 'vitest'
import type { PageDef } from '@/config/navigation'
import { movePage, sortKeys, sortPages } from './pageOrder'

const p = (key: string) => ({ key }) as PageDef

describe('ordem das páginas', () => {
  it('segue a lista salva e põe as novas no fim, na ordem de sempre', () => {
    expect(sortPages([p('a'), p('b'), p('c'), p('d')], ['c', 'a']).map((x) => x.key)).toEqual(['c', 'a', 'b', 'd'])
  })
  it('página com `first` entra no começo até ela escolher outro lugar', () => {
    const f = { ...p('n'), first: true }
    expect(sortPages([p('a'), f, p('b')], ['b', 'a']).map((x) => x.key)).toEqual(['n', 'b', 'a'])
    expect(sortPages([p('a'), f, p('b')], ['b', 'n', 'a']).map((x) => x.key)).toEqual(['b', 'n', 'a'])
  })
  it('sem lista salva, fica como sempre', () => {
    expect(sortPages([p('a'), p('b')], undefined).map((x) => x.key)).toEqual(['a', 'b'])
  })
  it('move uma casa e não passa das pontas', () => {
    expect(movePage([p('a'), p('b'), p('c')], 'c', -1)).toEqual(['a', 'c', 'b'])
    expect(movePage([p('a'), p('b')], 'a', -1)).toBeNull()
  })
  it('ordena as seções do menu pela lista salva, com as novas no fim', () => {
    expect(sortKeys(['organizacao', 'pilares', 'secao-estudos'], ['secao-estudos', 'organizacao'])).toEqual(['secao-estudos', 'organizacao', 'pilares'])
    expect(sortKeys(['a', 'b'], undefined)).toEqual(['a', 'b'])
  })
})
