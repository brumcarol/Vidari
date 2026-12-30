import { describe, expect, it } from 'vitest'
import type { HealthMed, HealthMedLog } from './entities'
import { doseId, dosesOn, medWeek, runningOut, stockLeft } from './meds'
import { buildNotices, medKey, NOTICE_PREFS, parseMedKey, type NoticeSource } from './notices'

const base = { createdAt: '2026-12-01T00:00:00Z', updatedAt: '2026-12-01T00:00:00Z' }
const med = (o: object = {}) => ({ ...base, id: '11111111-1111-4111-8111-111111111111', name: 'Remédio', dose: '1 comprimido', times: ['21:00', '08:00'], weekdays: [], startsOn: '2026-12-01', endsOn: null, stock: 12, stockAt: '2026-12-29T00:00:00Z', perDose: 1, notify: true, archived: false, position: 0, ...o }) as HealthMed
const log = (m: HealthMed, date: string, time: string, o: object = {}) => ({ ...base, id: doseId(m.id, date, time), medId: m.id, date, time, taken: true, takenAt: `${date}T12:00:00Z`, ...o }) as HealthMedLog

describe('remédios', () => {
  it('as doses do dia em ordem, só nos dias certos', () => {
    const m = med()
    expect(dosesOn([m], [log(m, '2026-12-30', '08:00')], '2026-12-30').map((d) => [d.time, d.taken])).toEqual([['08:00', true], ['21:00', false]])
    expect(dosesOn([med({ weekdays: [1] })], [], '2026-12-30')).toEqual([])
    expect(dosesOn([med({ endsOn: '2026-12-29' })], [], '2026-12-30')).toEqual([])
  })
  it('a caixa diminui ao tomar e volta ao desmarcar', () => {
    const m = med()
    expect(stockLeft(m, [log(m, '2026-12-30', '08:00'), log(m, '2026-12-28', '08:00')])).toBe(11)
    expect(stockLeft(m, [log(m, '2026-12-30', '08:00', { taken: false })])).toBe(12)
    expect(runningOut(m, 11)).toBe(false)
    expect(runningOut(m, 10)).toBe(true)
    expect(runningOut(m, null)).toBe(false)
  })
  it('a semana', () => expect(medWeek([med()], [], '2026-12-30').map((d) => d.total)).toEqual([2, 2, 2, 2, 2, 2, 2]))
  it('avisa na hora, mesmo no silêncio, só os escolhidos', () => {
    const m = med({ times: ['23:30'] })
    const s = { now: new Date('2026-12-30T15:00:00Z'), today: '2026-12-30', itemsOn: () => [], bills: [], documents: [], people: [], habits: [], closed: true, meds: [m], medLogs: [] } as NoticeSource
    const of = (x: Partial<NoticeSource>, p = {}) => buildNotices({ ...NOTICE_PREFS, ...p }, { ...s, ...x }, 0).filter((n) => n.key.startsWith('remedio'))
    expect(of({})).toMatchObject([{ at: '2026-12-31T02:30:00.000Z', title: 'Hora do remédio', body: '23:30 · Remédio, 1 comprimido' }])
    expect(of({}, { meds: { on: true, name: false } })[0]!.body).toBe('23:30')
    expect(of({ medLogs: [log(m, '2026-12-30', '23:30')] })).toEqual([])
    expect(of({ meds: [{ ...m, notify: false }] })).toEqual([])
    const key = medKey(m.id, '2026-12-30', '23:30')
    expect(of({ medLater: { [key]: '2026-12-31T03:00:00.000Z' } }).map((n) => n.key)).toEqual([key, `${key}:de-novo`])
    expect(parseMedKey(`${key}:de-novo`)).toEqual({ medId: m.id, day: '2026-12-30', time: '23:30' })
    expect(parseMedKey('outra')).toBeNull()
  })
})
