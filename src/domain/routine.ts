import { addDaysISO, dayMonth, weekdayOfISO } from '@/lib/format'
import type { RoutineBlock, RoutineFrequency, RoutineLog } from './entities'
import { monthEndOf, monthStartOf, weekStartOf } from './habits'
import { WEEKDAY_SHORT } from './tasks'
import { phaseNameOn } from '@/lib/moon'

/**
 * Regras da rotina (página Rotina, Calendário e Dashboard):
 *  • Diária: todo dia, ou só nos dias da semana escolhidos.
 *  • Semanal: em dias fixos, OU "X vezes por semana" em qualquer dia.
 *  • Mensal: em dias fixos do mês, OU "X vezes no mês" em qualquer dia.
 * Dias pulados ("excluir só este dia") ficam em `exdates`.
 */

type Rule = Pick<RoutineBlock, 'frequency' | 'weekdays' | 'monthDays' | 'target' | 'exdates' | 'onlyDate' | 'moonPhases'>

export const routineFrequencyOf = (b: Pick<RoutineBlock, 'frequency'>): RoutineFrequency => b.frequency ?? 'diario'

/** Atividade "solta": vale uma meta no período, não um dia certo. */
export function routineIsFlexible(b: Rule) {
  // com fase da Lua, quem marca o dia é a Lua (28/12)
  if (b.onlyDate || b.moonPhases?.length) return false
  const f = routineFrequencyOf(b)
  if (f === 'semanal') return b.weekdays.length === 0
  if (f === 'mensal') return !b.monthDays?.length
  return false
}

/** Dia do mês marcado, ajustando 29–31 para o último dia dos meses mais curtos. */
function monthDayMatches(days: number[], iso: string) {
  const d = Number(iso.slice(8))
  const last = Number(monthEndOf(iso).slice(8))
  return days.some((m) => m === d || (m > last && d === last))
}

/** A atividade tem dia marcado nesta data? (as soltas não têm) */
export function routineDueOn(b: Rule, iso: string) {
  if (b.onlyDate) return iso === b.onlyDate
  if (b.exdates?.includes(iso) || routineIsFlexible(b)) return false
  const f = routineFrequencyOf(b)
  if (f === 'mensal' && !(b.moonPhases?.length && !b.monthDays?.length)) {
    if (!monthDayMatches(b.monthDays ?? [], iso)) return false
  } else if (b.weekdays.length > 0 && !b.weekdays.includes(weekdayOfISO(iso))) return false
  // ritual com condição lunar: só nos dias em que o dia da semana E a fase combinam
  return !b.moonPhases?.length || (b.moonPhases as string[]).includes(phaseNameOn(iso))
}

export function routinePeriodOf(b: Pick<RoutineBlock, 'frequency'>, iso: string) {
  const f = routineFrequencyOf(b)
  if (f === 'mensal') return { from: monthStartOf(iso), to: monthEndOf(iso) }
  if (f === 'semanal') return { from: weekStartOf(iso), to: addDaysISO(weekStartOf(iso), 6) }
  return { from: iso, to: iso }
}

/** Quantas vezes no período (semana ou mês). */
export function routineTargetOf(b: Rule) {
  const f = routineFrequencyOf(b)
  if (f === 'semanal') return b.weekdays.length || b.target || 1
  if (f === 'mensal') return b.monthDays?.length || b.target || 1
  return 1
}

export function routineDoneDates(logs: RoutineLog[], id: string) {
  const s = new Set<string>()
  for (const l of logs) if (l.routineBlockId === id && l.done) s.add(l.date)
  return s
}

const times = (n: number) => (n === 1 ? '1 vez' : `${n} vezes`)

/** "todo dia", "seg, qua", "2 vezes por semana", "dias 6 e 20", "1 vez no mês". */
export function describeRoutine(b: Rule): string {
  if (b.moonPhases?.length && !b.onlyDate) {
    const days = b.weekdays.length && b.weekdays.length < 7 ? [...b.weekdays].sort().map((d) => WEEKDAY_SHORT[d]).join(', ') : ''
    return [days, b.moonPhases.join(', ')].filter(Boolean).join(' · ')
  }
  if (b.onlyDate) return `só em ${dayMonth(b.onlyDate)}`
  const f = routineFrequencyOf(b)
  const days = [...b.weekdays]
    .sort()
    .map((d) => WEEKDAY_SHORT[d])
    .join(', ')
  if (f === 'diario') return b.weekdays.length === 0 || b.weekdays.length === 7 ? 'todo dia' : days
  if (f === 'semanal') return b.weekdays.length ? days : `${times(b.target || 1)} por semana`
  const md = [...(b.monthDays ?? [])].sort((a, c) => a - c)
  if (!md.length) return `${times(b.target || 1)} no mês`
  if (md.length === 1) return `todo dia ${md[0]}`
  return `dias ${md.slice(0, -1).join(', ')} e ${md[md.length - 1]}`
}

export const FREQ_LABELS: Record<RoutineFrequency, string> = { diario: 'diária', semanal: 'semanal', mensal: 'mensal' }

/** Diária, semanal ou mensal (ou "uma vez", se é só de um dia). */
export const freqLabelOf = (b: Pick<Rule, 'frequency' | 'onlyDate'>) => (b.onlyDate ? 'uma vez' : FREQ_LABELS[routineFrequencyOf(b)])

/** Com a frequência na frente: "diária", "diária · seg, qua", "semanal · ter, qui", "mensal · todo dia 10". */
export function describeRoutineFull(b: Rule): string {
  if (b.onlyDate) return describeRoutine(b)
  const when = describeRoutine(b)
  return when === 'todo dia' ? 'diária' : `${freqLabelOf(b)} · ${when}`
}

/** Repete em mais de um dia? (as de um dia só não) */
export const routineRepeats = (b: Pick<RoutineBlock, 'onlyDate'>) => !b.onlyDate
