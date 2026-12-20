import { describe, expect, it } from 'vitest'
import { groupRows, monthGroup } from './TableGroups'

describe('agrupar tabelas', () => {
  const rows = [{ c: 'b' }, { c: 'a' }, { c: null }, { c: 'b' }]
  it('reparte pelos valores, com “Sem …” no fim e a ordem das linhas mantida', () => {
    const g = groupRows(rows, { key: 'c', label: 'Categoria', get: (r) => r.c })
    expect(g.map((x) => [x.label, x.rows.length])).toEqual([['a', 1], ['b', 2], ['Sem categoria', 1]])
  })
  it('sem coluna escolhida, um grupo só com tudo', () => {
    expect(groupRows(rows, undefined)).toEqual([{ key: '', label: '', rows }])
  })
  it('mês: os mais recentes primeiro', () => {
    const g = groupRows([{ d: '2026-11-03' }, { d: '2026-12-01' }], { key: 'm', label: 'Mês', get: (r) => monthGroup(r.d) })
    expect(g.map((x) => x.label)).toEqual(['dezembro de 2026', 'novembro de 2026'])
  })
})
