import { describe, expect, it } from 'vitest'
import type { CalendarEvent, EventLog, HealthItem } from './entities'
import { apptId, planAppts, type ApptSeen } from './appointments'

const T = '2026-12-30'
const E1 = '11111111-1111-4111-8111-111111111111'
const ev = (o: object = {}) => ({ id: E1, title: 'Dentista', kind: 'consulta', date: '2027-01-14', allDay: false, startTime: '15:00', endTime: '16:00', recurrence: null, location: null, createdAt: '2026-12-01T00:00:00Z', updatedAt: '2026-12-01T00:00:00Z', ...o }) as unknown as CalendarEvent
const it0 = (o: object = {}) => ({ id: 'ficha', kind: 'consulta', name: 'Dentista', status: 'agendado', date: '2027-01-14', time: '15:00', place: null, files: [], position: 0, createdAt: '2026-12-01T00:00:00Z', updatedAt: '2026-12-01T00:00:00Z', ...o }) as unknown as HealthItem

/** Um mundinho que aplica o que o plano pede e roda de novo até parar. */
function world(events: CalendarEvent[], items: HealthItem[], logs: EventLog[] = []) {
  const w = {
    db: { events, health_items: items, event_logs: logs } as unknown as Record<string, { id: string; deletedAt?: string | null }[]>,
    seen: new Map() as ApptSeen,
    n: 0,
    now: T,
    put: (c: string, id: string, data: object) => void (w.db[c] = w.db[c]!.map((r) => (r.id === id ? { ...r, ...data, updatedAt: `2026-12-30T00:00:${String(++w.n).padStart(2, '0')}Z` } : r))),
    settle: () => {
      for (let i = 0; i < 6; i++) {
        const live = (c: string) => w.db[c]!.filter((r) => !r.deletedAt) as never
        const { ops, seen } = planAppts({ events: live('events'), items: live('health_items'), logs: live('event_logs'), today: w.now, seen: w.seen })
        w.seen = seen
        if (!ops.length) return
        for (const o of ops) {
          if (o.kind === 'insert') w.db[o.c] = w.db[o.c]!.some((r) => r.id === o.id) ? w.db[o.c]!.map((r) => (r.id === o.id ? { ...r, deletedAt: null } : r)) : [...w.db[o.c]!, { ...o.data, updatedAt: T } as never]
          else w.put(o.c, o.id, o.kind === 'update' ? o.data : { deletedAt: o.kind === 'remove' ? T : null })
        }
      }
      throw new Error('não parou')
    },
    ev: () => w.db.events!.filter((e) => !e.deletedAt) as unknown as CalendarEvent[],
    it: () => w.db.health_items!.filter((e) => !e.deletedAt) as unknown as HealthItem[],
  }
  w.settle()
  return w
}

describe('consulta única', () => {
  it('o compromisso do tipo Consulta ganha a ficha, uma vez só', () => {
    const w = world([ev(), ev({ id: '22222222-2222-4222-8222-222222222222', kind: 'aula' }), ev({ id: '33333333-3333-4333-8333-333333333333', date: '2026-12-01' })], [])
    expect(w.it()).toMatchObject([{ id: apptId(E1), name: 'Dentista', date: '2027-01-14', time: '15:00', status: 'agendado', eventId: E1 }])
  })
  it('a que já estava em Médicos é ligada, sem duplicar', () => {
    const w = world([ev()], [it0({ reason: 'dor' })])
    expect(w.it()).toHaveLength(1)
    expect(w.it()[0]).toMatchObject({ id: 'ficha', eventId: E1, reason: 'dor' })
  })
  it('mudar de um lado muda do outro', () => {
    const w = world([ev()], [])
    const id = apptId(E1)
    w.put('health_items', id, { date: '2027-01-20', time: '09:30', name: 'Dentista novo' })
    w.settle()
    expect(w.ev()[0]).toMatchObject({ title: 'Dentista novo', date: '2027-01-20', startTime: '09:30', endTime: '10:30' })
    w.put('events', E1, { location: 'Rua A', startTime: null, allDay: true })
    w.settle()
    expect(w.it()[0]).toMatchObject({ place: 'Rua A', time: null })
  })
  it('realizado e feito andam juntos, e acompanham a data', () => {
    const w = world([ev()], [])
    w.put('health_items', apptId(E1), { status: 'realizado', date: '2027-01-10' })
    w.settle()
    expect(w.ev()[0]).toMatchObject({ date: '2027-01-10' })
    expect(w.db.event_logs).toMatchObject([{ eventId: E1, date: '2027-01-10', done: true }])
    expect(w.it()[0]).toMatchObject({ status: 'realizado' })
    w.put('event_logs', w.db.event_logs![0]!.id, { done: false })
    w.settle()
    expect(w.it()[0]).toMatchObject({ status: 'agendado' })
  })
  it('cancelar tira do dia; excluir o compromisso cancela a ficha escrita, e desfazer traz de volta', () => {
    const w = world([ev()], [])
    w.put('health_items', apptId(E1), { reason: 'rotina' })
    w.settle()
    w.put('events', E1, { deletedAt: T })
    w.settle()
    expect(w.it()[0]).toMatchObject({ status: 'cancelado', eventId: null, reason: 'rotina' })
    w.put('events', E1, { deletedAt: null })
    w.settle()
    expect(w.it()).toHaveLength(1)
    expect(w.it()[0]).toMatchObject({ status: 'agendado', eventId: E1, reason: 'rotina' })
    w.put('health_items', apptId(E1), { status: 'cancelado' })
    w.settle()
    expect(w.ev()).toEqual([])
  })
  it('excluir a ficha tira do Calendário, e desfazer devolve os dois', () => {
    const w = world([ev()], [])
    w.put('health_items', apptId(E1), { deletedAt: T })
    w.settle()
    expect([w.ev(), w.it()]).toEqual([[], []])
    w.put('health_items', apptId(E1), { deletedAt: null })
    w.settle()
    expect([w.ev().length, w.it().length]).toEqual([1, 1])
  })
  it('a que se repete tem uma ficha só, na próxima vez', () => {
    const w = world([ev({ date: '2026-12-16', recurrence: 'FREQ=WEEKLY' })], [])
    expect(w.it()).toMatchObject([{ date: '2026-12-30' }])
    w.put('health_items', apptId(E1), { status: 'realizado', result: 'tudo bem' })
    w.settle()
    expect(w.it().map((i) => [i.date, i.status, i.result ?? null]).sort()).toEqual([['2026-12-30', 'realizado', 'tudo bem'], ['2027-01-06', 'agendado', null]])
    expect(w.ev()).toHaveLength(1)
    w.put('health_items', apptId(E1), { status: 'cancelado' })
    w.settle()
    expect(w.ev()[0]).toMatchObject({ exdates: ['2027-01-06'] })
    expect(w.it().find((i) => i.id === apptId(E1))).toMatchObject({ status: 'agendado', date: '2027-01-13' })
  })
  it('na primeira carga vale quem mudou por último', () => {
    const w = world([ev({ updatedAt: '2026-12-20T00:00:00Z', date: '2027-01-15' })], [it0({ eventId: E1, updatedAt: '2026-12-21T00:00:00Z', date: '2027-01-18' })])
    expect([w.ev()[0]!.date, w.it()[0]!.date]).toEqual(['2027-01-18', '2027-01-18'])
  })
})
