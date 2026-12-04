import type { CalendarEvent, EventLog, Place, PlaceStatus } from './entities'

/**
 * Explorar: o status do lugar segue a visita marcada no Calendário.
 * - Visitado: marcado como visitado, ou a visita foi marcada como feita no Calendário.
 * - Planejado: tem visita marcada (o compromisso existe).
 * - Quero conhecer: o resto (inclusive quando a visita foi apagada do Calendário).
 */
export interface PlaceState {
  status: PlaceStatus
  visit: CalendarEvent | null
  /** a visita já passou e ainda não foi marcada como feita */
  overdue: boolean
  /** a visita foi marcada como feita no Calendário, mas o lugar ainda não foi avaliado */
  doneByCalendar: boolean
}

export function placeState(p: Place, events: CalendarEvent[], logs: EventLog[], today: string): PlaceState {
  const visit = p.visitEventId ? (events.find((e) => e.id === p.visitEventId) ?? null) : null
  if (p.status === 'visitado') return { status: 'visitado', visit, overdue: false, doneByCalendar: false }
  if (!visit) return { status: 'quero', visit: null, overdue: false, doneByCalendar: false }
  const done = logs.some((l) => l.eventId === visit.id && l.date === visit.date && l.done)
  if (done) return { status: 'visitado', visit, overdue: false, doneByCalendar: true }
  return { status: 'planejado', visit, overdue: visit.date < today, doneByCalendar: false }
}

/** Contadores do topo: "Quero conhecer" conta todos os ainda não visitados (inclui os planejados). */
export function placeCounts(states: PlaceState[]) {
  const visitados = states.filter((s) => s.status === 'visitado').length
  return { quero: states.length - visitados, planejado: states.filter((s) => s.status === 'planejado').length, visitado: visitados, todos: states.length }
}

/** Link do mapa: o que ela colou, ou uma busca pelo endereço. */
export function mapLink(p: Pick<Place, 'mapUrl' | 'address' | 'city' | 'name'>): string | null {
  if (p.mapUrl && /^https?:\/\//i.test(p.mapUrl)) return p.mapUrl
  const q = [p.address, p.city].filter(Boolean).join(', ')
  return q ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}` : null
}

const uniq = (xs: (string | null | undefined)[]) => [...new Set(xs.map((x) => x?.trim()).filter((x): x is string => !!x))].sort((a, b) => a.localeCompare(b, 'pt-BR'))
export const kindsOf = (ps: Place[]) => uniq(ps.map((p) => p.kind))
export const citiesOf = (ps: Place[]) => uniq(ps.map((p) => p.city))

export const stars = (n: number | null | undefined) => (n ? '★'.repeat(Math.round(n)) + '☆'.repeat(5 - Math.round(n)) : '')
