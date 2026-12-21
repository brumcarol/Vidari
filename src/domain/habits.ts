import { addDaysISO, localDayOf, startOfWeekISO, weekdayOfISO } from '@/lib/format'
import type { Habit, HabitFrequency, HabitLog } from './entities'
import { WEEKDAY_SHORT } from './tasks'

/**
 * Regras dos hábitos:
 *  • Diário: todo dia, ou só nos dias da semana escolhidos.
 *  • Semanal: em dias fixos (ex.: seg, qua, sex) OU "X vezes por semana" em qualquer dia.
 *  • Mensal: "X vezes no mês", em qualquer dia.
 * A semana vai de domingo a sábado.
 */

export const frequencyOf = (h: Pick<Habit, 'frequency'>): HabitFrequency => h.frequency ?? 'diario'

/** Hábito "solto": vale uma meta no período, não um dia certo. */
export const isFlexible = (h: Pick<Habit, 'frequency' | 'weekdays'>) => {
  const f = frequencyOf(h)
  return f === 'mensal' || (f === 'semanal' && h.weekdays.length === 0)
}

/** O hábito tem dia marcado nesta data? (os soltos não têm) */
export function habitDueOn(h: Pick<Habit, 'frequency' | 'weekdays'>, iso: string) {
  if (isFlexible(h)) return false
  return h.weekdays.length === 0 || h.weekdays.includes(weekdayOfISO(iso))
}

/** O começo da semana (domingo ou segunda, como escolhido em Configurações). */
export const weekStartOf = (iso: string) => startOfWeekISO(iso)
export const monthStartOf = (iso: string) => `${iso.slice(0, 7)}-01`
export function monthEndOf(iso: string) {
  const [y, m] = iso.split('-').map(Number) as [number, number]
  return `${iso.slice(0, 7)}-${String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, '0')}`
}
export function daysBetween(from: string, to: string): string[] {
  const out: string[] = []
  for (let d = from; d <= to; d = addDaysISO(d, 1)) out.push(d)
  return out
}

/** Período em que a meta do hábito é contada, que contém a data. */
export function periodOf(h: Pick<Habit, 'frequency'>, iso: string): { from: string; to: string } {
  const f = frequencyOf(h)
  if (f === 'mensal') return { from: monthStartOf(iso), to: monthEndOf(iso) }
  if (f === 'semanal') return { from: weekStartOf(iso), to: addDaysISO(weekStartOf(iso), 6) }
  return { from: iso, to: iso }
}

/** Datas feitas de um hábito (um conjunto, para consultas rápidas). */
export function doneDates(logs: HabitLog[], habitId: string): Set<string> {
  const s = new Set<string>()
  for (const l of logs) if (l.habitId === habitId && l.done) s.add(l.date)
  return s
}

export function countDone(done: Set<string>, from: string, to: string) {
  let n = 0
  for (const d of done) if (d >= from && d <= to) n++
  return n
}

/** Meta do período (semana para semanais, mês para mensais). */
export function targetOf(h: Pick<Habit, 'frequency' | 'weekdays' | 'target'>): number {
  const f = frequencyOf(h)
  if (f === 'semanal') return h.weekdays.length || h.target || 1
  if (f === 'mensal') return h.target || 1
  return 1
}

/** Descrição da frequência: "todo dia", "seg, qua, sex", "3 vezes por semana", "2 vezes no mês". */
export function describeHabit(h: Pick<Habit, 'frequency' | 'weekdays' | 'target'>): string {
  const f = frequencyOf(h)
  const days = [...h.weekdays].sort().map((d) => WEEKDAY_SHORT[d]).join(', ')
  const times = (n: number) => (n === 1 ? '1 vez' : `${n} vezes`)
  if (f === 'diario') return h.weekdays.length === 0 || h.weekdays.length === 7 ? 'todo dia' : days
  if (f === 'semanal') return h.weekdays.length ? days : `${times(h.target || 1)} por semana`
  return `${times(h.target || 1)} no mês`
}

/** Sequência atual: dias seguidos (diários e dias fixos) ou semanas/meses seguidos cumprindo a meta (soltos). */
export function streakOf(h: Habit, done: Set<string>, today: string): { value: number; unit: 'dia' | 'semana' | 'mês' } {
  if (!isFlexible(h)) {
    let n = 0
    let d = today
    // hoje ainda não feito não quebra a sequência
    if (!done.has(today)) d = addDaysISO(today, -1)
    for (let i = 0; i < 400; i++, d = addDaysISO(d, -1)) {
      if (!habitDueOn(h, d)) continue
      if (!done.has(d)) break
      n++
    }
    return { value: n, unit: 'dia' }
  }
  const target = targetOf(h)
  const monthly = frequencyOf(h) === 'mensal'
  let n = 0
  let ref = today
  const prev = (iso: string) => (monthly ? addDaysISO(monthStartOf(iso), -1) : addDaysISO(weekStartOf(iso), -1))
  // o período atual só conta se a meta já foi cumprida
  const cur = periodOf(h, ref)
  if (countDone(done, cur.from, cur.to) >= target) n++
  ref = prev(ref)
  for (let i = 0; i < 120; i++, ref = prev(ref)) {
    const p = periodOf(h, ref)
    if (h.createdAt && p.to < localDayOf(h.createdAt)) break
    if (countDone(done, p.from, p.to) < target) break
    n++
  }
  return { value: n, unit: monthly ? 'mês' : 'semana' }
}

export function streakLabel(s: { value: number; unit: 'dia' | 'semana' | 'mês' }) {
  const plural = { dia: 'dias', semana: 'semanas', mês: 'meses' }[s.unit]
  return `sequência de ${s.value} ${s.value === 1 ? s.unit : plural}`
}

/**
 * Taxa de cumprimento num intervalo: marcações feitas ÷ marcações esperadas.
 * Diários/dias fixos: cada dia marcado conta. Soltos: a meta de cada período tocado.
 */
export function completion(h: Habit, done: Set<string>, from: string, to: string, today: string): { done: number; expected: number } {
  const end = to < today ? to : today
  if (end < from) return { done: 0, expected: 0 }
  if (!isFlexible(h)) {
    let expected = 0
    let n = 0
    for (const d of daysBetween(from, end)) {
      if (!habitDueOn(h, d)) continue
      expected++
      if (done.has(d)) n++
    }
    return { done: n, expected }
  }
  const target = targetOf(h)
  let expected = 0
  let n = 0
  let d = from
  while (d <= end) {
    const p = periodOf(h, d)
    expected += target
    n += Math.min(target, countDone(done, p.from > from ? p.from : from, p.to < end ? p.to : end))
    d = addDaysISO(p.to, 1)
  }
  return { done: n, expected }
}
