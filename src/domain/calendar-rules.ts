import { parseRule } from '@/lib/recurrence'
import { CALENDAR_VIEWS, type CalendarView, type RoutineBlock } from './entities'

/**
 * Em quais visões do Calendário cada coisa aparece (regra automática, aprovada em 03/12/2026):
 *  • Mensal: o que tem data marcada (uma vez, todo mês, todo ano).
 *  • Semanal: o da Mensal + o que é de um dia da semana (toda segunda; seg, qua, sex…).
 *  • Diária: tudo, inclusive o que é de todo dia (rotina diária, hábitos de todo dia).
 * Tarefas e compromissos podem trocar o automático por uma escolha manual (1 ou 2 visões);
 * as 3 marcadas (ou nenhuma) = automático, que é como os itens antigos foram guardados.
 */
const ALL: CalendarView[] = [...CALENDAR_VIEWS]
const WEEK: CalendarView[] = ['semana', 'dia']
const DAY: CalendarView[] = ['dia']

export function autoViews(recurrence: string | null | undefined): CalendarView[] {
  const rule = parseRule(recurrence)
  if (!rule) return ALL
  if (rule.freq === 'DAILY') return rule.interval > 1 ? WEEK : DAY
  if (rule.freq === 'WEEKLY') return WEEK
  return ALL
}

/** Escolha manual? (1 ou 2 visões; as 3 ou nenhuma = automático) */
export const isManualViews = (views: readonly CalendarView[] | null | undefined) => !!views?.length && views.length < CALENDAR_VIEWS.length

export function viewsOf(item: { views?: CalendarView[] | null; recurrence?: string | null }): CalendarView[] {
  return isManualViews(item.views) ? item.views! : autoViews(item.recurrence)
}

export const showsIn = (item: { views?: CalendarView[] | null; recurrence?: string | null }, view: CalendarView) => viewsOf(item).includes(view)

/** Rotina: mensal e "só neste dia" em todas; dias da semana escolhidos na semanal e na diária; todo dia só na diária. */
export function routineViews(b: Pick<RoutineBlock, 'frequency' | 'weekdays' | 'onlyDate'>): CalendarView[] {
  if (b.onlyDate || b.frequency === 'mensal') return ALL
  if (b.frequency === 'semanal' || b.weekdays.length) return WEEK
  return DAY
}
