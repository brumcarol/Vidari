import { describe, expect, it } from 'vitest'
import { groupHits, searchAll, snippetOf } from './search-all'

const docs = [
  { key: 'a', group: 'Treinos', title: 'Agachamento livre', sub: 'Exercício · Musculação' },
  { key: 'b', group: 'Diário', title: 'Reflexão do dia', text: 'Hoje acordei bem. Voltei a agachar sem dor no joelho, que alegria.' },
  { key: 'c', group: 'Páginas', title: 'Treinos', sub: 'Saúde' },
  { key: 'd', group: 'Poemas', title: 'Ação', text: 'mar' },
]

describe('busca geral', () => {
  it('ignora acentos e maiúsculas e pede todas as palavras', () => {
    expect(searchAll(docs, 'AGACHA').map((h) => h.key)).toEqual(['a', 'b'])
    expect(searchAll(docs, 'acao').map((h) => h.key)).toEqual(['d', 'a'])
    expect(searchAll(docs, 'agachar joelho').map((h) => h.key)).toEqual(['b'])
    expect(searchAll(docs, '  ')).toEqual([])
  })
  it('mostra um trecho quando achou dentro do texto', () => {
    const [b] = searchAll(docs, 'joelho')
    expect(b!.snippet).toContain('joelho')
    expect(snippetOf('abc', ['z'])).toBeNull()
  })
  it('agrupa na ordem do melhor resultado', () => {
    expect(groupHits(searchAll(docs, 'trein')).map((g) => g.group)).toEqual(['Páginas'])
  })
})
