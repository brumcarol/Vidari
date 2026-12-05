import { describe, expect, it } from 'vitest'
import { describeRoutine, routineDueOn, routineIsFlexible, routineTargetOf } from './routine'

const base = { weekdays: [] as number[], monthDays: [] as number[], target: null as number | null, exdates: [] as string[], onlyDate: null as string | null }

describe('rotina: diária, semanal e mensal', () => {
  it('diária vale todo dia ou nos dias escolhidos', () => {
    expect(routineDueOn({ ...base, frequency: 'diario' }, '2026-12-03')).toBe(true)
    expect(routineDueOn({ ...base, frequency: 'diario', weekdays: [1] }, '2026-12-03')).toBe(false) // quinta
    expect(describeRoutine({ ...base, frequency: 'diario' })).toBe('todo dia')
  })
  it('sem frequência gravada conta como diária (atividades antigas)', () => {
    expect(routineDueOn({ ...base, frequency: undefined }, '2026-12-03')).toBe(true)
  })
  it('semanal em dias fixos ou X vezes por semana', () => {
    expect(routineDueOn({ ...base, frequency: 'semanal', weekdays: [4] }, '2026-12-03')).toBe(true)
    const flex = { ...base, frequency: 'semanal' as const, target: 2 }
    expect(routineIsFlexible(flex)).toBe(true)
    expect(routineDueOn(flex, '2026-12-03')).toBe(false)
    expect(routineTargetOf(flex)).toBe(2)
    expect(describeRoutine(flex)).toBe('2 vezes por semana')
  })
  it('mensal em dias do mês, com 29–31 no último dia dos meses curtos', () => {
    const m = { ...base, frequency: 'mensal' as const, monthDays: [6, 31] }
    expect(routineDueOn(m, '2026-12-06')).toBe(true)
    expect(routineDueOn(m, '2027-02-28')).toBe(true)
    expect(routineDueOn(m, '2026-12-30')).toBe(false)
    expect(describeRoutine(m)).toBe('dias 6 e 31')
    expect(describeRoutine({ ...base, frequency: 'mensal', target: 1 })).toBe('1 vez no mês')
  })
  it('"só este dia": a original pula a data e a cópia vale só nela', () => {
    expect(routineDueOn({ ...base, frequency: 'diario', exdates: ['2026-12-03'] }, '2026-12-03')).toBe(false)
    const copy = { ...base, frequency: 'diario' as const, onlyDate: '2026-12-03' }
    expect(routineDueOn(copy, '2026-12-03')).toBe(true)
    expect(routineDueOn(copy, '2026-12-04')).toBe(false)
    expect(describeRoutine(copy)).toBe('só em 03/12')
  })
})
