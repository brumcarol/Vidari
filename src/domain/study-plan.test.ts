import { describe, expect, it } from 'vitest'
import type { CalendarEvent } from './entities'
import { planBase, studyPlanOps } from './study-plan'

const T = '11111111-1111-4111-8111-111111111111'
const ev = (p: Partial<CalendarEvent>): CalendarEvent => ({ id: 'e1', title: 'Inglês', date: '2026-12-01', allDay: false, createdAt: '', updatedAt: '', deletedAt: null, studyTopicId: T, kind: 'estudo', ...p }) as CalendarEvent

describe('Montar a rotina de estudos', () => {
  it('lê os dias e o horário da sessão que se repete', () => {
    const e = ev({ recurrence: 'FREQ=WEEKLY;BYDAY=MO,WE', startTime: '19:00', endTime: '19:30' })
    expect(planBase([e], T, '2026-12-22')).toEqual({ days: [1, 3], at: '19:00', minutes: 30 })
    expect(planBase([ev({ recurrence: 'FREQ=WEEKLY;BYDAY=MO;UNTIL=20261201' })], T, '2026-12-22').days).toEqual([])
  })
  it('cria a sessão nova quando não tinha', () => {
    const ops = studyPlanOps([], [{ topicId: T, title: 'Inglês', days: [2, 4], at: '08:00', minutes: 45 }], '2026-12-22')
    expect(ops).toEqual([{ op: 'create', data: expect.objectContaining({ recurrence: 'FREQ=WEEKLY;BYDAY=TU,TH', startTime: '08:00', endTime: '08:45', date: '2026-12-22', studyTopicId: T }) }])
  })
  it('termina a antiga ontem (guarda o histórico) e começa a nova hoje', () => {
    const e = ev({ recurrence: 'FREQ=WEEKLY;BYDAY=MO', startTime: '19:00', endTime: '19:30' })
    const ops = studyPlanOps([e], [{ topicId: T, title: 'Inglês', days: [1, 5], at: '19:00', minutes: 30 }], '2026-12-22')
    expect(ops[0]).toEqual({ op: 'update', id: 'e1', patch: { recurrence: 'FREQ=WEEKLY;BYDAY=MO;UNTIL=20261221' } })
    expect(ops[1]).toMatchObject({ op: 'create', data: { recurrence: 'FREQ=WEEKLY;BYDAY=MO,FR' } })
  })
  it('sem mudança não grava nada; sem dias, a sessão de hoje sai', () => {
    const e = ev({ recurrence: 'FREQ=WEEKLY;BYDAY=MO', startTime: '19:00', endTime: '19:30' })
    expect(studyPlanOps([e], [{ topicId: T, title: 'Inglês', days: [1], at: '19:00', minutes: 30 }], '2026-12-22')).toEqual([])
    expect(studyPlanOps([ev({ date: '2026-12-22', recurrence: 'FREQ=WEEKLY;BYDAY=MO' })], [{ topicId: T, title: 'Inglês', days: [], at: '19:00', minutes: 30 }], '2026-12-22')).toEqual([{ op: 'remove', id: 'e1' }])
  })
  it('um idioma inteiro (g:) vira sessão do grupo e é lido de volta', () => {
    const [op] = studyPlanOps([], [{ topicId: `g:${T}`, title: 'Inglês', days: [2], at: '19:00', minutes: 30 }], '2026-12-22')
    expect(op).toMatchObject({ op: 'create', data: { studyTopicId: null, studyGroupId: T } })
    const e = ev({ studyTopicId: null, studyGroupId: T, recurrence: 'FREQ=WEEKLY;BYDAY=TU' })
    expect(planBase([e], `g:${T}`, '2026-12-22').days).toEqual([2])
    expect(planBase([e], T, '2026-12-22').days).toEqual([])
  })
})
