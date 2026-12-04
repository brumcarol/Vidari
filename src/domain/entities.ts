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
  /** veio do Catálogo de cômodos (Rotina da casa) */
  houseTaskId: z.string().uuid().nullable().optional(),
  position: z.number().default(0),
})
export type RoutineBlock = z.infer<typeof routineBlockSchema>

/**
 * Como a meta mede o progresso. "manual": ela atualiza o valor. As outras contam sozinhas:
 * dias de um hábito, vezes de uma atividade da rotina, pendências concluídas (de uma área ou todas)
 * e tarefas da Rotina da casa feitas. `per`: no prazo todo, por semana ou por mês.
 * (Livros, filmes/séries e lugares entram quando essas páginas existirem.)
 */
export const GOAL_MEASURE_KINDS = ['manual', 'habito', 'rotina', 'tarefas', 'casa'] as const
export type GoalMeasureKind = (typeof GOAL_MEASURE_KINDS)[number]
export const GOAL_PERIODS = ['total', 'semana', 'mes'] as const
export type GoalPeriod = (typeof GOAL_PERIODS)[number]
export const goalMeasureSchema = z.object({
  kind: z.enum(GOAL_MEASURE_KINDS).catch('manual'),
  refId: z.string().uuid().nullable().optional(),
  area: z.string().max(40).nullable().optional(),
  per: z.enum(GOAL_PERIODS).optional(),
})
export type GoalMeasure = z.infer<typeof goalMeasureSchema>

/** Marco da meta (ex.: "6 livros" quando chegar a 6). */
export const goalMilestoneSchema = z.object({ id: z.string().min(1).max(40), label: z.string().max(200).default(''), value: z.number() })
export type GoalMilestone = z.infer<typeof goalMilestoneSchema>

export const goalSchema = baseSchema.extend({
  title: z.string().min(1).max(300),
  pillar: pillarKey.nullable().optional(),
  status: storedStatus,
  targetDate: isoDate.nullable().optional(),
  /** progresso manual em % (metas antigas, sem número de meta) */
  progress: z.number().min(0).max(100).default(0),
  notes: z.string().nullable().optional(),
  measure: goalMeasureSchema.optional(),
  target: z.number().nullable().optional(),
  current: z.number().nullable().optional(),
  unit: z.string().max(30).nullable().optional(),
  why: z.string().max(4000).nullable().optional(),
  startDate: isoDate.nullable().optional(),
  milestones: z.array(goalMilestoneSchema).optional(),
  reflections: z.string().max(20000).nullable().optional(),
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

/* ---------- Casa ---------- */

/** Cômodo da casa (o ícone é um emoji). */
export const houseRoomSchema = baseSchema.extend({
  name: z.string().min(1).max(80),
  icon: z.string().max(40).nullable().optional(),
  /** cor do cômodo (#rrggbb): as tarefas dele aparecem nessa cor no Calendário e na página principal */
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).nullable().optional(),
  position: z.number().default(0),
})
export type HouseRoom = z.infer<typeof houseRoomSchema>

export const DAY_PERIODS = ['manha', 'tarde', 'noite'] as const
export type DayPeriod = (typeof DAY_PERIODS)[number]
export const DAY_PERIOD_LABELS: Record<DayPeriod, string> = { manha: 'Manhã', tarde: 'Tarde', noite: 'Noite' }

export const HOUSE_EFFORTS = ['leve', 'medio', 'pesado'] as const
export type HouseEffort = (typeof HOUSE_EFFORTS)[number]
export const HOUSE_EFFORT_LABELS: Record<HouseEffort, string> = { leve: 'Leve', medio: 'Médio', pesado: 'Pesado' }

/** Um passo de uma tarefa da casa. */
export const houseStepSchema = z.object({ id: z.string().min(1).max(40), title: z.string().max(200).default('') })
export type HouseStep = z.infer<typeof houseStepSchema>

/**
 * Tarefa do Catálogo de cômodos. "Quando": todo dia (horário ou período), toda semana (dias da semana)
 * ou todo mês (dias do mês). Ao ir para a rotina, vira uma atividade da rotina ligada a ela.
 */
export const houseTaskSchema = baseSchema.extend({
  roomId: z.string().uuid().nullable().optional(),
  title: z.string().min(1).max(200),
  frequency: z.enum(ROUTINE_FREQUENCIES),
  weekdays: z.array(z.number().int().min(0).max(6)).default([]),
  monthDays: z.array(z.number().int().min(1).max(31)).default([]),
  timeOfDay: hhmm.nullable().optional(),
  period: z.enum(DAY_PERIODS).nullable().optional(),
  minutes: z.number().int().min(0).max(1440).nullable().optional(),
  effort: z.enum(HOUSE_EFFORTS).nullable().optional(),
  description: z.string().max(4000).nullable().optional(),
  steps: z.array(houseStepSchema).default([]),
  products: z.array(z.string().max(120)).default([]),
  cautions: z.string().max(2000).nullable().optional(),
  tips: z.string().max(2000).nullable().optional(),
  lastDone: isoDate.nullable().optional(),
  position: z.number().default(0),
})
export type HouseTask = z.infer<typeof houseTaskSchema>

export const WISH_STATUSES = ['quero', 'pesquisando', 'comprado'] as const
export type WishStatus = (typeof WISH_STATUSES)[number]
export const WISH_STATUS_LABELS: Record<WishStatus, string> = { quero: 'Quero', pesquisando: 'Pesquisando', comprado: 'Comprado' }

/** Item da Wishlist (a Casa mostra só os de área "casa"). */
export const wishlistItemSchema = baseSchema.extend({
  title: z.string().min(1).max(200),
  area: z.string().max(40).nullable().optional(),
  roomId: z.string().uuid().nullable().optional(),
  priority: z.enum(TASK_PRIORITIES).nullable().optional(),
  price: z.number().min(0).nullable().optional(),
  url: z.string().max(2000).nullable().optional(),
  store: z.string().max(120).nullable().optional(),
  status: z.enum(WISH_STATUSES),
  image: z.string().max(2000).nullable().optional(),
  notes: z.string().max(4000).nullable().optional(),
  position: z.number().default(0),
})
export type WishlistItem = z.infer<typeof wishlistItemSchema>

/* ---------- Explorar ---------- */
export const PLACE_STATUSES = ['quero', 'planejado', 'visitado'] as const
export type PlaceStatus = (typeof PLACE_STATUSES)[number]
export const PLACE_STATUS_LABELS: Record<PlaceStatus, string> = { quero: 'Quero conhecer', planejado: 'Planejado', visitado: 'Visitado' }
export const PLACE_AGAIN = ['sim', 'talvez', 'nao'] as const
export const PLACE_AGAIN_LABELS: Record<(typeof PLACE_AGAIN)[number], string> = { sim: 'Voltaria', talvez: 'Talvez', nao: 'Não voltaria' }
export const placeLinkSchema = z.object({ id: z.string().min(1).max(40), label: z.string().max(80).default(''), url: z.string().max(2000) })
export type PlaceLink = z.infer<typeof placeLinkSchema>
export const placeReviewSchema = z.object({ liked: z.string().max(4000).optional(), again: z.enum(PLACE_AGAIN).optional(), text: z.string().max(20000).optional() })
export type PlaceReview = z.infer<typeof placeReviewSchema>

export const placeSchema = baseSchema.extend({
  name: z.string().min(1).max(200),
  kind: z.string().max(60).nullable().optional(),
  /** foto principal: "midia:<caminho>" (Supabase), data URL (modo local) ou link */
  photo: z.string().nullable().optional(),
  photos: z.array(z.string()).default([]),
  address: z.string().max(400).nullable().optional(),
  city: z.string().max(120).nullable().optional(),
  mapUrl: z.string().max(2000).nullable().optional(),
  hours: z.string().max(300).nullable().optional(),
  price: z.string().max(200).nullable().optional(),
  bestTime: z.string().max(300).nullable().optional(),
  withWhom: z.string().max(200).nullable().optional(),
  links: z.array(placeLinkSchema).default([]),
  tags: z.array(z.string().max(40)).default([]),
  notes: z.string().max(4000).nullable().optional(),
  status: z.enum(PLACE_STATUSES),
  visitEventId: z.string().uuid().nullable().optional(),
  visitedOn: isoDate.nullable().optional(),
  rating: z.number().min(0).max(5).nullable().optional(),
  review: placeReviewSchema.default({}),
  position: z.number().default(0),
})
export type Place = z.infer<typeof placeSchema>

/* ---------- Inspirações ---------- */
export const INSPIRATION_NETWORKS = ['instagram', 'tiktok', 'pinterest', 'youtube'] as const
export type InspirationNetwork = (typeof INSPIRATION_NETWORKS)[number]
export const INSPIRATION_NETWORK_LABELS: Record<InspirationNetwork, string> = { instagram: 'Instagram', tiktok: 'TikTok', pinterest: 'Pinterest', youtube: 'YouTube' }
export const inspirationLinkSchema = z.object({ url: z.string().max(2000), label: z.string().max(80).optional() })
export type InspirationLink = z.infer<typeof inspirationLinkSchema>
export const inspirationLinksSchema = z.object({
  instagram: inspirationLinkSchema.optional(),
  tiktok: inspirationLinkSchema.optional(),
  pinterest: inspirationLinkSchema.optional(),
  youtube: inspirationLinkSchema.optional(),
  outros: z.array(placeLinkSchema).optional(),
})
export type InspirationLinks = z.infer<typeof inspirationLinksSchema>

/** Categoria (parentId vazio) ou subcategoria. Pilar, ou área "casa", ou nenhum. */
export const inspirationSchema = baseSchema.extend({
  parentId: z.string().uuid().nullable().optional(),
  name: z.string().min(1).max(120),
  pillar: pillarKey.nullable().optional(),
  area: z.string().max(40).nullable().optional(),
  description: z.string().max(2000).nullable().optional(),
  links: inspirationLinksSchema.default({}),
  favorite: z.boolean().default(false),
  position: z.number().default(0),
})
export type Inspiration = z.infer<typeof inspirationSchema>

export type BaseRecord = z.infer<typeof baseSchema>

/** Link de playlist (Spotify, YouTube ou outro) do botão de música. */
export const musicLinkSchema = baseSchema.extend({
  name: z.string().min(1).max(120),
  url: z.string().max(2000),
  position: z.number().default(0),
})
export type MusicLink = z.infer<typeof musicLinkSchema>
