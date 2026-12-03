import { describe, expect, it } from 'vitest'
import { applyFilters, applyGrouping, applySorts, runView } from './engine'
import { emptyConfig } from './types'

const items = [
  { id: '1', title: 'Água', pillar: 'saude', due: '2026-12-05' },
  { id: '2', title: 'Orçamento', pillar: 'financas', due: null },
  { id: '3', title: 'Ética', pillar: 'estudos', due: '2026-12-01' },
  { id: '4', title: 'Academia', pillar: 'saude', due: '2026-12-02' },
]

describe('motor de visualizações', () => {
  it('filtra com "todas" e "qualquer"', () => {
    expect(applyFilters(items, { match: 'all', filters: [{ field: 'pillar', op: 'eq', value: 'saude' }] })).toHaveLength(2)
    expect(
      applyFilters(items, { match: 'any', filters: [{ field: 'pillar', op: 'eq', value: 'saude' }, { field: 'pillar', op: 'eq', value: 'estudos' }] }),
    ).toHaveLength(3)
    expect(applyFilters(items, { match: 'all', filters: [{ field: 'title', op: 'contains', value: 'etica' }] })).toHaveLength(0)
    expect(applyFilters(items, { match: 'all', filters: [{ field: 'due', op: 'empty' }] })).toHaveLength(1)
  })
  it('ordena em português e deixa vazios no fim', () => {
    expect(applySorts(items, [{ field: 'title', dir: 'asc' }]).map((i) => i.title)).toEqual(['Academia', 'Água', 'Ética', 'Orçamento'])
    expect(applySorts(items, [{ field: 'due', dir: 'asc' }]).at(-1)!.id).toBe('2')
  })
  it('agrupa', () => {
    expect(applyGrouping(items, 'pillar').map((g) => [g.key, g.items.length])).toEqual([
      ['saude', 2],
      ['financas', 1],
      ['estudos', 1],
    ])
  })
  it('nunca altera os dados originais', () => {
    const copy = structuredClone(items)
    runView(items, { ...emptyConfig(), sorts: [{ field: 'title', dir: 'desc' }], groupBy: 'pillar' })
    expect(items).toEqual(copy)
  })
})
