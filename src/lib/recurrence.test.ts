import { describe, expect, it } from 'vitest'
import { occursOn } from './recurrence'

describe('recorrência de compromissos', () => {
  it('pontual: só na própria data', () => {
    expect(occursOn({ date: '2026-12-03' }, '2026-12-03')).toBe(true)
    expect(occursOn({ date: '2026-12-03' }, '2026-12-10')).toBe(false)
  })
  it('semanal: mesmo dia da semana, a partir da data inicial', () => {
    const e = { date: '2026-11-26', recurrence: 'FREQ=WEEKLY' } // quinta
    expect(occursOn(e, '2026-12-03')).toBe(true)
    expect(occursOn(e, '2026-12-04')).toBe(false)
    expect(occursOn(e, '2026-11-19')).toBe(false)
  })
  it('semanal com dias escolhidos e intervalo', () => {
    const e = { date: '2026-11-29', recurrence: 'FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE' } // domingo
    expect(occursOn(e, '2026-11-30')).toBe(true) // seg da semana 0
    expect(occursOn(e, '2026-12-02')).toBe(true) // qua da semana 0
    expect(occursOn(e, '2026-12-07')).toBe(false) // semana 1
    expect(occursOn(e, '2026-12-14')).toBe(true) // semana 2
  })
  it('mensal: mesmo dia do mês, respeitando UNTIL', () => {
    const e = { date: '2026-10-03', recurrence: 'FREQ=MONTHLY;UNTIL=20261231' }
    expect(occursOn(e, '2026-12-03')).toBe(true)
    expect(occursOn(e, '2026-12-04')).toBe(false)
    expect(occursOn(e, '2027-01-03')).toBe(false)
  })
})
