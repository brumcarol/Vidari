import type { RoutineFrequency } from './entities'
import { timesPerPeriod } from './house'

/**
 * Montar a rotina (Casa e Beleza, 14/12).
 * No Catálogo cada atividade diz quantas vezes é feita; aqui ela arrasta para os dias (semana) ou para os dias do mês.
 * Tudo fica num rascunho até "Confirmar rotina": aí os dias são gravados na atividade e ela entra (ou sai) da rotina.
 */

export type PlanTask = { id: string; title: string; frequency: RoutineFrequency; weekdays: number[]; monthDays: number[]; perPeriod?: number | null; minutes?: number | null }

/** O rascunho: dias da semana (0 = domingo), dias do mês (1 a 31) e as de todo dia que entram na rotina. */
export type PlanDraft = { week: Record<string, number[]>; month: Record<string, number[]>; daily: Record<string, boolean> }

/** O que muda ao confirmar: os dias novos (e a atividade entra ou fica na rotina), ou `off` (sai da rotina). */
export type PlanChange = { taskId: string; weekdays?: number[]; monthDays?: number[]; off?: true }

const sorted = (xs: number[]) => [...new Set(xs)].sort((a, b) => a - b)
const same = (a: number[], b: number[]) => a.length === b.length && sorted(a).every((x, i) => x === sorted(b)[i])

/** Como está hoje: só conta o que está na rotina. */
export function currentDraft(tasks: PlanTask[], inRoutine: (t: PlanTask) => boolean): PlanDraft {
  const d: PlanDraft = { week: {}, month: {}, daily: {} }
  for (const t of tasks) {
    const on = inRoutine(t)
    if (t.frequency === 'diario') d.daily[t.id] = on
    else if (t.frequency === 'semanal') d.week[t.id] = on ? sorted(t.weekdays) : []
    else d.month[t.id] = on ? sorted(t.monthDays) : []
  }
  return d
}

/** Os dias de uma atividade no rascunho (ou como está hoje). */
export function draftDays(draft: PlanDraft, base: PlanDraft, t: PlanTask): number[] {
  if (t.frequency === 'semanal') return draft.week[t.id] ?? base.week[t.id] ?? []
  if (t.frequency === 'mensal') return draft.month[t.id] ?? base.month[t.id] ?? []
  return []
}

/** Quantas faltam encaixar (0 = pronta). As de todo dia não precisam de dia. */
export function missing(t: PlanTask, days: number[]): number {
  if (t.frequency === 'diario') return 0
  return Math.max(0, timesPerPeriod(t) - days.length)
}

/** Põe a atividade num dia (sem repetir) e devolve o rascunho novo. */
export function placeIn(draft: PlanDraft, base: PlanDraft, t: PlanTask, day: number): PlanDraft {
  const cur = draftDays(draft, base, t)
  if (cur.includes(day)) return draft
  const next = sorted([...cur, day])
  return t.frequency === 'mensal' ? { ...draft, month: { ...draft.month, [t.id]: next } } : { ...draft, week: { ...draft.week, [t.id]: next } }
}

/** Tira a atividade de um dia. */
export function takeFrom(draft: PlanDraft, base: PlanDraft, t: PlanTask, day: number): PlanDraft {
  const next = draftDays(draft, base, t).filter((d) => d !== day)
  return t.frequency === 'mensal' ? { ...draft, month: { ...draft.month, [t.id]: next } } : { ...draft, week: { ...draft.week, [t.id]: next } }
}

/** Muda de um dia para outro (arrastar um item já encaixado). */
export function moveDay(draft: PlanDraft, base: PlanDraft, t: PlanTask, from: number, to: number): PlanDraft {
  if (from === to) return draft
  return placeIn(takeFrom(draft, base, t, from), base, t, to)
}

/**
 * As mudanças para gravar ao confirmar. Só o que é diferente de hoje:
 * dias novos (entra na rotina, se não estava); sem nenhum dia, mas estava com dia marcado = sai da rotina.
 * Quem estava na rotina sem dia marcado ("X vezes, em qualquer dia") e não foi encaixada continua como está.
 */
export function planChanges(tasks: PlanTask[], inRoutine: (t: PlanTask) => boolean, draft: PlanDraft): PlanChange[] {
  const base = currentDraft(tasks, inRoutine)
  const out: PlanChange[] = []
  for (const t of tasks) {
    if (t.frequency === 'diario') {
      const want = draft.daily[t.id] ?? base.daily[t.id] ?? false
      if (want && !inRoutine(t)) out.push({ taskId: t.id })
      else if (!want && inRoutine(t)) out.push({ taskId: t.id, off: true })
      continue
    }
    const cur = draftDays(base, base, t)
    const next = draftDays(draft, base, t)
    if (same(cur, next)) continue
    if (next.length) out.push(t.frequency === 'semanal' ? { taskId: t.id, weekdays: sorted(next) } : { taskId: t.id, monthDays: sorted(next) })
    else if (inRoutine(t)) out.push({ taskId: t.id, off: true })
  }
  return out
}
