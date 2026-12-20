import { describe, expect, it } from 'vitest'
import { hoursLabel, minutesByDay, sessionMinutes, studyStreak, weeklyMinutes, weekStart } from './study-progress'

const s = [{ id: 'a', startTime: '09:00', endTime: '10:30' }, { id: 'b' }]
const logs = [
  { eventId: 'a', date: '2026-12-20', done: true },
  { eventId: 'b', date: '2026-12-19', done: true },
  { eventId: 'a', date: '2026-12-18', done: true },
  { eventId: 'a', date: '2026-12-16', done: false },
  { eventId: 'x', date: '2026-12-15', done: true },
]

describe('acompanhamento dos estudos', () => {
  it('minutos por sessão e por dia (só as feitas)', () => {
    expect(sessionMinutes(s[0]!)).toBe(90)
    expect(sessionMinutes(s[1]!)).toBe(60)
    const m = minutesByDay(s, logs)
    expect([...m.entries()]).toEqual([['2026-12-20', 90], ['2026-12-19', 60], ['2026-12-18', 90]])
  })
  it('semanas de domingo a sábado', () => {
    expect(weekStart('2026-12-20')).toBe('2026-12-20') // domingo
    expect(weekStart('2026-12-19')).toBe('2026-12-13')
    const w = weeklyMinutes(minutesByDay(s, logs), '2026-12-20', 3)
    expect(w).toEqual([{ start: '2026-12-06', minutes: 0 }, { start: '2026-12-13', minutes: 150 }, { start: '2026-12-20', minutes: 90 }])
  })
  it('sequência termina hoje ou ontem', () => {
    const m = minutesByDay(s, logs)
    expect(studyStreak(m, '2026-12-20')).toBe(3)
    expect(studyStreak(m, '2026-12-21')).toBe(3)
    expect(studyStreak(m, '2026-12-22')).toBe(0)
    expect(hoursLabel(150)).toBe('2 h 30')
  })
})
