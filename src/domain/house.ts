import { addDaysISO, toISODateInTZ, weekdayOfISO } from '@/lib/format'
import type { DayPeriod, HouseRoom, HouseTask, RoutineBlock, RoutineLog, RoutineStep } from './entities'
import { DAY_PERIOD_LABELS } from './entities'
import { monthEndOf, monthStartOf, weekStartOf } from './habits'
import { routineDueOn, routineIsFlexible, routinePeriodOf, routineTargetOf } from './routine'
import { WEEKDAY_SHORT } from './tasks'

/**
 * Regras da Casa (Casa, Catálogo de cômodos e Rotina da casa).
 * O Catálogo guarda o "quando" de cada tarefa. Pôr na rotina cria uma atividade da rotina ligada a ela
 * (`houseTaskId`): é ela que aparece no Calendário e recebe o check. Mudar a tarefa muda a atividade.
 */

const WEEKDAY_LONG = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']

const list = (xs: string[]) => (xs.length <= 1 ? (xs[0] ?? '') : `${xs.slice(0, -1).join(', ')} e ${xs[xs.length - 1]}`)

/** "todo dia · 20:00", "todo dia · manhã", "toda quinta", "seg e qui", "todo dia 10", "dias 10 e 25". */
export function describeWhen(t: Pick<HouseTask, 'frequency' | 'weekdays' | 'monthDays' | 'timeOfDay' | 'period'> & { perPeriod?: number | null }): string {
  if (t.frequency === 'diario') {
    const when = t.timeOfDay ?? (t.period ? DAY_PERIOD_LABELS[t.period].toLowerCase() : null)
    return when ? `todo dia · ${when}` : 'todo dia'
  }
  if (t.frequency === 'semanal') {
    const days = [...t.weekdays].sort()
    if (!days.length) return t.perPeriod && t.perPeriod > 1 ? `${t.perPeriod} vezes na semana` : 'toda semana'
    const base = days.length === 1 ? `${days[0] === 0 || days[0] === 6 ? 'todo' : 'toda'} ${WEEKDAY_LONG[days[0]!]}` : list(days.map((d) => WEEKDAY_SHORT[d]!))
    return t.timeOfDay ? `${base} · ${t.timeOfDay}` : base
  }
  const md = [...t.monthDays].sort((a, b) => a - b)
  if (!md.length) return t.perPeriod && t.perPeriod > 1 ? `${t.perPeriod} vezes no mês` : 'todo mês'
  const base = md.length === 1 ? `todo dia ${md[0]}` : `dias ${list(md.map(String))}`
  return t.timeOfDay ? `${base} · ${t.timeOfDay}` : base
}

/** Período do dia da tarefa: pelo horário, ou o período escolhido. */
export function periodOfTask(t: Pick<HouseTask, 'timeOfDay' | 'period'>): DayPeriod | null {
  if (t.timeOfDay) {
    const h = Number(t.timeOfDay.slice(0, 2))
    return h < 12 ? 'manha' : h < 18 ? 'tarde' : 'noite'
  }
  return t.period ?? null
}

const addMinutes = (hhmm: string, min: number) => {
  const total = Math.min(23 * 60 + 59, Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3)) + min)
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}

/** Campos da atividade da rotina que vêm da tarefa (usados ao pôr na rotina e ao editar a tarefa). */
export function routineFieldsOf(t: HouseTask): Pick<RoutineBlock, 'title' | 'frequency' | 'weekdays' | 'monthDays' | 'target' | 'startTime' | 'endTime' | 'steps' | 'houseTaskId' | 'timesPerDay'> {
  const steps: RoutineStep[] = t.steps.filter((s) => s.title.trim()).map((s) => ({ id: s.id, title: s.title.trim() }))
  return {
    title: t.title,
    frequency: t.frequency,
    weekdays: t.frequency === 'semanal' ? t.weekdays : [],
    monthDays: t.frequency === 'mensal' ? t.monthDays : [],
    // sem dia marcado: X vezes na semana ou no mês (1 se não disse), em qualquer dia
    target: flexTarget(t),
    startTime: t.timeOfDay ?? null,
    endTime: t.timeOfDay && t.minutes ? addMinutes(t.timeOfDay, t.minutes) : null,
    steps,
    houseTaskId: t.id,
    timesPerDay: perDayOf(t),
  }
}

/** Sem dia marcado: quantas vezes no período (o "X vezes" do Catálogo, ou 1). Com dia marcado: null. */
export const flexTarget = (t: Pick<HouseTask, 'frequency' | 'weekdays' | 'monthDays'> & { perPeriod?: number | null }) =>
  (t.frequency === 'semanal' && !t.weekdays.length) || (t.frequency === 'mensal' && !t.monthDays.length) ? Math.max(1, t.perPeriod ?? 1) : null

/** Quantas vezes na semana (ou no mês) a tarefa pede: o "X vezes", senão os dias marcados, senão 1. Todo dia: 7 (ou os dias do mês). */
export const timesPerPeriod = (t: Pick<HouseTask, 'frequency' | 'weekdays' | 'monthDays'> & { perPeriod?: number | null }) =>
  t.frequency === 'semanal' ? Math.max(1, t.perPeriod ?? t.weekdays.length) : t.frequency === 'mensal' ? Math.max(1, t.perPeriod ?? t.monthDays.length) : 7

/** Quantas vezes no dia a tarefa (ou a atividade da rotina) pede: 1 quando não diz. */
export const perDayOf = (x: { timesPerDay?: number | null }) => Math.min(12, Math.max(1, x.timesPerDay ?? 1))

/** Quantas vezes já foi feita no dia, pelo registro (registros antigos sem a contagem: feita = todas). */
export function timesDone(log: { done: boolean; times?: number | null } | null | undefined, per: number) {
  if (!log) return 0
  return Math.min(per, Math.max(0, log.times ?? (log.done ? per : 0)))
}

/**
 * O check de uma atividade de várias vezes no dia: marcar soma uma vez; desmarcar (quando já está completa) tira uma.
 * Fica feita quando chega no número de vezes.
 */
export function stepTimes(per: number, current: number, up: boolean) {
  const times = up ? Math.min(per, current + 1) : Math.max(0, current - 1)
  return { times, done: times >= per }
}

/** "1 de 3 vezes" (ou nada, quando é 1 vez só). */
export const timesLabel = (per: number, done: number) => (per > 1 ? `${done} de ${per} vezes` : null)

/** Atividade da rotina ligada à tarefa (a que vale para todos os dias, não as cópias de um dia só). */
export const blockOfTask = (blocks: RoutineBlock[], taskId: string, key: LinkKey = 'houseTaskId') => blocks.find((b) => b[key] === taskId && !b.onlyDate) ?? null

/** O campo que liga a atividade da rotina à tarefa de origem (Casa ou Beleza): as regras são as mesmas. */
export type LinkKey = 'houseTaskId' | 'beautyTaskId'
type Linked = { id: string; title: string }

export type HouseDayItem = LinkedDayItem<HouseTask>
export interface LinkedDayItem<T extends Linked> {
  task: T
  block: RoutineBlock
  done: boolean
  logId: string | null
  /** vezes feitas no dia e quantas pede (tarefas de mais de uma vez no dia) */
  times: number
  perDay: number
}

/**
 * O que a casa pede neste dia (só o que está na rotina).
 * `flexible`: inclui as de "1 vez na semana/no mês" sem dia marcado, enquanto não foram feitas no período (Diária).
 */
export function houseItemsOn<T extends Linked = HouseTask>(tasks: T[], blocks: RoutineBlock[], logs: RoutineLog[], iso: string, flexible = false, key: LinkKey = 'houseTaskId'): LinkedDayItem<T>[] {
  const out: LinkedDayItem<T>[] = []
  for (const b of blocks) {
    const linked = b[key]
    if (!linked) continue
    if (!routineDueOn(b, iso)) {
      if (!flexible || !routineIsFlexible(b) || b.exdates?.includes(iso)) continue
      const p = routinePeriodOf(b, iso)
      const count = logs.filter((l) => l.routineBlockId === b.id && l.done && l.date >= p.from && l.date <= p.to && l.date !== iso).length
      if (count >= routineTargetOf(b)) continue
    }
    const task = tasks.find((t) => t.id === linked)
    if (!task) continue
    const log = logs.find((l) => l.routineBlockId === b.id && l.date === iso) ?? null
    const perDay = perDayOf(b)
    out.push({ task, block: b, done: !!log?.done, logId: log?.id ?? null, times: timesDone(log, perDay), perDay })
  }
  return out.sort((a, b) => (a.block.startTime ?? '99').localeCompare(b.block.startTime ?? '99') || a.task.title.localeCompare(b.task.title, 'pt-BR'))
}

export type HouseLate = LinkedLate<HouseTask>
export interface LinkedLate<T extends Linked> {
  task: T
  block: RoutineBlock
  /** o dia em que era para ter sido feita */
  date: string
}

/**
 * Atrasadas: semanais e mensais com dia marcado que passaram, nesta semana ou neste mês, sem check
 * (e sem check depois, no mesmo período). As de todo dia não acumulam.
 */
export function houseLate<T extends Linked = HouseTask>(tasks: T[], blocks: RoutineBlock[], logs: RoutineLog[], today: string, key: LinkKey = 'houseTaskId'): LinkedLate<T>[] {
  return routineLate(blocks.filter((b) => !!b[key]), logs, today).flatMap((l) => {
    const task = tasks.find((t) => t.id === l.block[key])
    return task ? [{ task, ...l }] : []
  })
}

/** As atrasadas de qualquer rotina (28/12): a mesma regra da Casa, para a rotina geral e a página inicial. Um dia de antes de a atividade existir não conta (30/12). */
export function routineLate(blocks: RoutineBlock[], logs: RoutineLog[], today: string): { block: RoutineBlock; date: string }[] {
  const out: { block: RoutineBlock; date: string }[] = []
  for (const b of blocks) {
    if (b.onlyDate || b.deletedAt || (b.frequency !== 'semanal' && b.frequency !== 'mensal')) continue
    const start = b.frequency === 'semanal' ? weekStartOf(today) : monthStartOf(today)
    const born = b.createdAt ? toISODateInTZ(new Date(b.createdAt)) : start
    const from = born > start ? born : start
    const done = logs.filter((l) => l.routineBlockId === b.id && l.done && l.date >= from && l.date <= today).map((l) => l.date)
    let missed: string | null = null
    for (let d = from; d < today; d = addDaysISO(d, 1)) if (routineDueOn(b, d) && !done.some((x) => x >= d)) missed = d
    if (missed) out.push({ block: b, date: missed })
  }
  return out.sort((a, b) => a.date.localeCompare(b.date))
}

/** "era terça", "era dia 10". */
export const lateLabel = (l: { block: RoutineBlock; date: string }) => (l.block.frequency === 'mensal' ? `era dia ${Number(l.date.slice(8))}` : `era ${WEEKDAY_LONG[weekdayOfISO(l.date)]}`)

/** Uma tarefa semanal nesta semana: quantas vezes pede, quantas já foram feitas e o dia a marcar (ou desmarcar) agora. */
export interface HouseWeekItem {
  task: HouseTask
  block: RoutineBlock
  total: number
  done: number
  /** os dias da semana em que foi feita */
  doneOn: string[]
  /** o dia que passou sem ela (nesta semana), se passou */
  late: string | null
}

/** As coisas desta semana (23/12): as semanais da rotina, pela ordem dos dias; as sem dia marcado ficam no fim. */
export function houseWeek(tasks: HouseTask[], blocks: RoutineBlock[], logs: RoutineLog[], today: string): HouseWeekItem[] {
  const { from, to } = weekRange(today)
  const late = houseLate(tasks, blocks, logs, today)
  return blocks
    .flatMap((b) => {
      const task = b.frequency === 'semanal' && !b.onlyDate ? tasks.find((t) => t.id === b.houseTaskId) : undefined
      if (!task) return []
      const due: string[] = []
      for (let d = from; d <= to; d = addDaysISO(d, 1)) if (routineDueOn(b, d)) due.push(d)
      const flexible = routineIsFlexible(b)
      const total = flexible ? routineTargetOf(b) : due.length
      if (!total) return []
      const doneOn = logs.filter((l) => l.routineBlockId === b.id && l.done && l.date >= from && l.date <= to).map((l) => l.date).sort()
      return [{ item: { task, block: b, total, done: Math.min(total, doneOn.length), doneOn, late: late.find((l) => l.block.id === b.id)?.date ?? null }, at: due[0] ?? '9' }]
    })
    .sort((a, b) => a.at.localeCompare(b.at) || a.item.task.title.localeCompare(b.item.task.title, 'pt-BR'))
    .map((x) => x.item)
}

/** O dia que o check da semana marca: hoje; se hoje já foi, o último dia desta semana (até hoje) ainda sem check. */
export function weekCheckDay(it: Pick<HouseWeekItem, 'doneOn'>, today: string) {
  for (let d = today; d >= weekRange(today).from; d = addDaysISO(d, -1)) if (!it.doneOn.includes(d)) return d
  return today
}

/** Quantas vezes a casa pedia e quantas foram feitas, de `from` até `to`. */
export function houseCount(tasks: HouseTask[], blocks: RoutineBlock[], logs: RoutineLog[], from: string, to: string, roomId?: string | null) {
  let total = 0
  let done = 0
  for (let d = from; d <= to; d = addDaysISO(d, 1)) {
    for (const it of houseItemsOn(tasks, blocks, logs, d)) {
      if (roomId !== undefined && (it.task.roomId ?? null) !== roomId) continue
      total++
      if (it.done) done++
    }
  }
  return { total, done }
}

export const weekRange = (today: string) => ({ from: weekStartOf(today), to: addDaysISO(weekStartOf(today), 6) })
export const monthRange = (today: string) => ({ from: monthStartOf(today), to: monthEndOf(today) })

/** Última vez feita (pelos checks da rotina). */
export function lastDoneOf(block: RoutineBlock | null, logs: RoutineLog[]): string | null {
  if (!block) return null
  let last: string | null = null
  for (const l of logs) if (l.routineBlockId === block.id && l.done && (!last || l.date > last)) last = l.date
  return last
}

/** Próxima vez marcada, a partir de hoje (até 62 dias à frente). */
export function nextDueOf(block: RoutineBlock | null, today: string): string | null {
  if (!block) return null
  for (let i = 0, d = today; i < 62; i++, d = addDaysISO(d, 1)) if (routineDueOn(block, d)) return d
  return null
}

export const roomLabel = (r: HouseRoom | undefined | null, none = 'Sem cômodo') => (r ? `${r.icon ? `${r.icon} ` : ''}${r.name}` : none)

/** Cômodos sugeridos para começar (ela escolhe quais criar). */
export const SUGGESTED_ROOMS: { name: string; icon: string }[] = [
  { name: 'Cozinha', icon: '🍳' },
  { name: 'Banheiro', icon: '🛁' },
  { name: 'Quarto', icon: '🛏️' },
  { name: 'Sala', icon: '🛋️' },
  { name: 'Lavanderia', icon: '🧺' },
  { name: 'Área externa', icon: '🌿' },
  { name: 'Casa toda', icon: '🏠' },
]

export const ROOM_ICONS = ['🍳', '🛁', '🚿', '🛏️', '🛋️', '🧺', '🌿', '🏠', '🚪', '🪴', '🧸', '💻', '📚', '🍽️', '🚗', '🐾', '👗', '🧹', '🪟', '✨']

/** Cores dos cômodos: tons médios, que ficam legíveis no tema claro e no escuro. */
export const ROOM_COLORS: { hex: string; name: string }[] = [
  { hex: '#d0874a', name: 'Terracota' },
  { hex: '#c9a43a', name: 'Mostarda' },
  { hex: '#7fa14a', name: 'Oliva' },
  { hex: '#4f9e86', name: 'Verde-água' },
  { hex: '#4a8fb8', name: 'Azul' },
  { hex: '#6f7fd0', name: 'Lavanda' },
  { hex: '#a26fc4', name: 'Violeta' },
  { hex: '#d0668f', name: 'Rosa' },
  { hex: '#c45656', name: 'Vermelho' },
  { hex: '#8a7d6b', name: 'Taupe' },
]

export type HouseTaskState = 'fora' | 'feita' | 'hoje' | 'atrasada' | 'falta' | 'em-dia'
export interface HouseTaskStatus {
  state: HouseTaskState
  /** texto curto do selo: “feita hoje”, “para hoje”, “atrasada · era terça”, “falta 1 na semana”, “próxima: qua, 16/12” */
  label: string
  /** conta como pendente (para hoje, atrasada ou faltando no período) */
  pending: boolean
}

/**
 * A situação da tarefa do Catálogo agora, pelos checks da rotina:
 * fora da rotina; feita (hoje, ou no período quando não tem dia hoje); para hoje; atrasada (dia marcado que passou na semana/no mês);
 * falta (as de “X vezes” que ainda não bateram a meta); em dia (nada pendente, com a próxima data).
 */
export function houseTaskStatus(block: RoutineBlock | null, logs: RoutineLog[], today: string): HouseTaskStatus {
  if (!block) return { state: 'fora', label: 'fora da rotina', pending: false }
  const done = logs.filter((l) => l.routineBlockId === block.id && l.done).map((l) => l.date)
  const p = routinePeriodOf(block, today)
  const inPeriod = done.filter((d) => d >= p.from && d <= p.to)
  const where = block.frequency === 'mensal' ? 'no mês' : 'na semana'
  if (routineIsFlexible(block)) {
    const left = routineTargetOf(block) - inPeriod.length
    return left > 0 ? { state: 'falta', label: `falta ${left} ${where}`, pending: true } : { state: 'feita', label: `feita ${block.frequency === 'mensal' ? 'neste mês' : 'nesta semana'}`, pending: false }
  }
  if (routineDueOn(block, today)) return done.includes(today) ? { state: 'feita', label: 'feita hoje', pending: false } : { state: 'hoje', label: 'para hoje', pending: true }
  if (block.frequency === 'semanal' || block.frequency === 'mensal') {
    let missed: string | null = null
    for (let d = p.from; d < today; d = addDaysISO(d, 1)) if (routineDueOn(block, d) && !done.some((x) => x >= d && x <= today)) missed = d
    if (missed) return { state: 'atrasada', label: `atrasada · era ${block.frequency === 'mensal' ? `dia ${Number(missed.slice(8))}` : WEEKDAY_LONG[weekdayOfISO(missed)]}`, pending: true }
    if (inPeriod.some((d) => d <= today)) return { state: 'feita', label: `feita ${block.frequency === 'mensal' ? 'neste mês' : 'nesta semana'}`, pending: false }
  }
  const next = nextDueOf(block, today)
  return { state: 'em-dia', label: next ? `próxima: ${WEEKDAY_SHORT[weekdayOfISO(next)]}, ${next.slice(8)}/${next.slice(5, 7)}` : 'em dia', pending: false }
}
