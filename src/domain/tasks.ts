import { addDaysISO, toISODateInTZ } from '@/lib/format'
import { showsIn } from './calendar-rules'
import { occursOn, parseRule } from '@/lib/recurrence'
import type { CalendarView, Task, TaskArea, TaskLog, TaskPriority } from './entities'
import { effectiveStatus, STATUSES } from './statuses'

/**
 * Regras das tarefas usadas por Pendências, Calendário, mini página do dia e Dashboard.
 * Uma tarefa que se repete guarda a conclusão de cada dia em task_logs;
 * as outras usam o próprio status.
 */

export const AREA_LABELS: Record<TaskArea, string> = {
  inbox: 'Caixa de entrada',
  pendencias: 'Pendências',
  casa: 'Casa',
  beleza: 'Beleza',
  saude: 'Saúde',
  alimentacao: 'Alimentação',
  estudos: 'Estudos',
  financas: 'Finanças',
  espiritualidade: 'Espiritualidade',
  projetos: 'Metas e projetos',
}

export const isRecurring = (t: Pick<Task, 'recurrence'>) => !!parseRule(t.recurrence)

/** A tarefa cai nesta data? (prazo, ou uma das repetições a partir do prazo) */
export const taskOccursOn = (t: Pick<Task, 'dueDate' | 'recurrence' | 'exdates'>, iso: string) => !!t.dueDate && occursOn({ date: t.dueDate, recurrence: t.recurrence, exdates: t.exdates }, iso)

/** A tarefa aparece nesta visão do Calendário? (sem escolha = nas 3) */
/** Aparece nesta visão do Calendário? (automático pela repetição, ou a escolha manual) */
export const taskShowsIn = (t: Pick<Task, 'views' | 'recurrence'>, view: CalendarView) => showsIn(t, view)

export const logFor = (logs: TaskLog[], taskId: string, iso: string) => logs.find((l) => l.taskId === taskId && l.date === iso) ?? null

/** Feita nesta data? Repetidas: pelo registro do dia. Demais: pelo status. */
export function taskDoneOn(t: Task, iso: string, logs: TaskLog[]) {
  if (isRecurring(t)) return !!logFor(logs, t.id, iso)?.done
  return t.status === 'concluido'
}

/** Próxima data (a partir de `from`) em que a tarefa cai, procurando até um ano à frente. */
export function nextOccurrence(t: Pick<Task, 'dueDate' | 'recurrence' | 'exdates'>, from: string): string | null {
  if (!t.dueDate) return null
  if (!isRecurring(t)) return t.dueDate
  const start = t.dueDate > from ? t.dueDate : from
  for (let i = 0; i <= 366; i++) {
    const iso = addDaysISO(start, i)
    if (taskOccursOn(t, iso)) return iso
  }
  return null
}

export const PRIORITY_RANK: Record<TaskPriority, number> = {
  alta: 0,
  media: 1,
  baixa: 2,
}
export const priorityRank = (p?: TaskPriority | null) => (p ? PRIORITY_RANK[p] : 3)

/* ---------- Repetição (formulário) ---------- */

export type RepeatKind = 'nao' | 'diario' | 'semanal' | 'mensal' | 'anual'
export const REPEAT_OPTIONS: { value: RepeatKind; label: string }[] = [
  { value: 'nao', label: 'Não repete' },
  { value: 'diario', label: 'Todo dia' },
  { value: 'semanal', label: 'Toda semana' },
  { value: 'mensal', label: 'Todo mês' },
  { value: 'anual', label: 'Todo ano' },
]
const DAY_CODES = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA']
export const WEEKDAY_SHORT = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
const WEEKDAY_EVERY = ['todo domingo', 'toda segunda', 'toda terça', 'toda quarta', 'toda quinta', 'toda sexta', 'todo sábado']

/** Monta a regra RRULE a partir do formulário. */
export function buildRepeat(kind: RepeatKind, weekdays: number[] = []): string | null {
  switch (kind) {
    case 'nao':
      return null
    case 'diario':
      return 'FREQ=DAILY'
    case 'semanal':
      return weekdays.length
        ? `FREQ=WEEKLY;BYDAY=${[...weekdays]
            .sort()
            .map((d) => DAY_CODES[d])
            .join(',')}`
        : 'FREQ=WEEKLY'
    case 'mensal':
      return 'FREQ=MONTHLY'
    case 'anual':
      return 'FREQ=YEARLY'
  }
}

/** Lê a regra de volta para o formulário. */
export function readRepeat(rrule: string | null | undefined, dueDate?: string | null): { kind: RepeatKind; weekdays: number[] } {
  const r = parseRule(rrule)
  if (!r) return { kind: 'nao', weekdays: [] }
  const kind = (
    {
      DAILY: 'diario',
      WEEKLY: 'semanal',
      MONTHLY: 'mensal',
      YEARLY: 'anual',
    } as const
  )[r.freq]
  const weekdays = r.byDay ?? (kind === 'semanal' && dueDate ? [new Date(dueDate + 'T12:00:00Z').getUTCDay()] : [])
  return { kind, weekdays }
}

/** Descrição curta da repetição: "toda terça", "seg, qui", "todo mês, dia 3". */
export function describeRepeat(t: Pick<Task, 'recurrence' | 'dueDate'>): string | null {
  const r = parseRule(t.recurrence)
  if (!r) return null
  const every = (one: string, many: string) => (r.interval === 1 ? one : `a cada ${r.interval} ${many}`)
  switch (r.freq) {
    case 'DAILY':
      return every('todo dia', 'dias')
    case 'WEEKLY': {
      const days = r.byDay ?? (t.dueDate ? [new Date(t.dueDate + 'T12:00:00Z').getUTCDay()] : [])
      if (r.interval > 1) return `a cada ${r.interval} semanas`
      if (days.length === 1) return WEEKDAY_EVERY[days[0]!]!
      if (days.length === 7) return 'todo dia'
      return days.map((d) => WEEKDAY_SHORT[d]).join(', ')
    }
    case 'MONTHLY':
      return every(`todo mês, dia ${r.byMonthDay ?? Number(t.dueDate?.slice(8, 10))}`, 'meses')
    case 'YEARLY':
      return every('todo ano', 'anos')
  }
}

/* ---------- Pendências: escopos da lista ---------- */

export type PendingScope = 'hoje' | 'semana' | 'mes' | 'atrasadas' | 'semprazo' | 'todas'
export const PENDING_SCOPES: { value: PendingScope; label: string }[] = [
  { value: 'todas', label: 'Todas' },
  { value: 'hoje', label: 'Hoje' },
  { value: 'semana', label: 'Próximos 7 dias' },
  { value: 'mes', label: 'Este mês' },
  { value: 'atrasadas', label: 'Atrasadas' },
  { value: 'semprazo', label: 'Sem prazo' },
]

export interface PendingEntry {
  task: Task
  /** data da ocorrência mostrada (null = sem prazo) */
  date: string | null
  done: boolean
}
export interface PendingGroup {
  key: string
  label: string
  tone?: 'late'
  entries: PendingEntry[]
}

const dayLabelFmt = new Intl.DateTimeFormat('pt-BR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
})
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
export function dayLabel(iso: string, today: string) {
  if (iso === today) return 'Hoje'
  if (iso === addDaysISO(today, 1)) return 'Amanhã'
  return cap(dayLabelFmt.format(new Date(iso + 'T12:00:00Z')))
}

/** Dentro do dia: a ordem que ela escolheu no ⋮⋮ manda; sem ordem escolhida, a prioridade e o horário. */
const byPriority = (a: PendingEntry, b: PendingEntry) =>
  Number(a.done) - Number(b.done) ||
  a.task.position - b.task.position ||
  priorityRank(a.task.priority) - priorityRank(b.task.priority) ||
  (a.task.dueTime ?? '99').localeCompare(b.task.dueTime ?? '99')

/** Tarefas abertas com prazo vencido (as repetidas nunca ficam atrasadas: cada dia é uma ocorrência). */
export const isLate = (t: Task, today: string) => effectiveStatus(t, today) === 'atrasado'

/** Tarefa sem repetição, com prazo antes de hoje, concluída hoje. */
export const doneLateToday = (t: Task, today: string) => t.status === 'concluido' && !t.recurrence && !!t.dueDate && t.dueDate < today && !!t.completedAt && toISODateInTZ(new Date(t.completedAt)) === today

/** Monta os grupos da lista de Pendências para o escopo escolhido. */
export function pendingGroups(tasks: Task[], logs: TaskLog[], scope: PendingScope, today: string): PendingGroup[] {
  const live = tasks.filter((t) => t.area !== 'inbox' && t.status !== 'cancelado')
  const late: PendingGroup = {
    key: 'late',
    label: 'Atrasadas',
    tone: 'late',
    entries: [
      ...live.filter((t) => isLate(t, today)).map((task) => ({ task, date: task.dueDate ?? null, done: false })),
      // as atrasadas feitas hoje continuam aqui, riscadas, até amanhã (não somem ao marcar)
      ...live.filter((t) => doneLateToday(t, today)).map((task) => ({ task, date: task.dueDate ?? null, done: true })),
    ],
  }
  late.entries.sort((a, b) => (a.date ?? '').localeCompare(b.date ?? '') || byPriority(a, b))
  if (scope === 'atrasadas') return [late]

  const daysGroup = (from: string, count: number): PendingGroup[] => {
    const out: PendingGroup[] = []
    for (let i = 0; i < count; i++) {
      const iso = addDaysISO(from, i)
      const entries = live
        .filter((t) => taskOccursOn(t, iso))
        .map((task) => ({
          task,
          date: iso,
          done: taskDoneOn(task, iso, logs),
        }))
      if (entries.length || iso === today)
        out.push({
          key: iso,
          label: dayLabel(iso, today),
          entries: entries.sort(byPriority),
        })
    }
    return out
  }

  if (scope === 'hoje') return [late, ...daysGroup(today, 1)].filter((g) => g.entries.length || g.key === today)
  if (scope === 'semana') return [late, ...daysGroup(today, 7)].filter((g) => g.entries.length || g.key === today)
  if (scope === 'mes') {
    const [y, m] = today.split('-').map(Number) as [number, number]
    const last = new Date(Date.UTC(y, m, 0)).getUTCDate()
    return [late, ...daysGroup(today, last - Number(today.slice(8)) + 1)].filter((g) => g.entries.length || g.key === today)
  }

  // todas: atrasadas, com prazo (na próxima data), sem prazo ("Quando der", nunca atrasa), concluídas
  const open = live.filter((t) => !STATUSES[t.status].closed && !isLate(t, today))
  const whenever = () => open.filter((t) => !t.dueDate).map((task) => ({ task, date: null, done: false })).sort(byPriority)
  if (scope === 'semprazo') return [{ key: 'undated', label: 'Quando der', entries: whenever() }]
  const dated = open
    .filter((t) => t.dueDate)
    .map((task) => ({
      task,
      date: nextOccurrence(task, today) ?? task.dueDate!,
      done: false,
    }))
    .sort((a, b) => a.date.localeCompare(b.date) || byPriority(a, b))
  const undated = whenever()
  const done = live
    .filter((t) => t.status === 'concluido')
    .sort((a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? ''))
    .map((task) => ({ task, date: task.dueDate ?? null, done: true }))
  return [late, { key: 'dated', label: 'Com prazo', entries: dated }, { key: 'undated', label: 'Quando der', entries: undated }, { key: 'done', label: 'Concluídas', entries: done }].filter(
    (g) => g.entries.length,
  )
}
