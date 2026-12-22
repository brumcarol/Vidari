import { describe, expect, it } from 'vitest'
import type { HealthEpisode } from './entities'
import { changesOf, dayOfEpisode, dropPerDay, episodeCost, episodeDays, fieldText, intensityCurve, intensityOnDay, medDays, notesByDay, ongoingEpisode, paceVsLast, previousEpisode, situationSummary, whatHelped } from './occurrences'

const ep = (id: string, x: Partial<HealthEpisode>): HealthEpisode => ({ id, situationId: 's', startDate: '2026-03-01', endDate: null, symptoms: [], evolution: [], meds: [], itemIds: [], extra: {}, alerts: [], photos: [], createdAt: '', updatedAt: '', deletedAt: null, ...x }) as HealthEpisode

describe('ocorrências', () => {
  it('duração com fim e em andamento', () => {
    expect(episodeDays({ startDate: '2026-03-01', endDate: '2026-03-05' }, '2026-12-01')).toEqual({ days: 5, ongoing: false })
    expect(episodeDays({ startDate: '2026-12-20', endDate: null }, '2026-12-21')).toEqual({ days: 2, ongoing: true })
  })
  it('dias de remédio e custo: Finanças manda quando tem gasto', () => {
    expect(medDays({ start: '2026-03-01', end: '2026-03-07' }, { endDate: null }, '2026-12-01')).toBe(7)
    expect(medDays({ start: null, end: null }, { endDate: null }, '2026-12-01')).toBeNull()
    const e = ep('a', { meds: [{ id: '1', name: 'A', cost: 20, expenseId: '00000000-0000-4000-8000-000000000001' }, { id: '2', name: 'B', cost: 15 }, { id: '3', name: 'C' }] })
    expect(episodeCost(e, () => 32.5)).toBe(47.5)
    expect(episodeCost(e, () => null)).toBe(35)
  })
  it('resumo da situação, anterior e o que ajudou', () => {
    const list = [ep('a', { startDate: '2026-03-01', endDate: '2026-03-05', intensity: 8, meds: [{ id: '1', name: 'X', effect: 'sim', cost: 10 }] }), ep('b', { startDate: '2026-07-01', endDate: '2026-07-03', intensity: 4 }), ep('c', { startDate: '2026-11-01' }), ep('d', { situationId: 'outra' })]
    const s = situationSummary(list, 's', '2026-11-02', () => null)
    expect(s.list.map((e) => e.id)).toEqual(['c', 'b', 'a'])
    expect([s.count, s.ongoing, s.avgDays, s.avgIntensity, s.total]).toEqual([3, 1, 4, 6, 10])
    expect(previousEpisode(list, list[2]!)?.id).toBe('b')
    expect(previousEpisode(list, list[0]!)).toBeNull()
    expect(whatHelped(list[0]!)).toEqual(['X'])
  })
  it('texto dos campos próprios', () => {
    expect(fieldText({ id: 'x', label: 'x', type: 'sim_nao' }, true)).toBe('Sim')
    expect(fieldText({ id: 'x', label: 'x', type: 'lista' }, ['pernas', 'braços'])).toBe('pernas, braços')
    expect(fieldText({ id: 'x', label: 'x', type: 'numero' }, '')).toBeNull()
  })
})

describe('acompanhamento do dia a dia (22/12)', () => {
  const note = (date: string, intensity: number, x: Record<string, unknown> = {}) => ({ id: date, date, text: '', intensity, ...x })
  const cur = ep('cur', { startDate: '2026-12-20', intensity: 8, evolution: [note('2026-12-21', 6), note('2026-12-22', 4, { change: 'comecei', changeWhat: 'Remédio A' })] })
  const prev = ep('prev', { startDate: '2026-11-02', endDate: '2026-11-06', intensity: 8, evolution: [note('2026-11-03', 8), note('2026-11-04', 7), note('2026-11-06', 2)] })
  it('dia do episódio, em andamento e a curva', () => {
    expect(ongoingEpisode([prev, cur], 's')?.id).toBe('cur')
    expect(ongoingEpisode([prev], 's')).toBeNull()
    expect(dayOfEpisode(cur, '2026-12-22')).toBe(3)
    expect(intensityCurve(cur)).toEqual([{ day: 1, value: 8 }, { day: 2, value: 6 }, { day: 3, value: 4 }])
    expect(notesByDay(cur).map((n) => n.day)).toEqual([3, 2])
  })
  it('compara com a última vez no mesmo dia, só com o que foi anotado', () => {
    expect(paceVsLast(cur, prev, 3)).toEqual({ now: 4, before: 7, pace: 'mais rapido' })
    expect(paceVsLast(cur, prev, 2)).toEqual({ now: 6, before: 8, pace: 'mais rapido' })
    expect(paceVsLast(ep('x', { startDate: '2026-12-20' }), prev, 3)).toBeNull()
    expect(intensityOnDay(prev, 4)).toBe(7)
  })
  it('ritmo do episódio e as mudanças', () => {
    expect(dropPerDay(cur)).toBe(2)
    expect(dropPerDay(ep('y', {}))).toBeNull()
    expect(changesOf(cur)).toEqual(['dia 3: comecei Remédio A'])
  })
})
