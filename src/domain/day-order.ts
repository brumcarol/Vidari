import { toMinutes, type CalendarItem } from './calendar'
import type { DayPeriod } from './entities'
import { moveItem } from './reorder'

/** Onde a coisa fica no dia: um período ou "Sem horário". */
export type DaySlot = DayPeriod | 'sem'
export const DAY_SLOTS: DaySlot[] = ['manha', 'tarde', 'noite', 'sem']
export const DAY_SLOT_LABELS: Record<DaySlot, string> = { manha: 'Manhã', tarde: 'Tarde', noite: 'Noite', sem: 'Sem horário' }

/** Período escolhido (arrastando) para coisas sem horário que não são da Casa. Chave = `key` do item ("r:id", "t:id"). */
export interface DayPeriodPrefs extends Record<string, unknown> {
  items: Record<string, DayPeriod>
}
export const DAY_PERIODS_FALLBACK: DayPeriodPrefs = { items: {} }

export interface DayGroup {
  slot: DaySlot
  label: string
  items: CalendarItem[]
}

/** Dá para segurar e arrastar: sem horário e com ordem própria (rotina e pendência). */
export const canMoveInDay = (i: CalendarItem) => !i.start && (i.kind === 'routine' || i.kind === 'task')

export function slotOf(i: CalendarItem, chosen: Record<string, DayPeriod> = {}): DaySlot {
  if (!i.start) return chosen[i.key] ?? i.period ?? 'sem'
  const m = toMinutes(i.start)
  return m < 12 * 60 ? 'manha' : m < 18 * 60 ? 'tarde' : 'noite'
}

/**
 * Separa os itens do dia em Manhã (até 12h), Tarde (12h–18h), Noite (18h em diante) e Sem horário. Hábitos ficam de fora (vão como pílulas).
 * Dentro do período: primeiro o que tem hora (pela hora), depois o que não tem (na ordem escolhida).
 * `all` devolve também os períodos vazios (para soltar ali enquanto arrasta).
 */
export function groupDay(items: CalendarItem[], chosen: Record<string, DayPeriod> = {}, all = false): DayGroup[] {
  const sorted = items
    .filter((i) => i.kind !== 'habit')
    .map((i, n) => ({ i, n }))
    .sort((a, b) => (a.i.start ?? '99').localeCompare(b.i.start ?? '99') || (a.i.start ? 0 : (a.i.position ?? 0) - (b.i.position ?? 0)) || a.n - b.n)
    .map((x) => x.i)
  return DAY_SLOTS.map((slot) => ({ slot, label: DAY_SLOT_LABELS[slot], items: sorted.filter((i) => slotOf(i, chosen) === slot) })).filter((g) => all || g.items.length > 0)
}

export interface DayMove {
  item: CalendarItem
  /** novo período, quando mudou */
  slot: DaySlot | null
  /** novas posições (podem ser de rotinas e pendências misturadas) */
  positions: { item: CalendarItem; position: number }[]
}

/** Leva `key` para o período `slot`, no lugar `index` entre as coisas que dá para arrastar ali. */
export function moveInDay(groups: DayGroup[], key: string, slot: DaySlot, index: number): DayMove | null {
  const from = groups.find((g) => g.items.some((i) => i.key === key))
  const item = from?.items.find((i) => i.key === key)
  if (!from || !item || !canMoveInDay(item)) return null
  const target = (groups.find((g) => g.slot === slot)?.items ?? []).filter(canMoveInDay)
  const list = (from.slot === slot ? target : [...target, item]).map((i) => ({ id: i.key, position: i.position ?? 0 }))
  const changes = moveItem(list, key, index)
  const all = new Map([...target, item].map((i) => [i.key, i]))
  const positions = changes.map((c) => ({ item: all.get(c.id)!, position: c.position }))
  const changed = from.slot !== slot
  if (!changed && !positions.length) return null
  return { item, slot: changed ? slot : null, positions }
}

/** Setas ↑ ↓ no ⋮⋮: um lugar para cima ou para baixo; no começo ou no fim do período, passa para o período vizinho. */
export function stepInDay(groups: DayGroup[], key: string, dir: -1 | 1): { slot: DaySlot; index: number } | null {
  const from = groups.find((g) => g.items.some((i) => i.key === key))
  if (!from) return null
  const movable = from.items.filter(canMoveInDay)
  const at = movable.findIndex((i) => i.key === key)
  const next = at + dir
  if (next >= 0 && next < movable.length) return { slot: from.slot, index: next }
  const s = DAY_SLOTS.indexOf(from.slot) + dir
  if (s < 0 || s >= DAY_SLOTS.length) return null
  const slot = DAY_SLOTS[s]!
  const there = (groups.find((g) => g.slot === slot)?.items ?? []).filter(canMoveInDay)
  return { slot, index: dir === 1 ? 0 : there.length }
}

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
