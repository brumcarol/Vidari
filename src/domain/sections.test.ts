import { describe, expect, it } from 'vitest'
import { joinSections, splitSections } from './sections'

describe('seções das notas', () => {
  it('texto antigo vira a seção Geral', () => {
    expect(splitSections('uma nota\nde duas linhas')).toEqual([{ title: '', body: 'uma nota\nde duas linhas' }])
    expect(splitSections('')).toEqual([{ title: '', body: '' }])
  })
  it('separa pelas linhas “## ” e volta igual', () => {
    const t = 'intro\n\n## Viagem\nlevar casaco\n\n## Ideias\n- a\n- b'
    const s = splitSections(t)
    expect(s.map((x) => x.title)).toEqual(['', 'Viagem', 'Ideias'])
    expect(s[1]?.body).toBe('levar casaco')
    expect(joinSections(s)).toBe(t)
  })
  it('sem texto antes, não mostra a Geral vazia', () => {
    expect(splitSections('## A\nx').map((x) => x.title)).toEqual(['A'])
  })
})
