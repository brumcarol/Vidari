import { describe, expect, it } from 'vitest'
import { symbolFor } from './topic-symbols'

describe('símbolos dos tópicos', () => {
  it('cada trabalho tem o seu, sem repetir', () => {
    const all = ['Banhos', 'Óleos', 'Sprays', 'Poções', 'Feitiços', 'Encantamentos', 'Amuletos', 'Talismãs'].map((t) => symbolFor(t))
    expect(new Set(all).size).toBe(8)
    expect(all).not.toContain('🔖')
  })
  it('sem regra, usa o do capítulo', () => {
    expect(symbolFor('Grego', 'Panteões')).toBe(symbolFor('Panteões'))
    expect(symbolFor('Qualquer coisa')).toBe('🔖')
  })
})
