import type { FinExpense, FoodItem, LifeDocument, NoteLine, Person, Trip, TripCost } from './entities'
import { fold } from '@/lib/search'
import { addDaysISO, dateShort } from '@/lib/format'
import { newId } from '@/lib/id'

/** A central (28/12): as regras de Pessoas, Viagens, Documentos e Linha da vida, sem tela nenhuma. */
export const CENTRAL_COLOR = { pessoas: '#7a3f68', viagens: '#3f6c96', documentos: '#4b5c86', vida: '#7b4a78' } as const
export const CIRCLES = [['familia', 'Família'], ['amizades', 'Amizades'], ['trabalho', 'Trabalho']] as const
export const DOC_KINDS = [['pessoal', 'Pessoal'], ['casa', 'Casa'], ['garantias', 'Garantias']] as const
export const PERSON_COLORS = ['#a34a6e', '#4c7d6d', '#4a6aa0', '#8a5a45', '#6b4c9a', '#2f6f78', '#9a4a3c', '#5d6b3a'] as const
export const labelOf = (list: readonly (readonly [string, string])[], k: string) => list.find(([x]) => x === k)?.[1] ?? k
const alive = <T extends { deletedAt?: string | null }>(xs: T[] | undefined) => (xs ?? []).filter((x) => !x.deletedAt)
export const line = (t: string, extra: Partial<NoteLine> = {}): NoteLine => ({ id: newId().slice(0, 8), t: t.trim().slice(0, 1000), ...extra })
/** Quantos dias de `a` até `b`. */
export const daysTo = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000)
export const faltam = (n: number) => (n <= 0 ? 'hoje' : n === 1 ? 'amanhã' : `faltam ${n} dias`)

/* ---------- Pessoas ---------- */
const leap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0
/** O aniversário naquele ano; quem nasceu em 29/02 faz em 28/02 nos anos comuns. */
export const birthdayIn = (b: string, year: number) => `${year}-${b.slice(5) === '02-29' && !leap(year) ? '02-28' : b.slice(5)}`
export function nextBirthday(p: Pick<Person, 'birthday' | 'noYear'>, today: string): { date: string; in: number; age: number | null } | null {
  if (!p.birthday) return null
  const y = Number(today.slice(0, 4))
  const now = birthdayIn(p.birthday, y)
  const date = now >= today ? now : birthdayIn(p.birthday, y + 1)
  const age = p.noYear ? null : Number(date.slice(0, 4)) - Number(p.birthday.slice(0, 4))
  return { date, in: daysTo(today, date), age: age != null && age > 0 ? age : null }
}
export const dm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`
export const initial = (name: string) => [...name.trim()][0]?.toUpperCase() ?? '?'
export const colorOfPerson = (p: Pick<Person, 'color' | 'name'>) => p.color ?? PERSON_COLORS[[...p.name].reduce((a, c) => a + c.charCodeAt(0), 0) % PERSON_COLORS.length]!

/* ---------- Viagens ---------- */
export const DEFAULT_COSTS: TripCost[] = [{ id: 'hospedagem', name: 'Hospedagem', plan: 0 }, { id: 'transporte', name: 'Transporte', plan: 0 }, { id: 'comida', name: 'Comida', plan: 0 }, { id: 'passeios', name: 'Passeios', plan: 0 }]
export const OTHER_COST = 'outros'
const COST_WORDS: [string, RegExp][] = [
  ['hospedagem', /\b(hotel|pousada|hostel|airbnb|diaria|hospedagem|chale)\b/],
  ['transporte', /\b(uber|taxi|gasolina|combustivel|passagem|onibus|pedagio|estacionamento|voo|aluguel de carro|metro|balsa|99)\b/],
  ['comida', /\b(almoco|jantar|cafe|lanche|restaurante|mercado|padaria|sorvete|sorveteria|bar|agua|pizza|comida|feira|acai)\b/],
  ['passeios', /\b(ingresso|passeio|museu|trilha|entrada|parque|show|cinema|guia|barco)\b/],
]
/** Em que parte da viagem este gasto entra, pelo que ela escreveu. */
export function guessTripCat(text: string, costs: TripCost[]): string {
  const f = fold(text)
  const named = costs.find((c) => f.includes(fold(c.name)))
  if (named) return named.id
  const id = COST_WORDS.find(([, re]) => re.test(f))?.[0]
  return id && costs.some((c) => c.id === id) ? id : OTHER_COST
}
/** A viagem que está acontecendo naquele dia (três dias antes e depois ainda contam: passagem, estacionamento, última conta). */
export function tripOn(trips: Trip[], day: string): Trip | null {
  const near = alive(trips).filter((t) => t.startsOn && day >= addDaysISO(t.startsOn, -3) && day <= addDaysISO(t.endsOn ?? t.startsOn, 3))
  const inside = near.find((t) => day >= t.startsOn! && day <= (t.endsOn ?? t.startsOn!))
  return inside ?? near[0] ?? null
}
export const expensesOfTrip = (list: FinExpense[], tripId: string) => alive(list).filter((e) => e.tripId === tripId).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
export interface CostLine extends TripCost { spent: number }
export function tripCosts(trip: Pick<Trip, 'id' | 'costs'>, expenses: FinExpense[]): { lines: CostLine[]; spent: number; plan: number } {
  const mine = expensesOfTrip(expenses, trip.id)
  const cents = (n: number) => Math.round(n * 100)
  const by = new Map<string, number>()
  const known = new Set(trip.costs.map((c) => c.id))
  for (const e of mine) {
    const k = e.tripCat && known.has(e.tripCat) ? e.tripCat : OTHER_COST
    by.set(k, (by.get(k) ?? 0) + cents(e.amount))
  }
  const lines: CostLine[] = trip.costs.map((c) => ({ ...c, spent: (by.get(c.id) ?? 0) / 100 }))
  if (!known.has(OTHER_COST) && by.has(OTHER_COST)) lines.push({ id: OTHER_COST, name: 'Outros', plan: 0, spent: by.get(OTHER_COST)! / 100 })
  return { lines, spent: [...by.values()].reduce((a, n) => a + n, 0) / 100, plan: trip.costs.reduce((a, c) => a + cents(c.plan), 0) / 100 }
}
/** As próximas primeiro, depois as sem data e, por fim, as que já foram (da mais nova para a mais antiga). */
export function sortTrips(trips: Trip[], today: string): Trip[] {
  const rank = (t: Trip) => (!t.startsOn ? 1 : (t.endsOn ?? t.startsOn) >= today ? 0 : 2)
  return alive(trips).sort((a, b) => rank(a) - rank(b) || (rank(a) === 2 ? (b.startsOn ?? '').localeCompare(a.startsOn ?? '') : (a.startsOn ?? '').localeCompare(b.startsOn ?? '')) || a.position - b.position)
}
export function tripWhen(t: Pick<Trip, 'startsOn' | 'endsOn'>, today: string): { dates: string; state: string } {
  if (!t.startsOn) return { dates: 'sem data ainda', state: 'ideia' }
  const end = t.endsOn ?? t.startsOn
  const dates = end === t.startsOn ? dateShort(t.startsOn, today) : `${dateShort(t.startsOn, today)} a ${dateShort(end, today)}`
  return { dates, state: today < t.startsOn ? faltam(daysTo(today, t.startsOn)) : today <= end ? 'é agora' : 'já foi' }
}
/** Os dias do roteiro: os da viagem (pelas datas) mais os que ela escreveu sem data. */
export function tripDays(t: Trip): Trip['days'] {
  if (!t.startsOn) return t.days
  const end = t.endsOn ?? t.startsOn
  const out: Trip['days'] = []
  for (let d = t.startsOn, i = 0; d <= end && i < 60; d = addDaysISO(d, 1), i++) out.push(t.days.find((x) => x.date === d) ?? { id: `d-${d}`, date: d, title: '', items: [] })
  return [...out, ...t.days.filter((x) => !out.includes(x) && (x.items.length || x.title))]
}
/** O que é da casa e o que é de comida, no mesmo Estoque. */
export const isHouseStock = (i: Pick<FoodItem, 'marketCat'>, houseCats: Set<string>) => !!i.marketCat && houseCats.has(i.marketCat)

/* ---------- Documentos ---------- */
export type DocState = 'vencido' | 'perto' | 'em-dia' | 'sem'
export const docState = (d: Pick<LifeDocument, 'dueOn'>, today: string): DocState => (!d.dueOn ? 'sem' : d.dueOn < today ? 'vencido' : daysTo(today, d.dueOn) <= 60 ? 'perto' : 'em-dia')
export function docGroups(docs: LifeDocument[], today: string): { key: string; label: string; items: LifeDocument[] }[] {
  const by = (s: DocState) => alive(docs).filter((d) => docState(d, today) === s).sort((a, b) => (a.dueOn ?? '').localeCompare(b.dueOn ?? '') || a.name.localeCompare(b.name, 'pt-BR'))
  return [
    { key: 'vencido', label: 'Já venceu', items: by('vencido') },
    { key: 'perto', label: 'Vence em até 60 dias', items: by('perto') },
    { key: 'em-dia', label: 'Em dia', items: by('em-dia') },
    { key: 'sem', label: 'Não vence', items: by('sem') },
  ].filter((g) => g.items.length)
}

/* ---------- o que entra no Calendário ---------- */
export interface CentralDate { id: string; title: string; origin: string; color: string }
/** Aniversários (todo ano), prazos de documentos (no dia e no aviso antes) e os dias de viagem. Só leitura: nada é copiado. */
export function centralDatesOn(iso: string, d: { people?: Person[]; documents?: LifeDocument[]; trips?: Trip[] }): CentralDate[] {
  const y = Number(iso.slice(0, 4))
  return [
    ...alive(d.trips).filter((t) => t.startsOn && iso >= t.startsOn && iso <= (t.endsOn ?? t.startsOn)).map((t) => ({ id: `viagem:${t.id}`, title: t.name, origin: 'Viagem', color: CENTRAL_COLOR.viagens })),
    ...alive(d.people).filter((p) => p.birthday && birthdayIn(p.birthday, y) === iso && p.birthday <= iso).map((p) => {
      const age = p.noYear ? 0 : y - Number(p.birthday!.slice(0, 4))
      return { id: `pessoa:${p.id}`, title: `Aniversário de ${p.name}`, origin: age > 0 ? `Pessoas · faz ${age}` : 'Pessoas', color: CENTRAL_COLOR.pessoas }
    }),
    ...alive(d.documents).flatMap((x) => {
      if (x.dueOn === iso) return [{ id: `documento:${x.id}`, title: `Vence hoje: ${x.name}`, origin: 'Documentos', color: CENTRAL_COLOR.documentos }]
      if (x.dueOn && x.remindDays > 0 && addDaysISO(x.dueOn, -x.remindDays) === iso) return [{ id: `documento:${x.id}`, title: `${x.name} vence em ${x.remindDays} ${x.remindDays === 1 ? 'dia' : 'dias'}`, origin: 'Documentos', color: CENTRAL_COLOR.documentos }]
      return []
    }),
  ]
}
export const CENTRAL_PATH: Record<string, string> = { pessoa: '/palavras/meu-diario/pessoas', viagem: '/explorar/viagens', documento: '/casa/documentos', marco: '/palavras/meu-diario/linha-da-vida' }
export const centralRoute = (ref: string) => {
  const [type, id] = ref.split(':') as [string, string]
  return { to: CENTRAL_PATH[type] ?? '/', search: { id } }
}
