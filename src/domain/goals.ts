import { addDaysISO, dayMonth, todayISO, toISODateInTZ } from '@/lib/format'
import type { Book, FinInvestment, FinInvestmentMove, FinReserve, FinReserveMove, Goal, GoalMeasure, GoalPeriod, Habit, HabitLog, Hobby, HouseTask, Place, Project, RoutineBlock, RoutineLog, Task, Title } from './entities'
import { investStateAt, reserveBalanceAt } from './finance'
import { monthEndOf, monthStartOf, weekStartOf } from './habits'
import { effectiveStatus, STATUSES } from './statuses'
import { AREA_LABELS } from './tasks'

/**
 * Metas e projetos (sugestão aprovada em 04/12/2026).
 * A meta mede sozinha pelo que já existe nas outras páginas, ou por um valor manual.
 * O projeto tem etapas, e cada etapa é uma pendência de verdade (área "projetos", `projectId`).
 */

export interface GoalSources {
  habits: Habit[]
  habitLogs: HabitLog[]
  routine: RoutineBlock[]
  routineLogs: RoutineLog[]
  tasks: Task[]
  houseTasks: HouseTask[]
  /** Biblioteca, Assistir e Explorar (livros lidos, filmes e séries finalizados, lugares visitados) */
  books?: Book[]
  titles?: Title[]
  places?: Place[]
  /** Hobbies (dias com prática anotada no diário) */
  hobbies?: Hobby[]
  /** Finanças (metas de dinheiro que acompanham o saldo de uma reserva ou de um investimento) */
  reserves?: FinReserve[]
  reserveMoves?: FinReserveMove[]
  investments?: FinInvestment[]
  investMoves?: FinInvestmentMove[]
}

export const measureOf = (g: Pick<Goal, 'measure'>): GoalMeasure => g.measure ?? { kind: 'manual' }
export const isAuto = (g: Pick<Goal, 'measure'>) => measureOf(g).kind !== 'manual'

/** De quando a quando a meta conta: o período (semana/mês atual) ou do início ao prazo. */
export function goalRange(g: Pick<Goal, 'measure' | 'startDate' | 'targetDate' | 'createdAt'>, today: string = todayISO()) {
  const per: GoalPeriod = measureOf(g).per ?? 'total'
  if (per === 'semana') return { from: weekStartOf(today), to: addDaysISO(weekStartOf(today), 6) }
  if (per === 'mes') return { from: monthStartOf(today), to: monthEndOf(today) }
  return { from: g.startDate ?? toISODateInTZ(new Date(g.createdAt)), to: g.targetDate ?? '9999-12-31' }
}

const inRange = (d: string | null | undefined, r: { from: string; to: string }) => !!d && d >= r.from && d <= r.to
const dateOf = (isoTime: string | null | undefined) => (isoTime ? isoTime.slice(0, 10) : null)

/** Quanto já foi feito, contando sozinho (null = valor manual). */
export function autoCount(g: Goal, src: GoalSources, today: string = todayISO()): number | null {
  const m = measureOf(g)
  const r = goalRange(g, today)
  switch (m.kind) {
    case 'manual':
      return null
    case 'habito':
      return new Set(src.habitLogs.filter((l) => l.habitId === m.refId && l.done && inRange(l.date, r)).map((l) => l.date)).size
    case 'rotina':
      return src.routineLogs.filter((l) => l.routineBlockId === m.refId && l.done && inRange(l.date, r)).length
    case 'tarefas':
      return src.tasks.filter((t) => t.status === 'concluido' && (!m.area || t.area === m.area) && inRange(dateOf(t.completedAt), r)).length
    case 'casa': {
      const blocks = new Set(src.routine.filter((b) => b.houseTaskId && (!m.refId || b.houseTaskId === m.refId)).map((b) => b.id))
      return src.routineLogs.filter((l) => blocks.has(l.routineBlockId) && l.done && inRange(l.date, r)).length
    }
    case 'livros':
      return (src.books ?? []).filter((b) => b.status === 'lido' && inRange(b.finishedOn, r)).length
    case 'filmes':
    case 'series':
      return (src.titles ?? []).filter((t) => t.kind === (m.kind === 'filmes' ? 'filme' : 'serie') && t.status === 'finalizado' && inRange(t.finishedOn, r)).length
    case 'lugares':
      return (src.places ?? []).filter((p) => p.status === 'visitado' && inRange(p.visitedOn, r)).length
    case 'hobby':
      return new Set((src.hobbies ?? []).find((h) => h.id === m.refId)?.journal.filter((l) => inRange(l.date, r)).map((l) => l.date) ?? []).size
    case 'reserva': {
      const res = (src.reserves ?? []).find((x) => x.id === m.refId && !x.deletedAt)
      return res ? reserveBalanceAt(res, src.reserveMoves ?? [], today) : 0
    }
    case 'investimento': {
      const inv = (src.investments ?? []).find((x) => x.id === m.refId && !x.deletedAt)
      return inv ? investStateAt(inv, src.investMoves ?? [], today).current : 0
    }
  }
}

export interface GoalProgress {
  /** valor atual (null quando a meta é só em %) */
  current: number | null
  target: number | null
  /** 0 a 100 */
  pct: number
  /** "5 de 12 livros", "35%" */
  label: string
}

const fmt = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 2 })
const withUnit = (n: number, unit: string | null | undefined) => (unit ? `${fmt(n)} ${unit}` : fmt(n))

export function goalProgress(g: Goal, src: GoalSources, today: string = todayISO()): GoalProgress {
  const auto = autoCount(g, src, today)
  const current = auto ?? g.current ?? null
  const target = g.target ?? null
  if (target && target > 0) {
    const c = current ?? 0
    const pct = Math.max(0, Math.min(100, Math.round((c / target) * 100)))
    const per = measureOf(g).per
    const suffix = per === 'semana' ? ' nesta semana' : per === 'mes' ? ' neste mês' : ''
    return { current: c, target, pct, label: `${fmt(c)} de ${withUnit(target, g.unit)}${suffix}` }
  }
  if (auto !== null) return { current: auto, target: null, pct: 0, label: withUnit(auto, g.unit) }
  // metas antigas: só a porcentagem
  return { current: null, target: null, pct: g.status === 'concluido' ? 100 : g.progress, label: `${g.status === 'concluido' ? 100 : g.progress}%` }
}

/** "conta sozinho: dias com o hábito Meditação feito". */
export function describeMeasure(g: Pick<Goal, 'measure'>, src: Pick<GoalSources, 'habits' | 'routine' | 'houseTasks' | 'hobbies' | 'reserves' | 'investments'>): string {
  const m = measureOf(g)
  const per = m.per === 'semana' ? ' (por semana)' : m.per === 'mes' ? ' (por mês)' : ''
  switch (m.kind) {
    case 'manual':
      return 'você atualiza o valor'
    case 'habito':
      return `conta sozinho: dias com o hábito ${src.habits.find((h) => h.id === m.refId)?.name ?? '(excluído)'} feito${per}`
    case 'rotina':
      return `conta sozinho: vezes que a atividade ${src.routine.find((b) => b.id === m.refId)?.title ?? '(excluída)'} foi feita${per}`
    case 'tarefas':
      return `conta sozinho: pendências concluídas${m.area ? ` de ${AREA_LABELS[m.area as keyof typeof AREA_LABELS] ?? m.area}` : ''}${per}`
    case 'casa':
      return `conta sozinho: ${m.refId ? `vezes que “${src.houseTasks.find((t) => t.id === m.refId)?.title ?? '(excluída)'}” foi feita` : 'tarefas da Rotina da casa feitas'}${per}`
    case 'livros':
      return `conta sozinho: livros marcados como lidos${per}`
    case 'filmes':
      return `conta sozinho: filmes finalizados${per}`
    case 'series':
      return `conta sozinho: séries finalizadas${per}`
    case 'lugares':
      return `conta sozinho: lugares visitados${per}`
    case 'hobby':
      return `conta sozinho: dias praticando ${src.hobbies?.find((h) => h.id === m.refId)?.name ?? '(hobby excluído)'}${per}`
    case 'reserva':
      return `acompanha sozinho o saldo da reserva ${src.reserves?.find((x) => x.id === m.refId)?.name ?? '(reserva excluída)'} em Finanças`
    case 'investimento':
      return `acompanha sozinho o valor do investimento ${src.investments?.find((x) => x.id === m.refId)?.name ?? '(investimento excluído)'} em Finanças`
  }
}

/** Etiqueta curta da ligação ("ligada a Hábitos"). */
export function sourceLabel(g: Pick<Goal, 'measure'>): string {
  return { manual: 'valor manual', habito: 'ligada a Hábitos', rotina: 'ligada à Rotina', tarefas: 'ligada às Pendências', casa: 'ligada à Casa', livros: 'ligada à Biblioteca', filmes: 'ligada a Filmes', series: 'ligada a Séries', lugares: 'ligada a Explorar', hobby: 'ligada a Hobbies', reserva: 'ligada a Finanças', investimento: 'ligada a Finanças' }[measureOf(g).kind]
}

/** Metas que contam a partir deste item (para a etiqueta "conta para"). */
export function goalsCountingFrom(goals: Goal[], kind: GoalMeasure['kind'], refId: string) {
  return goals.filter((g) => !STATUSES[g.status].closed && measureOf(g).kind === kind && measureOf(g).refId === refId)
}

/** Ritmo: quanto falta e em quantos dias. */
export function goalPace(g: Goal, p: GoalProgress, today: string = todayISO()): string | null {
  if (!g.targetDate) return null
  const days = Math.round((Date.parse(g.targetDate) - Date.parse(today)) / 86400000)
  if (days < 0) return `prazo passou em ${dayMonth(g.targetDate)}`
  const base = days === 0 ? 'prazo hoje' : `faltam ${days} ${days === 1 ? 'dia' : 'dias'}`
  if (p.target && p.current !== null && p.current < p.target && (measureOf(g).per ?? 'total') === 'total') return `${base} · faltam ${fmt(p.target - p.current)}${g.unit ? ` ${g.unit}` : ''}`
  return base
}

/* ---------- Projetos ---------- */

export const stepsOf = (tasks: Task[], projectId: string) => tasks.filter((t) => t.projectId === projectId && t.status !== 'cancelado').sort((a, b) => a.position - b.position || (a.dueDate ?? '9').localeCompare(b.dueDate ?? '9'))

export function projectProgress(p: Project, tasks: Task[], today: string = todayISO()) {
  const steps = stepsOf(tasks, p.id)
  const done = steps.filter((t) => t.status === 'concluido').length
  const open = steps.filter((t) => !STATUSES[t.status].closed)
  const next = [...open].sort((a, b) => (a.dueDate ?? '9').localeCompare(b.dueDate ?? '9'))[0] ?? null
  const late = open.filter((t) => effectiveStatus(t, today) === 'atrasado').length
  return { steps, done, total: steps.length, pct: steps.length ? Math.round((done / steps.length) * 100) : p.status === 'concluido' ? 100 : 0, next, late }
}

/** Ativo = nem concluído nem cancelado. */
export const isActive = (x: { status: Goal['status'] }) => !STATUSES[x.status].closed

/** Os pontos de checagem que valem (entre zero e a meta), em ordem, com o que já foi alcançado e quanto falta. */
export function checkpointsOf(goal: Pick<Goal, 'milestones'>, current: number | null, target: number | null) {
  return (goal.milestones ?? [])
    .filter((m) => Number.isFinite(m.value) && m.value > 0 && (!target || m.value <= target))
    .sort((a, b) => a.value - b.value)
    .map((m) => ({ ...m, done: (current ?? 0) >= m.value, left: Math.round((m.value - (current ?? 0)) * 100) / 100 }))
}
