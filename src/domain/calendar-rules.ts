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

/** Rotina (28/12, pedido dela): tudo o que está na rotina aparece nas três visões, também o de todo dia. */
export function routineViews(_b?: Pick<RoutineBlock, 'frequency' | 'weekdays' | 'onlyDate'>): CalendarView[] {
  return ALL
}

/** De que tamanho é a repetição (28/12): é o que o filtro “O que mostrar” liga e desliga. */
export type CalLevel = 'mensal' | 'semanal' | 'diario'
export const CAL_LEVELS: CalLevel[] = ['mensal', 'semanal', 'diario']
/** O que cada visão mostra enquanto ela não escolher. */
export const MONTH_LEVELS: CalLevel[] = ['mensal']
export const WEEK_LEVELS: CalLevel[] = ['mensal', 'semanal']

/** Compromisso ou tarefa: a primeira visão em que aparece diz o nível. */
export function levelOf(item: { views?: CalendarView[] | null; recurrence?: string | null }): CalLevel {
  const v = viewsOf(item)
  return v.includes('mes') ? 'mensal' : v.includes('semana') ? 'semanal' : 'diario'
}

/** Atividade da rotina: de um dia só ou de todo mês, de dias da semana, ou de todo dia. */
export function routineLevel(b: Pick<RoutineBlock, 'frequency' | 'weekdays' | 'onlyDate'>): CalLevel {
  if (b.onlyDate || b.frequency === 'mensal') return 'mensal'
  return b.frequency === 'semanal' || b.weekdays.length > 0 ? 'semanal' : 'diario'
}
