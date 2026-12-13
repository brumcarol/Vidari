import { describe, expect, it } from 'vitest'
import { topOf } from './LibraryViews'

describe('topOf (artistas e gêneros que mais aparecem na playlist)', () => {
  it('conta, ignora vazios e desempata pela ordem em que apareceram', () => {
    expect(topOf(['B', 'A', '', 'A', ' C ', 'B', 'A'], 2)).toEqual(['A', 'B'])
    expect(topOf(['X', 'Y'], 3)).toEqual(['X', 'Y'])
    expect(topOf([], 3)).toEqual([])
  })
})
