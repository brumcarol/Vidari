import { describe, expect, it } from 'vitest'
import { addDaysISO, formatCurrency, localDayOf, todayISO, weekdayOfISO } from './format'
import { moonPhase, moonPhaseName } from './moon'

describe('formatação regional', () => {
  it('usa reais', () => {
    expect(formatCurrency(1234.5).replace(/\s/g, ' ')).toBe('R$ 1.234,50')
  })
  it('data de hoje no fuso de Brasília', () => {
    // 02:00 UTC de 4/12 ainda é 3/12 em Brasília (UTC−3)
    expect(todayISO(new Date('2026-12-04T02:00:00Z'))).toBe('2026-12-03')
  })
  it('soma dias e dia da semana', () => {
    expect(addDaysISO('2026-12-31', 1)).toBe('2027-01-01')
    expect(weekdayOfISO('2026-12-06')).toBe(0) // domingo
  })
  it('fase da lua', () => {
    expect(moonPhaseName(moonPhase(new Date('2026-12-24T01:28:00Z')))).toBe('Lua cheia')
  })
  it('dia local de um carimbo em UTC (criado à noite no Brasil continua sendo hoje)', () => {
    expect(localDayOf('2026-12-07T00:29:00.000Z')).toBe('2026-12-06')
    expect(localDayOf('2026-12-07')).toBe('2026-12-07')
  })
})
