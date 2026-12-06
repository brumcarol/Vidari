import { describe, expect, it } from 'vitest'
import { splitNumber } from './SubpageHub'

describe('splitNumber', () => {
  it('tira o primeiro número do texto do cartão', () => {
    expect(splitNumber('12 títulos · 3 para ver')).toEqual({ num: '12', rest: 'títulos · 3 para ver' })
    expect(splitNumber('assistindo 2')).toEqual({ num: '2', rest: 'assistindo' })
  })
  it('sem número, nada', () => {
    expect(splitNumber('em construção')).toBeNull()
    expect(splitNumber(null)).toBeNull()
  })
})
