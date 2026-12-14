import { describe, expect, it } from 'vitest'
import { currentDraft, draftDays, missing, moveDay, placeIn, planChanges, takeFrom, type PlanDraft, type PlanTask } from './plan'
import { describeWhen, flexTarget, timesPerPeriod } from './house'

const t = (id: string, p: Partial<PlanTask>): PlanTask => ({ id, title: id, frequency: 'semanal', weekdays: [], monthDays: [], ...p })
const empty: PlanDraft = { week: {}, month: {}, daily: {} }

describe('Quantas vezes na semana ou no mês', () => {
  it('o "X vezes" vale quando não há dia marcado', () => {
    expect(timesPerPeriod(t('a', { perPeriod: 2 }))).toBe(2)
    expect(timesPerPeriod(t('a', { weekdays: [1, 4] }))).toBe(2)
    expect(timesPerPeriod(t('a', {}))).toBe(1)
    expect(flexTarget(t('a', { perPeriod: 3 }))).toBe(3)
    expect(flexTarget(t('a', { perPeriod: 3, weekdays: [1] }))).toBeNull()
    expect(describeWhen({ ...t('a', { perPeriod: 2 }), timeOfDay: null, period: null })).toBe('2 vezes na semana')
    expect(describeWhen({ ...t('a', { frequency: 'mensal', perPeriod: 2 }), timeOfDay: null, period: null })).toBe('2 vezes no mês')
  })
})

describe('Montar a rotina', () => {
  const cabelo = t('cabelo', { perPeriod: 2 })
  const unhas = t('unhas', { weekdays: [4] })
  const pontas = t('pontas', { frequency: 'mensal' })
  const skin = t('skin', { frequency: 'diario' })
  const tasks = [cabelo, unhas, pontas, skin]
  const onRoutine = new Set(['unhas', 'skin'])
  const isIn = (x: PlanTask) => onRoutine.has(x.id)
  const base = currentDraft(tasks, isIn)

  it('começa como está hoje: só o que está na rotina tem dia', () => {
    expect(base).toEqual({ week: { cabelo: [], unhas: [4] }, month: { pontas: [] }, daily: { skin: true } })
    expect(missing(cabelo, draftDays(empty, base, cabelo))).toBe(2)
    expect(missing(unhas, draftDays(empty, base, unhas))).toBe(0)
  })

  it('encaixar, mover e tirar mudam só o rascunho', () => {
    let d = placeIn(empty, base, cabelo, 2)
    d = placeIn(d, base, cabelo, 2)
    d = placeIn(d, base, cabelo, 5)
    expect(draftDays(d, base, cabelo)).toEqual([2, 5])
    d = moveDay(d, base, unhas, 4, 6)
    expect(draftDays(d, base, unhas)).toEqual([6])
    d = takeFrom(d, base, cabelo, 5)
    expect(missing(cabelo, draftDays(d, base, cabelo))).toBe(1)
    d = placeIn(d, base, pontas, 15)
    expect(draftDays(d, base, pontas)).toEqual([15])
  })

  it('confirmar grava só o que mudou; sem nenhum dia, sai da rotina', () => {
    let d = placeIn(empty, base, cabelo, 2)
    d = placeIn(d, base, cabelo, 5)
    d = takeFrom(d, base, unhas, 4)
    d = placeIn(d, base, pontas, 15)
    d = { ...d, daily: { skin: false } }
    expect(planChanges(tasks, isIn, d)).toEqual([
      { taskId: 'cabelo', weekdays: [2, 5] },
      { taskId: 'unhas', off: true },
      { taskId: 'pontas', monthDays: [15] },
      { taskId: 'skin', off: true },
    ])
    expect(planChanges(tasks, isIn, empty)).toEqual([])
  })

  it('a que estava na rotina sem dia marcado e não foi encaixada continua igual', () => {
    const flex = t('flex', { perPeriod: 2 })
    expect(planChanges([flex], () => true, empty)).toEqual([])
  })
})
