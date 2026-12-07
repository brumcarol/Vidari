import { addDaysISO, weekdayOfISO } from '@/lib/format'
import { occursOn } from '@/lib/recurrence'
import type { CalendarData } from './calendar'
import type { CalendarEvent, Habit, HabitLog, RoutineBlock, RoutineLog, Task, TaskLog } from './entities'
import { PILLAR_KEYS, type PillarKey } from './pillars'
import { frequencyOf, habitDueOn, isFlexible, targetOf } from './habits'
import { isLate } from './tasks'

/**
 * Regras das visualizações do catálogo (Parte 5), sem tela:
 * dados só de uma página, ano inteiro, corrente, matriz, contagem regressiva e equilíbrio dos pilares.
 */

const NONE: never[] = []

/** Só as tarefas (Pendências): todas aparecem em todas as visões, sem a escolha feita no Calendário. */
export function onlyTasks(tasks: Task[], taskLogs: TaskLog[]): CalendarData {
  return { events: NONE, eventLogs: NONE, tasks: tasks.map((t) => (t.views?.length ? { ...t, views: [] } : t)), taskLogs, routine: NONE, routineLogs: NONE, habits: NONE, habitLogs: NONE }
}

/** Só a rotina. */
export function onlyRoutine(routine: RoutineBlock[], routineLogs: RoutineLog[]): CalendarData {
  return { events: NONE, eventLogs: NONE, tasks: NONE, taskLogs: NONE, routine, routineLogs, habits: NONE, habitLogs: NONE }
}

/**
 * Só os hábitos (para as visualizações de outras páginas na página Hábitos).
 * No calendário só aparecem hábitos com dias fixos; aqui os de todo dia também entram.
 */
export function onlyHabits(habits: Habit[], habitLogs: HabitLog[]): CalendarData {
  const all = habits.map((h) => (h.weekdays.length === 0 && !isFlexible(h) ? { ...h, weekdays: [0, 1, 2, 3, 4, 5, 6] } : h))
  return { events: NONE, eventLogs: NONE, tasks: NONE, taskLogs: NONE, routine: NONE, routineLogs: NONE, habits: all, habitLogs }
}

/* ---------- Ano inteiro e mapa de calor ---------- */

/** Os 12 meses de um ano, cada um com seus dias (AAAA-MM-DD). */
export function yearMonths(year: number): { month: string; days: string[] }[] {
  return Array.from({ length: 12 }, (_, m) => {
    const first = `${year}-${String(m + 1).padStart(2, '0')}-01`
    const count = new Date(Date.UTC(year, m + 1, 0)).getUTCDate()
    return { month: first, days: Array.from({ length: count }, (_, i) => addDaysISO(first, i)) }
  })
}

/** Tom de 0 a 4 (0 = vazio), proporcional ao maior valor. */
export function heatLevel(value: number, max: number): 0 | 1 | 2 | 3 | 4 {
  if (value <= 0 || max <= 0) return 0
  return Math.min(4, Math.max(1, Math.ceil((value / max) * 4))) as 1 | 2 | 3 | 4
}

/** Semanas (colunas de domingo a sábado) que cobrem o ano; dias fora do ano ficam null. */
export function yearWeeks(year: number): (string | null)[][] {
  const first = `${year}-01-01`
  const last = `${year}-12-31`
  const weeks: (string | null)[][] = []
  let iso = addDaysISO(first, -weekdayOfISO(first))
  while (iso <= last) {
    const week: (string | null)[] = []
    for (let i = 0; i < 7; i++) {
      week.push(iso >= first && iso <= last ? iso : null)
      iso = addDaysISO(iso, 1)
    }
    weeks.push(week)
  }
  return weeks
}

/* ---------- Corrente ("não quebre a corrente") ---------- */

export type ChainState = 'done' | 'missed' | 'off' | 'future'
export interface ChainCell {
  iso: string
  state: ChainState
  /** elo ligando este dia ao próximo dia que conta */
  link: boolean
}

/**
 * Dias seguidos feitos viram elos ligados. Dias que não são do item (ex.: hábito de seg/qua/sex)
 * não quebram a corrente: o elo passa por eles.
 */
export function chainCells(days: string[], today: string, isDone: (iso: string) => boolean, isDue: (iso: string) => boolean): ChainCell[] {
  const cells: ChainCell[] = days.map((iso) => {
    const done = isDone(iso)
    const state: ChainState = done ? 'done' : iso > today ? 'future' : isDue(iso) ? (iso === today ? 'future' : 'missed') : 'off'
    return { iso, state, link: false }
  })
  for (let i = 0; i < cells.length; i++) {
    if (cells[i]!.state !== 'done') continue
    let j = i + 1
    while (j < cells.length && cells[j]!.state === 'off') j++
    if (j < cells.length && cells[j]!.state === 'done') for (let k = i; k < j; k++) cells[k]!.link = true
  }
  return cells
}

/** Maior sequência de dias feitos (pulando os que não são do item). */
export function longestChain(cells: ChainCell[]): number {
  let best = 0
  let run = 0
  for (const c of cells) {
    if (c.state === 'done') best = Math.max(best, ++run)
    else if (c.state === 'missed') run = 0
  }
  return best
}

/** Sequência atual: conta para trás a partir de hoje (hoje ainda não feito não quebra). */
export function currentChain(cells: ChainCell[], today: string): number {
  let run = 0
  for (let i = cells.length - 1; i >= 0; i--) {
    const c = cells[i]!
    if (c.iso > today) continue
    if (c.state === 'done') run++
    else if (c.state === 'missed') break
  }
  return run
}

/* ---------- Matriz importante × urgente ---------- */

export const QUADRANTS = [
  { key: 'q1', label: 'Fazer já', hint: 'urgente e importante' },
  { key: 'q2', label: 'Agendar', hint: 'importante, sem pressa' },
  { key: 'q3', label: 'Delegar / rápido', hint: 'urgente, menos importante' },
  { key: 'q4', label: 'Depois', hint: 'nem urgente nem importante' },
] as const
export type Quadrant = (typeof QUADRANTS)[number]['key']

/** Urgente: atrasada ou com prazo até amanhã. */
export const isUrgent = (t: Task, today: string) => isLate(t, today) || (!!t.dueDate && t.dueDate <= addDaysISO(today, 1))
/** Importante: prioridade alta. */
export const isImportant = (t: Task) => t.priority === 'alta'

/** Quadro automático (pela prioridade e pelo prazo), ou o que ela escolheu arrastando. */
export function quadrantOf(t: Task, today: string, chosen?: Record<string, string>): Quadrant {
  const c = chosen?.[t.id]
  if (c === 'q1' || c === 'q2' || c === 'q3' || c === 'q4') return c
  const u = isUrgent(t, today)
  const i = isImportant(t)
  return i ? (u ? 'q1' : 'q2') : u ? 'q3' : 'q4'
}

/* ---------- Contagem regressiva ---------- */

/** Próxima data (a partir de `from`) de um compromisso, procurando até um ano à frente. */
export function nextEventDate(e: Pick<CalendarEvent, 'date' | 'recurrence' | 'exdates'>, from: string): string | null {
  if (!e.recurrence) return e.date >= from && !e.exdates?.includes(e.date) ? e.date : null
  const start = e.date > from ? e.date : from
  for (let i = 0; i <= 366; i++) {
    const iso = addDaysISO(start, i)
    if (occursOn(e, iso)) return iso
  }
  return null
}

/** Dias entre duas datas ISO. */
export function daysUntil(from: string, to: string) {
  const [a, b] = [from, to].map((iso) => {
    const [y, m, d] = iso.split('-').map(Number) as [number, number, number]
    return Date.UTC(y, m - 1, d)
  }) as [number, number]
  return Math.round((b - a) / 86_400_000)
}

export function countdownLabel(days: number) {
  if (days <= 0) return 'é hoje'
  if (days === 1) return 'é amanhã'
  return `faltam ${days} dias`
}

/* ---------- Equilíbrio dos pilares ---------- */

/** Quantas vezes os hábitos de cada pilar foram feitos entre duas datas. */
/** Quantas vezes os hábitos de cada pilar deveriam ser feitos entre duas datas (os soltos contam a meta do período). */
export function pillarPlanned(habits: Habit[], from: string, to: string): Record<PillarKey, number> {
  const out = Object.fromEntries(PILLAR_KEYS.map((k) => [k, 0])) as Record<PillarKey, number>
  let days = 0
  for (let d = from; d <= to; d = addDaysISO(d, 1)) days++
  for (const h of habits) {
    if (!h.pillar) continue
    if (isFlexible(h)) out[h.pillar] += Math.max(1, Math.round((targetOf(h) * days) / (frequencyOf(h) === 'mensal' ? 30 : 7)))
    else for (let d = from; d <= to; d = addDaysISO(d, 1)) if (habitDueOn(h, d)) out[h.pillar]++
  }
  return out
}

export function pillarAttention(habits: Habit[], logs: HabitLog[], from: string, to: string): Record<PillarKey, number> {
  const pillarOf = new Map(habits.map((h) => [h.id, h.pillar ?? null]))
  const out = Object.fromEntries(PILLAR_KEYS.map((k) => [k, 0])) as Record<PillarKey, number>
  for (const l of logs) {
    if (!l.done || l.date < from || l.date > to) continue
    const p = pillarOf.get(l.habitId)
    if (p) out[p]++
  }
  return out
}
