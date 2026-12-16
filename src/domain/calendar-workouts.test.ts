import { describe, expect, it } from 'vitest'
import type { FitLog, FitSession } from './entities'
import { calendarItemsOn, workoutItemsOn, type CalendarData } from './calendar'

const base = { createdAt: '2026-11-01T12:00:00Z', updatedAt: '' }
const session = (id: string, p: Partial<FitSession>): FitSession => ({ id, name: id, weekdays: [], items: [], planOrder: {}, archived: false, position: 0, ...base, ...p }) as FitSession
const log = (sessionId: string, date: string): FitLog => ({ id: `l-${sessionId}-${date}`, sessionId, sessionName: sessionId, date, status: 'concluido', entries: [], ...base }) as FitLog
const data = (fitSessions: FitSession[], fitLogs: FitLog[] = []): CalendarData => ({ events: [], eventLogs: [], tasks: [], taskLogs: [], routine: [], routineLogs: [], habits: [], habitLogs: [], fitSessions, fitLogs })

// 2026-12-14 é segunda (1); 2026-12-13 é domingo (0)
describe('treinos na Rotina do dia', () => {
  it('entra no dia da semana da série, com horário, fim pela duração e período', () => {
    const d = data([session('A', { weekdays: [1], time: '07:00', durationMin: 50, modality: 'Musculação' }), session('B', { weekdays: [1], period: 'Noite' }), session('C', { weekdays: [0] })])
    const xs = workoutItemsOn(d, '2026-12-14')
    expect(xs.map((x) => x.id)).toEqual(['A', 'B'])
    expect(xs[0]).toMatchObject({ kind: 'workout', start: '07:00', end: '07:50', checkable: true, done: false, period: null })
    expect(xs[1]).toMatchObject({ start: null, period: 'noite' })
  })
  it('feito quando há registro do treino no dia; arquivadas não entram', () => {
    const d = data([session('A', { weekdays: [1] }), session('Z', { weekdays: [1], archived: true })], [log('A', '2026-12-14')])
    const xs = workoutItemsOn(d, '2026-12-14')
    expect(xs).toHaveLength(1)
    expect(xs[0]).toMatchObject({ done: true, logId: 'l-A-2026-12-14' })
  })
  it('só na diária (e na mini página do dia), não no mês nem na semana', () => {
    const d = data([session('A', { weekdays: [1] })])
    expect(calendarItemsOn(d, '2026-12-14', 'dia').some((i) => i.kind === 'workout')).toBe(true)
    expect(calendarItemsOn(d, '2026-12-14', null).some((i) => i.kind === 'workout')).toBe(true)
    expect(calendarItemsOn(d, '2026-12-14', 'semana').some((i) => i.kind === 'workout')).toBe(false)
    expect(calendarItemsOn(d, '2026-12-14', 'mes').some((i) => i.kind === 'workout')).toBe(false)
  })
})
