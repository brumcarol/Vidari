import { z } from 'zod'
import { PILLAR_KEYS } from './pillars'
import { STORED_STATUS_KEYS } from './statuses'

/**
 * Entidades centrais compartilhadas entre páginas.
 * Cada informação existe uma única vez; páginas e Dashboard apenas consultam.
 * Datas de calendário usam AAAA-MM-DD (sem fuso) e horas usam HH:mm.
 */
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const hhmm = z.string().regex(/^\d{2}:\d{2}$/)

export const baseSchema = z.object({
  id: z.string().uuid(),
  createdAt: z.string(),
  updatedAt: z.string(),
  deletedAt: z.string().nullable().optional(),
})

export const pillarKey = z.enum(PILLAR_KEYS)
export const storedStatus = z.enum(STORED_STATUS_KEYS)

/** Áreas que possuem tarefas (todas as tarefas vivem numa única tabela). */
export const TASK_AREAS = ['inbox', 'pendencias', 'casa', 'beleza', 'saude', 'estudos', 'financas', 'espiritualidade', 'projetos'] as const
export const taskArea = z.enum(TASK_AREAS)
export type TaskArea = z.infer<typeof taskArea>

/** Prioridade das tarefas (vazio = sem prioridade). */
export const TASK_PRIORITIES = ['alta', 'media', 'baixa'] as const
export type TaskPriority = (typeof TASK_PRIORITIES)[number]
export const PRIORITY_LABELS: Record<TaskPriority, string> = {
  alta: 'Alta',
  media: 'Média',
  baixa: 'Baixa',
}

/** Visões do Calendário em que um compromisso ou tarefa aparece. */
export const CALENDAR_VIEWS = ['mes', 'semana', 'dia'] as const
export type CalendarView = (typeof CALENDAR_VIEWS)[number]
export const CALENDAR_VIEW_LABELS: Record<CalendarView, string> = {
  mes: 'Mensal',
  semana: 'Semanal',
  dia: 'Diária',
}

export const taskSchema = baseSchema.extend({
  title: z.string().min(1).max(500),
  notes: z.string().max(20000).nullable().optional(),
  area: taskArea,
  pillar: pillarKey.nullable().optional(),
  status: storedStatus,
  dueDate: isoDate.nullable().optional(),
  dueTime: hhmm.nullable().optional(),
  projectId: z.string().uuid().nullable().optional(),
  goalId: z.string().uuid().nullable().optional(),
  /** Regra de recorrência RFC 5545 (RRULE) */
  recurrence: z.string().nullable().optional(),
  completedAt: z.string().nullable().optional(),
  position: z.number().default(0),
  priority: z.enum(TASK_PRIORITIES).nullable().optional(),
  /** visões do Calendário em que aparece; vazio ou ausente = nas 3 */
  views: z.array(z.enum(CALENDAR_VIEWS)).optional(),
  /** datas puladas de uma tarefa que se repete */
  exdates: z.array(isoDate).optional(),
})
export type Task = z.infer<typeof taskSchema>

/** Conclusão de uma ocorrência de tarefa que se repete. */
export const taskLogSchema = baseSchema.extend({
  taskId: z.string().uuid(),
  date: isoDate,
  done: z.boolean(),
})
export type TaskLog = z.infer<typeof taskLogSchema>

export const eventSchema = baseSchema.extend({
  title: z.string().min(1).max(500),
  notes: z.string().nullable().optional(),
  pillar: pillarKey.nullable().optional(),
  date: isoDate,
  startTime: hhmm.nullable().optional(),
  endTime: hhmm.nullable().optional(),
  allDay: z.boolean().default(false),
  location: z.string().nullable().optional(),
  recurrence: z.string().nullable().optional(),
  /** visões em que aparece; vazio ou ausente = nas 3 */
  views: z.array(z.enum(CALENDAR_VIEWS)).optional(),
  /** datas puladas de um compromisso que se repete */
  exdates: z.array(isoDate).optional(),
})
export type CalendarEvent = z.infer<typeof eventSchema>

/** "Feito" de um compromisso num dia (marcar o que já aconteceu). */
export const eventLogSchema = baseSchema.extend({
  eventId: z.string().uuid(),
  date: isoDate,
  done: z.boolean(),
})
export type EventLog = z.infer<typeof eventLogSchema>

export const HABIT_FREQUENCIES = ['diario', 'semanal', 'mensal'] as const
export type HabitFrequency = (typeof HABIT_FREQUENCIES)[number]
export const HABIT_FREQUENCY_LABELS: Record<HabitFrequency, string> = {
  diario: 'Diário',
  semanal: 'Semanal',
  mensal: 'Mensal',
}

export const habitSchema = baseSchema.extend({
  name: z.string().min(1).max(200),
  pillar: pillarKey.nullable().optional(),
  /**
   * Dias da semana em que o hábito vale (0 = domingo). Vazio = todos.
   * Semanal: dias fixos; sem dias fixos, vale a meta de vezes na semana.
   */
  weekdays: z.array(z.number().int().min(0).max(6)).default([]),
  /** ausente = diário (hábitos criados antes da frequência existir) */
  frequency: z.enum(HABIT_FREQUENCIES).optional(),
  /** meta de vezes por semana (semanal sem dias fixos) ou por mês (mensal) */
  target: z.number().int().min(1).max(31).nullable().optional(),
  archived: z.boolean().default(false),
  position: z.number().default(0),
})
export type Habit = z.infer<typeof habitSchema>

export const habitLogSchema = baseSchema.extend({
  habitId: z.string().uuid(),
  date: isoDate,
  done: z.boolean(),
})
export type HabitLog = z.infer<typeof habitLogSchema>

export const ROUTINE_FREQUENCIES = ['diario', 'semanal', 'mensal'] as const
export type RoutineFrequency = (typeof ROUTINE_FREQUENCIES)[number]

/** Um passo de uma atividade da rotina ou de uma mini rotina. Com `miniId`, o passo é uma mini rotina inteira. */
export const routineStepSchema = z.object({
  id: z.string().min(1).max(40),
  title: z.string().max(200).default(''),
  product: z.string().max(200).nullable().optional(),
  minutes: z.number().int().min(0).max(600).nullable().optional(),
  miniId: z.string().uuid().nullable().optional(),
})
export type RoutineStep = z.infer<typeof routineStepSchema>

/** Mini rotina reutilizável (ex.: "Skincare da manhã"), que pode entrar em várias atividades. */
export const miniRoutineSchema = baseSchema.extend({
  title: z.string().min(1).max(200),
  pillar: pillarKey.nullable().optional(),
  steps: z.array(routineStepSchema).default([]),
  position: z.number().default(0),
})
export type MiniRoutine = z.infer<typeof miniRoutineSchema>

export const routineBlockSchema = baseSchema.extend({
  title: z.string().min(1).max(200),
  /** opcional: atividades do mês "X vezes" podem não ter horário */
  startTime: hhmm.nullable().optional(),
  endTime: hhmm.nullable().optional(),
  /** diário: dias da semana (vazio = todos); semanal: dias fixos (vazio = X vezes na semana) */
  weekdays: z.array(z.number().int().min(0).max(6)).default([]),
  /** ausente = diário (atividades criadas antes da frequência existir) */
  frequency: z.enum(ROUTINE_FREQUENCIES).optional(),
  /** mensal: dias do mês (vazio = X vezes no mês) */
  monthDays: z.array(z.number().int().min(1).max(31)).optional(),
  /** meta de vezes na semana ou no mês, quando não há dias fixos */
  target: z.number().int().min(1).max(31).nullable().optional(),
  exdates: z.array(isoDate).optional(),
  /** cópia de um dia só, criada ao "editar só este dia" */
  onlyDate: isoDate.nullable().optional(),
  pillar: pillarKey.nullable().optional(),
  habitId: z.string().uuid().nullable().optional(),
  /** classificada como rotina espiritual (não é a página de Espiritualidade) */
  spiritual: z.boolean().default(false),
  /** passos (soltos ou mini rotinas) */
  steps: z.array(routineStepSchema).optional(),
  position: z.number().default(0),
})
export type RoutineBlock = z.infer<typeof routineBlockSchema>

export const goalSchema = baseSchema.extend({
  title: z.string().min(1).max(300),
  pillar: pillarKey.nullable().optional(),
  status: storedStatus,
  targetDate: isoDate.nullable().optional(),
  progress: z.number().min(0).max(100).default(0),
  notes: z.string().nullable().optional(),
})
export type Goal = z.infer<typeof goalSchema>

export const projectSchema = baseSchema.extend({
  title: z.string().min(1).max(300),
  pillar: pillarKey.nullable().optional(),
  status: storedStatus,
  goalId: z.string().uuid().nullable().optional(),
  startDate: isoDate.nullable().optional(),
  dueDate: isoDate.nullable().optional(),
  notes: z.string().nullable().optional(),
})
export type Project = z.infer<typeof projectSchema>

/** Ligação genérica entre quaisquer itens (ex.: meta ↔ nota de estudo). */
export const entityLinkSchema = baseSchema.extend({
  fromType: z.string(),
  fromId: z.string().uuid(),
  toType: z.string(),
  toId: z.string().uuid(),
  relation: z.string().default('related'),
})
export type EntityLink = z.infer<typeof entityLinkSchema>

/** Conclusão de uma atividade da rotina num dia. */
export const routineLogSchema = baseSchema.extend({
  routineBlockId: z.string().uuid(),
  date: isoDate,
  done: z.boolean(),
  /** chaves dos passos feitos naquele dia (ex.: "a1" ou "a1/b2" dentro de uma mini rotina) */
  stepsDone: z.array(z.string()).optional(),
})
export type RoutineLog = z.infer<typeof routineLogSchema>

/** Tipos de conexão espiritual que já vêm no VIDARI. A usuária pode criar outros (spiritual_types). */
export const BUILTIN_SPIRITUAL_TYPES = [
  'Oração',
  'Meditação',
  'Ritual',
  'Feitiço',
  'Bruxaria natural',
  'Conexão com Pombagira',
  'Tarô',
  'Baralho Cigano',
  'Estudo espiritual',
  'Outra prática',
] as const

/** Registro de conexão espiritual (histórico da área de Espiritualidade). */
export const spiritualConnectionSchema = baseSchema.extend({
  type: z.string().min(1).max(80),
  title: z.string().max(300).nullable().optional(),
  notes: z.string().max(20000).nullable().optional(),
  date: isoDate,
  time: hhmm.nullable().optional(),
  durationMinutes: z.number().int().min(0).max(1440).nullable().optional(),
  extraNotes: z.string().max(20000).nullable().optional(),
})
export type SpiritualConnection = z.infer<typeof spiritualConnectionSchema>

export const spiritualTypeSchema = baseSchema.extend({
  name: z.string().min(1).max(80),
})
export type SpiritualType = z.infer<typeof spiritualTypeSchema>

export type BaseRecord = z.infer<typeof baseSchema>
