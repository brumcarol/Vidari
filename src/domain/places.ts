import type { CalendarEvent, EntityLink, EventLog, FinExpense, Place, PlaceItem, PlaceItemKind, PlaceStatus, PlaceVisit } from './entities'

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

/** Lugar de comer e beber (mostra “Cardápio”; nos outros, “Itens e desejos”). */
/** O tipo do item: o escolhido, ou pelo lugar (comida/bebida em lugar de comer, pela categoria; produto nos outros). */
export const itemKindOf = (i: Pick<PlaceItem, 'kind' | 'category'>, food: boolean): PlaceItemKind => i.kind ?? (food ? (/bebida|drink|vinho|cervej|suco|caf[eé]|ch[aá]\b|coquetel/i.test(i.category ?? '') ? 'bebida' : 'comida') : 'produto')

export const isFoodPlace = (kind: string | null | undefined) => !!kind && /restaur|comida|almo|jantar|pizz|burger|hamb|sorvet|gelat|doce|confeit|caf[eé]|padaria|brunch|bar\b|vinho|drink|lanch|bistr|cozinha|sushi|japon|food|cervej|churras|açaí|acai|tapioca|pastel/i.test(kind)

/**
 * Planejamento financeiro do lugar (13/12). Três coisas que nunca se misturam:
 *  • orçamento: o que ela quer gastar (total e por visita);
 *  • estimativa: a soma dos preços do cardápio que ela ainda quer experimentar (não é gasto);
 *  • gasto real: só o que foi registrado nas visitas.
 */
export function placeMoney(p: Pick<Place, 'budget' | 'visitBudget' | 'visits'>, items: Pick<PlaceItem, 'status' | 'price'>[], spentOf: (v: PlaceVisit) => number | null = (v) => v.spent ?? null) {
  const visits = (p.visits ?? []).map((v) => ({ ...v, spent: spentOf(v) }))
  const spentVisits = visits.filter((v) => v.spent != null)
  const spent = spentVisits.reduce((n, v) => n + (v.spent ?? 0), 0)
  const wanted = items.filter((i) => i.status === 'quero')
  const estimate = wanted.reduce((n, i) => n + (i.price ?? 0), 0)
  const budget = p.budget ?? null
  return {
    budget,
    visitBudget: p.visitBudget ?? null,
    spent,
    /** quanto ainda cabe no orçamento (negativo = passou) */
    balance: budget == null ? null : budget - spent,
    perVisit: spentVisits.length ? spent / spentVisits.length : null,
    estimate,
    wantedCount: wanted.length,
    wantedNoPrice: wanted.filter((i) => i.price == null).length,
    /** visitas que passaram do orçamento por visita */
    overVisits: p.visitBudget == null ? 0 : spentVisits.filter((v) => (v.spent ?? 0) > p.visitBudget!).length,
  }
}

/** Nota do lugar a partir das experiências (média das notas das visitas); sem visitas com nota, a nota dada. */
export function placeScore(p: Pick<Place, 'rating' | 'visits'>) {
  const rated = (p.visits ?? []).filter((v) => v.rating != null && v.rating > 0)
  if (!rated.length) return { score: p.rating ?? null, count: 0 }
  return { score: Math.round((rated.reduce((n, v) => n + v.rating!, 0) / rated.length) * 10) / 10, count: rated.length }
}

/** O gasto de cada visita em Finanças (Etapa 3C): pelo id guardado na visita ou pela ligação antiga “visita:<id>”. */
export type VisitExpenseState = { state: 'financas'; expense: Pick<FinExpense, 'id' | 'amount'> } | { state: 'apagado' } | { state: 'fora'; spent: number } | { state: 'sem' }
export function visitExpenses(placeId: string, expenses: Pick<FinExpense, 'id' | 'amount' | 'deletedAt'>[], links: Pick<EntityLink, 'fromType' | 'fromId' | 'toType' | 'toId' | 'note' | 'deletedAt'>[]) {
  const byId = new Map(expenses.map((e) => [e.id, e]))
  const oldLink = new Map(links.filter((l) => !l.deletedAt && l.fromType === 'lugar' && l.fromId === placeId && l.toType === 'gasto' && l.note?.startsWith('visita:')).map((l) => [l.note!.slice(7), l.toId]))
  const of = (v: PlaceVisit): VisitExpenseState => {
    const id = v.expenseId ?? oldLink.get(v.id)
    if (id) {
      const e = byId.get(id)
      return e && !e.deletedAt ? { state: 'financas', expense: e } : { state: 'apagado' }
    }
    return v.spent ? { state: 'fora', spent: v.spent } : { state: 'sem' }
  }
  /** O valor que conta no planejamento: o de Finanças; sem gasto lá, o anotado na visita (ainda fora de Finanças). */
  const spentOf = (v: PlaceVisit): number | null => {
    const st = of(v)
    return st.state === 'financas' ? st.expense.amount : st.state === 'fora' ? st.spent : st.state === 'apagado' ? null : (v.spent ?? null)
  }
  return { of, spentOf }
}

/** Os itens de uma visita, com quantidade, valor e nota. As visitas antigas só guardavam quais foram. */
export type VisitLine = NonNullable<PlaceVisit['items']>[number]
export const visitLines = (v: PlaceVisit): VisitLine[] => v.items ?? (v.itemIds ?? []).map((id) => ({ id, qty: 1, price: null, rating: null }))
export const linesTotal = (lines: Pick<VisitLine, 'qty' | 'price'>[]) => Math.round(lines.reduce((n, l) => n + (l.price ?? 0) * l.qty, 0) * 100) / 100

/** Todas as vezes que ela pediu ou comprou um item, da mais nova para a mais antiga. */
export type ItemTime = { key: string; date: string; qty: number; price: number | null; rating: number | null; withWhom: string | null }
export function itemTimes(item: Pick<PlaceItem, 'id' | 'triedOn' | 'pricePaid' | 'rating'>, place: Pick<Place, 'visits'> | null): ItemTime[] {
  const out: ItemTime[] = (place?.visits ?? []).flatMap((v) =>
    visitLines(v)
      .filter((l) => l.id === item.id)
      .map((l) => ({ key: v.id, date: v.date, qty: l.qty, price: l.price ?? (item.triedOn === v.date ? (item.pricePaid ?? null) : null), rating: l.rating ?? null, withWhom: v.withWhom ?? null })),
  )
  // provou sem registrar uma visita: conta uma vez, com o que está no item
  if (!out.length && item.triedOn) out.push({ key: 'item', date: item.triedOn, qty: 1, price: item.pricePaid ?? null, rating: item.rating ?? null, withWhom: null })
  return out.sort((a, b) => b.date.localeCompare(a.date))
}
