import { toMinutes, type CalendarItem } from './calendar'
import type { DayPeriod } from './entities'

/** Onde a coisa fica no dia: um período ou "Sem horário". */
export type DaySlot = DayPeriod | 'sem'
export const DAY_SLOTS: DaySlot[] = ['manha', 'tarde', 'noite', 'sem']
export const DAY_SLOT_LABELS: Record<DaySlot, string> = { manha: 'Manhã', tarde: 'Tarde', noite: 'Noite', sem: 'Sem horário' }

/**
 * Escolhas feitas arrastando, para coisas sem horário. Chave = `key` do item ("r:id", "t:id").
 * `items`: o período (as que não são da Casa). `after`: o lugar entre as coisas com horário
 * ("07:30|2" = logo depois das 07:30; "12:00|0" = no começo da tarde, antes das com horário).
 */
export interface DayPeriodPrefs extends Record<string, unknown> {
  items: Record<string, DayPeriod>
  after?: Record<string, string>
}
export const DAY_PERIODS_FALLBACK: DayPeriodPrefs = { items: {} }

export interface DayGroup {
  slot: DaySlot
  label: string
  items: CalendarItem[]
}

/** Onde começa cada período (para pôr uma coisa sem horário antes das com horário). */
const SLOT_START: Record<DaySlot, string> = { manha: '00:00', tarde: '12:00', noite: '18:00', sem: '00:00' }

/** Dá para segurar e arrastar: sem horário e com ordem própria (rotina e pendência). */
export const canMoveInDay = (i: Pick<CalendarItem, 'start' | 'kind'>) => !i.start && (i.kind === 'routine' || i.kind === 'task')

const slotOfTime = (t: string): DayPeriod => {
  const m = toMinutes(t)
  return m < 12 * 60 ? 'manha' : m < 18 * 60 ? 'tarde' : 'noite'
}

export function slotOf(i: CalendarItem, chosen: Record<string, DayPeriod> = {}): DaySlot {
  if (!i.start) return chosen[i.key] ?? i.period ?? 'sem'
  return slotOfTime(i.start)
}

type Placeable = { key: string; start?: string | null; position?: number | null }

/** Chave de ordem: com horário, pela hora; sem horário, pelo lugar escolhido entre elas (ou no fim). */
export const placeKey = (i: Placeable, after: Record<string, string> = {}) => (i.start ? `${i.start}|1` : (after[i.key] ?? '99|2'))

/** Põe na ordem do dia: as com horário pelo relógio e as sem horário onde ela arrastou (empate: a ordem do ⋮⋮). */
export function sortPlaced<T extends Placeable>(items: T[], after: Record<string, string> = {}): T[] {
  return items
    .map((i, n) => ({ i, n, k: placeKey(i, after) }))
    .sort((a, b) => a.k.localeCompare(b.k) || (a.i.start ? 0 : (a.i.position ?? 0) - (b.i.position ?? 0)) || a.n - b.n)
    .map((x) => x.i)
}

/**
 * Soltar `item` no lugar `index` de `rest` (a lista mostrada, sem ele). Devolve o lugar entre as com horário
 * (`anchor`; null = no fim, depois de todas as com horário) e as novas posições das que ficam juntas ali.
 */
export function placeAt<T extends Placeable>(rest: T[], item: T, index: number, after: Record<string, string> = {}, slotStart = '00:00') {
  const at = Math.max(0, Math.min(rest.length, index))
  const above = rest.slice(0, at).filter((i) => i.start)
  const belowTimed = rest.slice(at).some((i) => i.start)
  const anchor = !belowTimed ? null : above.length ? `${above[above.length - 1]!.start}|2` : `${slotStart}|0`
  const key = anchor ?? '99|2'
  const next = [...rest.slice(0, at), item, ...rest.slice(at)]
  const keyOf = (i: T) => (i === item ? key : placeKey(i, after))
  const cluster = next.filter((i) => !i.start && keyOf(i) === key)
  const list = cluster.map((i) => ({ id: i.key, position: i === item ? Number.NaN : (i.position ?? 0) }))
  const ix = cluster.indexOf(item)
  // posição entre os vizinhos do grupo; se não couber, renumera o grupo
  const before = list[ix - 1]?.position
  const afterP = list[ix + 1]?.position
  const mid = before == null ? (afterP ?? 0) - 1 : afterP == null ? before + 1 : (before + afterP) / 2
  const fits = (before == null || mid > before) && (afterP == null || mid < afterP) && Number.isFinite(mid)
  const positions = fits
    ? item.position === mid
      ? []
      : [{ item, position: mid }]
    : cluster.map((i, n) => ({ item: i, position: n })).filter((p) => p.item.position !== p.position || p.item === item)
  return { anchor, positions }
}

/**
 * Separa os itens do dia em Manhã (até 12h), Tarde (12h–18h), Noite (18h em diante) e Sem horário. Hábitos ficam de fora (vão como pílulas).
 * Dentro do período: o que tem hora vai pela hora; o que não tem fica onde ela arrastou (no fim, se nunca arrastou).
 * `all` devolve também os períodos vazios (para soltar ali enquanto arrasta).
 */
export function groupDay(items: CalendarItem[], chosen: Record<string, DayPeriod> = {}, all = false, after: Record<string, string> = {}): DayGroup[] {
  // as tarefas calculadas (planejamento e favoritos) não têm lugar próprio: ficam no fim e não travam o ⋮⋮ das outras
  const last = (i: CalendarItem) => !i.start && (i.kind === 'plan' || i.kind === 'fav')
  const list = items.filter((i) => i.kind !== 'habit')
  const sorted = [...sortPlaced(list.filter((i) => !last(i)), after), ...list.filter(last)]
  return DAY_SLOTS.map((slot) => ({ slot, label: DAY_SLOT_LABELS[slot], items: sorted.filter((i) => slotOf(i, chosen) === slot) })).filter((g) => all || g.items.length > 0)
}

export interface DayMove {
  item: CalendarItem
  /** novo período, quando mudou */
  slot: DaySlot | null
  /** lugar entre as coisas com horário (null = depois de todas) */
  anchor: string | null
  /** novas posições (podem ser de rotinas e pendências misturadas) */
  positions: { item: CalendarItem; position: number }[]
}

/** Leva `key` para o período `slot`, no lugar `index` entre as coisas daquele período (sem contar ela). */
export function moveInDay(groups: DayGroup[], key: string, slot: DaySlot, index: number, after: Record<string, string> = {}): DayMove | null {
  const from = groups.find((g) => g.items.some((i) => i.key === key))
  const item = from?.items.find((i) => i.key === key)
  if (!from || !item || !canMoveInDay(item)) return null
  const rest = (groups.find((g) => g.slot === slot)?.items ?? []).filter((i) => i.key !== key)
  const { anchor, positions } = placeAt(rest, item, index, after, SLOT_START[slot])
  const changed = from.slot !== slot
  const old = after[key] ?? null
  if (!changed && !positions.length && anchor === old) return null
  return { item, slot: changed ? slot : null, anchor, positions }
}

/** Setas ↑ ↓ no ⋮⋮: um lugar para cima ou para baixo; no começo ou no fim do período, passa para o período vizinho. */
export function stepInDay(groups: DayGroup[], key: string, dir: -1 | 1): { slot: DaySlot; index: number } | null {
  const from = groups.find((g) => g.items.some((i) => i.key === key))
  if (!from) return null
  const at = from.items.findIndex((i) => i.key === key)
  const next = at + dir
  if (next >= 0 && next < from.items.length) return { slot: from.slot, index: next }
  const s = DAY_SLOTS.indexOf(from.slot) + dir
  if (s < 0 || s >= DAY_SLOTS.length) return null
  const slot = DAY_SLOTS[s]!
  const there = groups.find((g) => g.slot === slot)?.items ?? []
  return { slot, index: dir === 1 ? 0 : there.length }
}

/** O período de um lugar escolhido entre as coisas com horário ("07:30|2" → manhã). */
export const slotOfAnchor = (anchor: string | null): DayPeriod | null => (anchor ? slotOfTime(anchor.slice(0, 5)) : null)

/** Hoje: o que já passou, o que está acontecendo agora e onde entra a linha do "agora" (antes de qual item com hora). */
export function nowMarks(items: CalendarItem[], now: number) {
  const timed = items.filter((i) => i.start && i.kind !== 'habit').sort((a, b) => a.start!.localeCompare(b.start!))
  const past = new Set<string>()
  const current = new Set<string>()
  for (const i of timed) {
    const s = toMinutes(i.start!)
    const e = i.end ? toMinutes(i.end) : s + 30
    if (e <= now) past.add(i.key)
    else if (s <= now) current.add(i.key)
  }
  const next = timed.find((i) => toMinutes(i.start!) > now)
  // a linha fica antes do próximo; se tudo já começou, depois do último
  return { past, current, before: next?.key ?? null, after: next ? null : (timed[timed.length - 1]?.key ?? null) }
}
