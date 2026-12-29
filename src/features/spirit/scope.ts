import type { CalendarData } from '@/domain/calendar'
import type { SpiritArea } from '@/domain/practices'
import { areaOfBook } from '@/domain/spirit'

/** Só o que é espiritual (ou só de uma tradição), dos mesmos registros do Calendário geral. */
export const spiritOnly = (d: CalendarData, area?: SpiritArea): CalendarData => ({
  ...d,
  events: area ? [] : d.events.filter((e) => e.pillar === 'espiritualidade'),
  tasks: area ? [] : d.tasks.filter((t) => t.area === 'espiritualidade' || t.pillar === 'espiritualidade'),
  routine: d.routine.filter((b) => (area ? b.spiritArea === area : b.spiritual || !!b.spiritArea || b.pillar === 'espiritualidade')),
  habits: area ? [] : d.habits.filter((h) => h.pillar === 'espiritualidade'),
  spiritNodes: area ? (d.spiritNodes ?? []).filter((n) => areaOfBook(n.book) === area) : d.spiritNodes,
  spiritRecords: area ? (d.spiritRecords ?? []).filter((r) => r.area === area) : d.spiritRecords,
  houseTasks: [],
  fitSessions: [],
  foodMeals: [],
  shopLists: [],
  places: [],
  healthItems: [],
  favEditions: undefined,
  favPrefs: undefined,
  planCycles: undefined,
  planPrefs: undefined,
  people: undefined,
  documents: undefined,
  trips: undefined,
})
