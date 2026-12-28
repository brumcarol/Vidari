import { describe, expect, it } from 'vitest'
import { autoViews, isManualViews, levelOf, routineLevel, routineViews, viewsOf } from './calendar-rules'

describe('regra automática do Calendário', () => {
  it('pela repetição', () => {
    expect(autoViews(null)).toEqual(['mes', 'semana', 'dia'])
    expect(autoViews('FREQ=MONTHLY;BYMONTHDAY=3')).toEqual(['mes', 'semana', 'dia'])
    expect(autoViews('FREQ=YEARLY')).toEqual(['mes', 'semana', 'dia'])
    expect(autoViews('FREQ=WEEKLY;BYDAY=MO')).toEqual(['semana', 'dia'])
    expect(autoViews('FREQ=DAILY')).toEqual(['dia'])
  })
  it('manual = 1 ou 2 visões; as 3 ou nenhuma = automático', () => {
    expect(isManualViews(['mes'])).toBe(true)
    expect(isManualViews(['mes', 'semana', 'dia'])).toBe(false)
    expect(isManualViews([])).toBe(false)
    expect(viewsOf({ views: ['mes', 'semana', 'dia'], recurrence: 'FREQ=WEEKLY;BYDAY=MO' })).toEqual(['semana', 'dia'])
    expect(viewsOf({ views: ['mes'], recurrence: 'FREQ=WEEKLY;BYDAY=MO' })).toEqual(['mes'])
  })
  it('o filtro: cada coisa num nível só', () => {
    expect(routineLevel({ frequency: 'mensal', weekdays: [] })).toBe('mensal')
    expect(routineLevel({ weekdays: [], onlyDate: '2026-12-03' })).toBe('mensal')
    expect(routineLevel({ frequency: 'semanal', weekdays: [6] })).toBe('semanal')
    expect(routineLevel({ frequency: 'diario', weekdays: [1, 3] })).toBe('semanal')
    expect(routineLevel({ frequency: 'diario', weekdays: [] })).toBe('diario')
    expect(levelOf({ recurrence: null })).toBe('mensal')
    expect(levelOf({ recurrence: 'FREQ=WEEKLY;BYDAY=MO' })).toBe('semanal')
    expect(levelOf({ recurrence: 'FREQ=DAILY' })).toBe('diario')
  })
  it('rotina', () => {
    expect(routineViews({ frequency: 'mensal', weekdays: [] })).toEqual(['mes', 'semana', 'dia'])
    // 28/12: tudo da rotina nas três visões
    expect(routineViews({ frequency: 'semanal', weekdays: [6] })).toEqual(['mes', 'semana', 'dia'])
    expect(routineViews({ frequency: 'diario', weekdays: [1, 3] })).toEqual(['mes', 'semana', 'dia'])
    expect(routineViews({ frequency: 'diario', weekdays: [] })).toEqual(['mes', 'semana', 'dia'])
    expect(routineViews({ weekdays: [], onlyDate: '2026-12-03' })).toEqual(['mes', 'semana', 'dia'])
  })
})
