import { describe, expect, it } from 'vitest'
import type { CheckRecord, RoutineBlock } from './entities'
import { periodDays, shiftPeriod, specOwnerOf, suggestSpec, summarize } from './records'

const rec = (p: Partial<CheckRecord>): CheckRecord => ({ id: Math.random().toString(36).slice(2), itemKind: 'habit', itemId: 'h', date: '2026-12-20', photos: [], ...p }) as CheckRecord

describe('registros ao concluir', () => {
  it('períodos: semana de domingo a sábado e o mês inteiro', () => {
    expect(periodDays('semana', '2026-12-20')).toEqual(['2026-12-20', '2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26'])
    expect(periodDays('mes', '2026-02-10')).toHaveLength(28)
    expect(shiftPeriod('mes', '2026-01-31', 1)).toBe('2026-02-01')
    expect(shiftPeriod('semana', '2026-12-20', -1)).toBe('2026-12-13')
  })
  it('resumo: conta registros e dias, soma o número, junta as coisas ligadas e as cores', () => {
    const list = [rec({ refType: 'livro', refId: 'b1', amount: 10 }), rec({ refType: 'livro', refId: 'b1', amount: 5, date: '2026-12-21', color: '#AA0000' }), rec({ refType: 'livro', refId: 'b2', date: '2026-11-30' })]
    const s = summarize(list, periodDays('mes', '2026-12-20'))
    expect(s.count).toBe(2)
    expect(s.days).toBe(2)
    expect(s.total).toBe(15)
    expect(s.refs).toEqual([{ type: 'livro', id: 'b1', count: 2, last: '2026-12-21' }])
    expect(s.colors.map((c) => c.hex)).toEqual(['#AA0000'])
  })
  it('sugestão pelo nome e o dono do modelo (cuidado de Beleza vale para a atividade da rotina dele)', () => {
    expect(suggestSpec('Ler 1 capítulo')?.refType).toBe('livro')
    expect(suggestSpec('Fazer a unha')?.fields).toContain('cor')
    expect(suggestSpec('Pagar o boleto')).toBeNull()
    const blocks = [{ id: 'r1', beautyTaskId: 'bt' }] as RoutineBlock[]
    expect(specOwnerOf('routine', 'r1', blocks)).toEqual({ kind: 'beleza', id: 'bt' })
    expect(specOwnerOf('habit', 'h1', blocks)).toEqual({ kind: 'habit', id: 'h1' })
  })
})
