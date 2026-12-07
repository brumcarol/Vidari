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

/** Categoria de lugar (Restaurante, Sorveteria, Museu…): nome, cor e símbolo. O lugar guarda o nome em `kind`. */
export type PlaceCat = { id: string; name: string; color: string; icon: string }
const CAT_COLORS = ['#c2577f', '#4f6fb0', '#4e8a6a', '#8a6248', '#8b6bb8', '#b0703a', '#3f8f8f', '#8a3550']
const CAT_ICONS: [RegExp, string][] = [
  [/restaur|comida|almo|jantar|pizz|burger/i, 'utensils'],
  [/sorvet|gelat|doce|confeit/i, 'ice-cream-cone'],
  [/museu|galeria|hist/i, 'landmark'],
  [/caf[eé]|padaria|brunch/i, 'coffee'],
  [/bar|vinho|drink/i, 'wine'],
  [/parque|pra[cç]a|jardim|trilha/i, 'trees'],
  [/loja|feira|shopping|brech/i, 'store'],
  [/show|m[uú]sica/i, 'music'],
  [/arte|ateli/i, 'palette'],
  [/praia|serra|montanha|viagem/i, 'mountain'],
]
export const iconForKind = (name: string) => CAT_ICONS.find(([re]) => re.test(name))?.[1] ?? 'map-pin'
const slug = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

/** As categorias salvas mais os tipos que os lugares já usam (cada um ganha cor e símbolo). */
export function placeCats(saved: PlaceCat[] | undefined, places: Pick<Place, 'kind'>[]): PlaceCat[] {
  const list = (saved ?? []).filter((c) => c && c.id && c.name)
  for (const k of kindsOf(places as Place[])) {
    if (list.some((c) => slug(c.name) === slug(k))) continue
    list.push({ id: `k-${slug(k).replace(/[^a-z0-9]+/g, '-')}`, name: k, color: CAT_COLORS[list.length % CAT_COLORS.length]!, icon: iconForKind(k) })
  }
  return list
}
export const placeCatOf = (cats: PlaceCat[], kind: string | null | undefined) => (kind ? (cats.find((c) => slug(c.name) === slug(kind)) ?? null) : null)
