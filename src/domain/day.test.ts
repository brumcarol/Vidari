import { describe, expect, it } from 'vitest'
import type { CalendarEvent } from './entities'
import { eventShowsIn, eventsOn } from './day'

const ev = (id: string, views?: CalendarEvent['views']) => ({ id, title: id, date: '2026-12-03', allDay: false, createdAt: '', updatedAt: '', views }) as CalendarEvent

describe('visões do Calendário', () => {
  it('sem escolha aparece nas 3', () => {
    expect(eventShowsIn(ev('a'), 'mes')).toBe(true)
    expect(eventShowsIn(ev('b', []), 'dia')).toBe(true)
  })
  it('respeita as visões escolhidas', () => {
    const list = [ev('todas'), ev('so-mes', ['mes']), ev('semana-dia', ['semana', 'dia'])]
    expect(eventsOn(list, '2026-12-03', 'dia').map((e) => e.id)).toEqual(['todas', 'semana-dia'])
    expect(eventsOn(list, '2026-12-03', 'mes').map((e) => e.id)).toEqual(['todas', 'so-mes'])
    expect(eventsOn(list, '2026-12-03').map((e) => e.id)).toHaveLength(3)
  })
})
