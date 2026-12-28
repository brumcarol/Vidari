import type { PlanCycle } from './entities'
import { cap, monthLong, monthName, shiftMonth } from './favorites'
import { monthEndOf } from './habits'
import { stableId } from './studies'
import { addDaysISO, dayMonth, startOfWeekISO, weekdayOfISO } from '@/lib/format'

/** Planejamento (28/12): as datas do mês e da semana de destino, e as duas tarefas do Calendário. */
export type PlanKind = 'mes' | 'semana'
export type PlanPeriod = { kind: PlanKind; key: string; from: string; to: string }
export type PlanWhen = 'ambos' | 'mes' | 'semana'
export type OwnStep = { id: string; name: string; group: string; help?: string }
export type PlanPrefs = {
  /** quantos dias antes do último dia do mês a tarefa começa a aparecer */
  before: number
  month: boolean
  week: boolean
  /** 0 = domingo … 6 = sábado */
  weekday: number
  time: string
  /** o primeiro dia em que as tarefas existem (antes dele nada aparece como atrasado) */
  since: string
  order: string[]
  off: string[]
  when: Record<string, PlanWhen>
  own: OwnStep[]
}
export const PLAN_PREFS: PlanPrefs = { before: 3, month: true, week: true, weekday: 6, time: '18:00', since: '2026-12-28', order: [], off: [], when: {}, own: [] }
export const PLAN_COLOR = '#5b4590'

export const monthPeriod = (key: string): PlanPeriod => ({ kind: 'mes', key, from: `${key}-01`, to: monthEndOf(`${key}-01`) })
export const weekPeriod = (from: string): PlanPeriod => ({ kind: 'semana', key: from, from, to: addDaysISO(from, 6) })
export const periodOfKey = (kind: PlanKind, key: string) => (kind === 'mes' ? monthPeriod(key) : weekPeriod(key))
export const cycleId = (owner: string, kind: PlanKind, key: string) => stableId(`planejamento|${owner}|${kind}|${key}`)

/** As semanas que tocam o mês, pelo início da semana dela (a primeira e a última podem trazer dias de outro mês). */
export function weeksOf(month: string): PlanPeriod[] {
  const { from, to } = monthPeriod(month)
  const out: PlanPeriod[] = []
  for (let d = startOfWeekISO(from); d <= to; d = addDaysISO(d, 7)) out.push(weekPeriod(d))
  return out
}
/** Os dias em que dá para planejar `month`: do fim do mês anterior, `before` dias antes, até o último dia. */
export function monthWindow(month: string, before: number) {
  const to = monthEndOf(`${shiftMonth(month, -1)}-01`)
  return { from: addDaysISO(to, -Math.max(0, Math.min(27, before))), to }
}
/** A semana que a revisão deste dia prepara: a próxima que começa (ou a que começa no próprio dia). */
export function weekAfter(iso: string) {
  const s = startOfWeekISO(iso)
  return s === iso ? iso : addDaysISO(s, 7)
}
/** O dia da revisão de uma semana: o último dia escolhido antes de ela começar. */
export const reviewDayOf = (weekFrom: string, weekday: number) => addDaysISO(weekFrom, -((weekdayOfISO(weekFrom) - weekday + 7) % 7))

export type PlanDue = { kind: PlanKind; key: string; cycle?: PlanCycle }
/** As tarefas de planejamento de um dia. É sempre o próprio planejamento: a do mês aparece nos dias da janela, sem virar várias. */
export function planDueOn(iso: string, cycles: PlanCycle[], prefs: PlanPrefs): PlanDue[] {
  const live = cycles.filter((c) => !c.deletedAt)
  const find = (kind: PlanKind, key: string) => live.find((c) => c.kind === kind && c.key === key)
  const out: PlanDue[] = live.filter((c) => c.taskDate === iso && (c.kind === 'mes' ? prefs.month : prefs.week)).map((cycle) => ({ kind: cycle.kind, key: cycle.key, cycle }))
  if (iso < prefs.since) return out
  const month = shiftMonth(iso.slice(0, 7), 1)
  if (prefs.month && iso >= monthWindow(month, prefs.before).from) {
    const cycle = find('mes', month)
    if (!cycle?.taskDate) out.push({ kind: 'mes', key: month, cycle })
  }
  if (prefs.week && weekdayOfISO(iso) === prefs.weekday) {
    const key = weekAfter(iso)
    const cycle = find('semana', key)
    if (!cycle?.taskDate) out.push({ kind: 'semana', key, cycle })
  }
  return out
}
/** O mês que a página abre: o que ela já começou, senão o próximo (o atual, se ainda está pela metade). */
export function monthToPlan(today: string, cycles: PlanCycle[]): string {
  const now = today.slice(0, 7)
  const next = shiftMonth(now, 1)
  const of = (m: string) => cycles.find((c) => c.kind === 'mes' && c.key === m && !c.deletedAt)
  const cur = of(now)
  return !of(next) && cur && !cur.done && Object.keys(cur.steps).length ? now : next
}
/** A semana a revisar: a que já começou, se a revisão dela ficou para trás; senão a próxima. */
export function weekToReview(today: string, cycles: PlanCycle[], prefs: PlanPrefs): string {
  const cur = startOfWeekISO(today)
  const done = cycles.some((c) => c.kind === 'semana' && c.key === cur && c.done && !c.deletedAt)
  const early = weekdayOfISO(today) !== prefs.weekday && today <= addDaysISO(cur, 2)
  return !done && early && reviewDayOf(cur, prefs.weekday) >= prefs.since ? cur : addDaysISO(cur, 7)
}
export const rangeLabel = (p: Pick<PlanPeriod, 'from' | 'to'>) => (p.from.slice(0, 7) === p.to.slice(0, 7) ? `${Number(p.from.slice(8))} a ${Number(p.to.slice(8))} de ${monthName(p.from.slice(0, 7))}` : `${dayMonth(p.from)} a ${dayMonth(p.to)}`)
export const planTitle = (d: Pick<PlanDue, 'kind' | 'key'>) => (d.kind === 'mes' ? `Planejar ${monthName(d.key)}` : 'Revisar a próxima semana')
export const periodName = (p: PlanPeriod) => (p.kind === 'mes' ? cap(monthLong(p.key)) : `Semana de ${rangeLabel(p)}`)

/* ---------- O que mudou ---------- */
export type SnapItem = { k: string; t: string; d: string; s: string }
export type PlanChange = { key: string; title: string; what: string; day: string | null }
/** Compara a semana guardada com a de agora: o que entrou, saiu, mudou de dia ou de horário. */
export function changesOf(before: SnapItem[], now: SnapItem[], say: (iso: string) => string): PlanChange[] {
  const by = (xs: SnapItem[]) => xs.reduce((m, x) => m.set(x.k, [...(m.get(x.k) ?? []), x]), new Map<string, SnapItem[]>())
  const [a, b] = [by(before), by(now)]
  const at = (x: SnapItem) => say(x.d) + (x.s ? ` às ${x.s}` : '')
  const out: PlanChange[] = []
  for (const k of new Set([...a.keys(), ...b.keys()])) {
    const [x, y] = [a.get(k) ?? [], b.get(k) ?? []]
    if (x.length === 1 && y.length === 1) {
      if (x[0]!.d !== y[0]!.d || x[0]!.s !== y[0]!.s) out.push({ key: k, title: y[0]!.t, what: `era ${at(x[0]!)}, agora é ${at(y[0]!)}`, day: y[0]!.d })
      continue
    }
    for (const n of y) if (!x.some((o) => o.d === n.d)) out.push({ key: `${k}+${n.d}`, title: n.t, what: `novo, ${at(n)}`, day: n.d })
    for (const o of x) if (!y.some((n) => n.d === o.d)) out.push({ key: `${k}-${o.d}`, title: o.t, what: `saiu, estava em ${at(o)}`, day: null })
  }
  return out
}

/* ---------- Conflitos ---------- */
export type Timed = { key: string; title: string; start: string | null; end: string | null; done?: boolean }
/** Duas coisas com horário que se encostam no mesmo dia. Sem hora de fim, só conta o mesmo começo (ou dentro da outra). */
export function clashes<T extends Timed>(items: T[]): [T, T][] {
  const xs = items.filter((i) => i.start && !i.done).sort((a, b) => a.start!.localeCompare(b.start!))
  const out: [T, T][] = []
  xs.forEach((a, i) => xs.slice(i + 1).forEach((b) => (b.start === a.start || (a.end && b.start! < a.end)) && out.push([a, b])))
  return out
}
/** A partir de quantas coisas marcadas (fora as de todo dia) um dia conta como cheio. */
export const FULL_DAY = 8
