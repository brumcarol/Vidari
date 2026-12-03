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
})
export type Task = z.infer<typeof taskSchema>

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
})
export type CalendarEvent = z.infer<typeof eventSchema>

export const habitSchema = baseSchema.extend({
  name: z.string().min(1).max(200),
  pillar: pillarKey.nullable().optional(),
  /** Dias da semana em que o hábito vale (0 = domingo). Vazio = todos. */
  weekdays: z.array(z.number().int().min(0).max(6)).default([]),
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

export const routineBlockSchema = baseSchema.extend({
  title: z.string().min(1).max(200),
  startTime: hhmm,
  endTime: hhmm.nullable().optional(),
  weekdays: z.array(z.number().int().min(0).max(6)).default([]),
  pillar: pillarKey.nullable().optional(),
  habitId: z.string().uuid().nullable().optional(),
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

export type BaseRecord = z.infer<typeof baseSchema>
