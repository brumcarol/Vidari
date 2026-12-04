import { describe, expect, it } from 'vitest'
import { buildRule, describeRuleLong, occursOn } from './recurrence'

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

describe('Pôr no Calendário: regra exata', () => {
  it('monta a regra de cada jeito de repetir', () => {
    expect(buildRule('uma', { start: '2026-12-05' })).toBeNull()
    expect(buildRule('semana', { start: '2026-12-05', weekdays: [3, 1] })).toBe('FREQ=WEEKLY;BYDAY=MO,WE')
    expect(buildRule('semana', { start: '2026-12-05' })).toBe('FREQ=WEEKLY;BYDAY=SA')
    expect(buildRule('dias', { start: '2026-12-05', every: 3, until: '2026-12-31' })).toBe('FREQ=DAILY;INTERVAL=3;UNTIL=20261231')
    expect(buildRule('mes', { start: '2026-12-05' })).toBe('FREQ=MONTHLY;BYMONTHDAY=5')
  })
  it('descreve em português e repete nos dias certos', () => {
    expect(describeRuleLong('FREQ=WEEKLY;BYDAY=MO,WE', '2026-12-07')).toBe('toda seg e qua')
    expect(describeRuleLong('FREQ=DAILY;INTERVAL=3;UNTIL=20261231', '2026-12-05')).toBe('a cada 3 dias até 31/12')
    expect(describeRuleLong('FREQ=MONTHLY;BYMONTHDAY=5', '2026-12-05')).toBe('todo dia 5 do mês')
    const ev = { date: '2026-12-05', recurrence: 'FREQ=DAILY;INTERVAL=3;UNTIL=20261211' }
    expect(occursOn(ev, '2026-12-08')).toBe(true)
    expect(occursOn(ev, '2026-12-09')).toBe(false)
    expect(occursOn(ev, '2026-12-14')).toBe(false)
  })
})
