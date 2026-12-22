import { describe, expect, it } from 'vitest'
import type { Place } from './entities'
import { calendarItemsOn, conflictsOf, layoutDay, type CalendarData } from './calendar'

const place = (id: string, p: Partial<Place>) => ({ id, name: id, status: 'visitado', photos: [], createdAt: '', updatedAt: '', ...p }) as Place
const data = (places: Place[]): CalendarData => ({ events: [], eventLogs: [], tasks: [], taskLogs: [], routine: [], routineLogs: [], habits: [], habitLogs: [], places })

describe('visitas avaliadas no Calendário', () => {
  const d = data([
    place('Café', { visitedOn: '2026-12-20', rating: 4, visits: [{ id: 'a', date: '2026-12-10', time: '15:00', rating: 4.5 }, { id: 'b', date: '2026-12-12' }] }),
    place('Museu', { visits: [{ id: 'c', date: '2026-12-10', time: '15:10', rating: 5 }] }),
  ])
  const on = (iso: string) => calendarItemsOn(d, iso, 'mes')
  it('aparece no dia em que ela foi, com a nota e sem check', () => {
    expect(on('2026-12-10')[0]).toMatchObject({ kind: 'visit', id: 'Café', start: '15:00', origin: 'Visita · nota 4,5 de 5', checkable: false })
  })
  it('sem nota não aparece; a nota do lugar vale no dia em que foi', () => {
    expect(on('2026-12-12')).toHaveLength(0)
    expect(on('2026-12-20')).toHaveLength(1)
  })
  it('não conta como conflito de horário', () => {
    expect(conflictsOf(layoutDay(on('2026-12-10')))).toHaveLength(0)
  })
})
