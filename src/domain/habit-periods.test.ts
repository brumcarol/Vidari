import { describe, expect, it } from 'vitest'
import { deltaLabel, periodLabel, rangeOf, shiftPeriod } from './habit-periods'

describe('períodos da Evolução', () => {
  it('rangeOf: dia, semana (começa no domingo), mês e ano', () => {
    expect(rangeOf('dia', '2026-12-06')).toEqual({ from: '2026-12-06', to: '2026-12-06' })
    expect(rangeOf('semana', '2026-12-09')).toEqual({ from: '2026-12-06', to: '2026-12-12' })
    expect(rangeOf('mes', '2026-02-10')).toEqual({ from: '2026-02-01', to: '2026-02-28' })
    expect(rangeOf('ano', '2026-07-01')).toEqual({ from: '2026-01-01', to: '2026-12-31' })
  })
  it('shiftPeriod: anda para trás e para frente, virando o ano', () => {
    expect(shiftPeriod('dia', '2026-01-01', -1)).toBe('2025-12-31')
    expect(shiftPeriod('semana', '2026-12-09', -1)).toBe('2026-11-29')
    expect(shiftPeriod('mes', '2026-01-31', -1)).toBe('2025-12-01')
    expect(shiftPeriod('mes', '2026-12-15', 1)).toBe('2027-01-01')
    expect(shiftPeriod('ano', '2026-05-05', -1)).toBe('2025-01-01')
  })
  it('periodLabel', () => {
    expect(periodLabel('semana', '2026-12-08')).toBe('6 – 12 de dez')
    expect(periodLabel('semana', '2026-12-01')).toBe('29 de nov – 5 de dez')
    expect(periodLabel('mes', '2026-12-08')).toBe('Dezembro de 2026')
    expect(periodLabel('ano', '2026-12-08')).toBe('2026')
  })
  it('deltaLabel', () => {
    expect(deltaLabel(5, 3)).toEqual({ text: '+2 ▲', dir: 'up' })
    expect(deltaLabel(2, 3)).toEqual({ text: '−1 ▼', dir: 'down' })
    expect(deltaLabel(2, 2)).toEqual({ text: '=', dir: 'same' })
  })
})
