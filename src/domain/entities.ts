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
export const TASK_AREAS = ['inbox', 'pendencias', 'casa', 'beleza', 'saude', 'alimentacao', 'estudos', 'financas', 'espiritualidade', 'projetos'] as const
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
  /** Beleza: área e cuidado da tarefa de uma vez só, e a duração estimada (min) */
  beautyAreaId: z.string().uuid().nullable().optional(),
  beautyCareId: z.string().uuid().nullable().optional(),
  minutes: z.number().int().min(0).max(1440).nullable().optional(),
})
export type Task = z.infer<typeof taskSchema>

/** Conclusão de uma ocorrência de tarefa que se repete. */
export const taskLogSchema = baseSchema.extend({
  taskId: z.string().uuid(),
  date: isoDate,
  done: z.boolean(),
})
export type TaskLog = z.infer<typeof taskLogSchema>

/** Tipo de compromisso (coluna `kind`): os padrões e os que ela cria (migração 0017; ver domain/eventKinds). */
export type EventKind = string

/** Uma etapa do compromisso (migração 0017). */
export const eventStepSchema = z.object({ id: z.string().min(1).max(40), title: z.string().max(200).default('') })
export type EventStep = z.infer<typeof eventStepSchema>

export const eventSchema = baseSchema.extend({
  title: z.string().min(1).max(500),
  kind: z.string().min(1).max(40).catch('compromisso').optional(),
  /** cor própria (mesmo sem pilar) */
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).nullable().optional(),
  /** etapas (quando repete, cada dia tem as suas caixinhas, em event_logs.stepsDone) */
  steps: z.array(eventStepSchema).catch([]).optional(),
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
  /** sessão de estudo: o tópico ou o grupo (idioma, categoria, continente) que vai estudar */
  studyTopicId: z.string().uuid().nullable().optional(),
  studyGroupId: z.string().uuid().nullable().optional(),
})
export type CalendarEvent = z.infer<typeof eventSchema>

/** "Feito" de um compromisso num dia (marcar o que já aconteceu). */
export const eventLogSchema = baseSchema.extend({
  eventId: z.string().uuid(),
  date: isoDate,
  done: z.boolean(),
  /** ids das etapas feitas naquele dia */
  stepsDone: z.array(z.string()).optional(),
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
  /** de onde veio a marcação (vazio = ela marcou; 'treino' = terminou um treino ligado) */
  source: z.string().max(40).nullable().optional(),
  sourceId: z.string().uuid().nullable().optional(),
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
  /** Beleza: o cuidado do Catálogo que este passo faz (produtos e passo a passo vêm dele) */
  careId: z.string().uuid().nullable().optional(),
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
  /** veio das Tarefas de beleza */
  beautyTaskId: z.string().uuid().nullable().optional(),
  /** Espiritualidade (28/12): de que tradição é, a ficha do ritual e em que fases da Lua vale (nomes de lib/moon; vazio = qualquer fase) */
  spiritArea: z.string().max(40).nullable().optional(),
  spiritNodeId: z.string().uuid().nullable().optional(),
  moonPhases: z.array(z.string().max(40)).max(8).optional(),
  /** quantas vezes no dia (vem da tarefa da casa); ausente = 1 */
  timesPerDay: z.number().int().min(1).max(12).optional(),
  position: z.number().default(0),
})
export type RoutineBlock = z.infer<typeof routineBlockSchema>

/**
 * Como a meta mede o progresso. "manual": ela atualiza o valor. As outras contam sozinhas:
 * dias de um hábito, vezes de uma atividade da rotina, pendências concluídas (de uma área ou todas)
 * e tarefas da Rotina da casa feitas. `per`: no prazo todo, por semana ou por mês.
 * (Livros, filmes/séries e lugares entram quando essas páginas existirem.)
 */
export const GOAL_MEASURE_KINDS = ['manual', 'habito', 'rotina', 'tarefas', 'casa', 'livros', 'filmes', 'series', 'lugares', 'hobby', 'reserva', 'investimento'] as const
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
  /** comentário opcional da ligação (ex.: "a cena da estrada") */
  note: z.string().max(500).nullable().optional(),
})
export type EntityLink = z.infer<typeof entityLinkSchema>

/** Conclusão de uma atividade da rotina num dia. */
export const routineLogSchema = baseSchema.extend({
  routineBlockId: z.string().uuid(),
  date: isoDate,
  done: z.boolean(),
  /** chaves dos passos feitos naquele dia (ex.: "a1" ou "a1/b2" dentro de uma mini rotina) */
  stepsDone: z.array(z.string()).optional(),
  /** quantas vezes já fez no dia (atividades de mais de uma vez no dia) */
  times: z.number().int().min(0).max(12).nullable().optional(),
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
  /** produtos do Estoque e quanto cada vez gasta (27/12) */
  stockUses: z.array(z.object({ id: z.string().min(1).max(40), qty: z.number().min(0).max(1000000) })).max(40).optional().catch(undefined),
  cautions: z.string().max(2000).nullable().optional(),
  tips: z.string().max(2000).nullable().optional(),
  lastDone: isoDate.nullable().optional(),
  /** quantas vezes no dia (ex.: lavar a louça 3 vezes); ausente = 1 */
  timesPerDay: z.number().int().min(1).max(12).optional(),
  /** quantas vezes na semana ou no mês (os dias ela escolhe em Montar a rotina) */
  perPeriod: z.number().int().min(1).max(31).nullable().optional(),
  position: z.number().default(0),
})
export type HouseTask = z.infer<typeof houseTaskSchema>

export const WISH_STATUSES = ['quero', 'pesquisando', 'caminho', 'comprado'] as const
export type WishStatus = (typeof WISH_STATUSES)[number]
export const WISH_STATUS_LABELS: Record<WishStatus, string> = { quero: 'Quero', pesquisando: 'Pesquisando', caminho: 'A caminho', comprado: 'Comprado' }
/** Ainda falta comprar (o que já foi comprado e o que está a caminho não somam no valor da Wishlist). */
export const wishOpen = (w: { status: WishStatus }) => w.status === 'quero' || w.status === 'pesquisando'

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
  /** comprado e a caminho: até quando chega */
  arrivesOn: isoDate.nullable().optional(),
  /** quero comprar em (1º dia do mês): aparece como previsto em Finanças */
  plannedFor: isoDate.nullable().optional(),
  image: z.string().max(2000).nullable().optional(),
  notes: z.string().max(4000).nullable().optional(),
  favorite: z.boolean().optional(),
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

/** Cada ida ao lugar. `spent` é o gasto de verdade (o orçamento e os preços do cardápio nunca entram aqui). */
export const placeVisitSchema = z.object({
  id: z.string().min(1).max(40),
  date: isoDate,
  time: z.string().max(5).nullable().optional(),
  rating: z.number().min(0).max(5).nullable().optional(),
  withWhom: z.string().max(200).nullable().optional(),
  note: z.string().max(2000).nullable().optional(),
  spent: z.number().min(0).nullable().optional(),
  /** o gasto em Finanças criado por esta visita (o valor de verdade mora lá) */
  expenseId: z.string().uuid().nullable().optional(),
  /** os itens do cardápio que consumiu (place_items) */
  itemIds: z.array(z.string()).max(60).optional(),
  /** cada item pedido ou comprado nesta visita, com a quantidade, o valor de um e a nota daquele dia (22/12) */
  items: z.array(z.object({ id: z.string(), qty: z.number().min(1).max(99).default(1), price: z.number().min(0).nullable().optional(), rating: z.number().min(0).max(5).nullable().optional() })).max(60).optional(),
  photos: z.array(z.string()).max(12).optional(),
  /** como foi a experiência, em poucas palavras */
  experience: z.string().max(2000).nullable().optional(),
})
export type PlaceVisit = z.infer<typeof placeVisitSchema>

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
  /** visitas: cada ida ao lugar, com data, nota e com quem */
  visits: z.array(placeVisitSchema).optional(),
  description: z.string().max(4000).nullable().optional(),
  /** fotos do cardápio (as do lugar ficam em photo/photos) */
  menuPhotos: z.array(z.string()).optional(),
  /** planejamento: orçamento desejado (total) e por visita. Gastos reais ficam nas visitas. */
  budget: z.coerce.number().min(0).nullable().optional(),
  visitBudget: z.coerce.number().min(0).nullable().optional(),
  favorite: z.boolean().optional(),
  position: z.number().default(0),
})
export type Place = z.infer<typeof placeSchema>

/** Itens de um lugar (cardápio) e produtos experimentados ou comprados, com a avaliação de cada um. */
export const PLACE_ITEM_STATUSES = ['quero', 'experimentei', 'sem_interesse'] as const
export type PlaceItemStatus = (typeof PLACE_ITEM_STATUSES)[number]
/** O tipo do item desejado de um lugar (vazio = o app escolhe pelo tipo do lugar). */
export const PLACE_ITEM_KINDS = ['comida', 'bebida', 'produto', 'experiencia'] as const
export type PlaceItemKind = (typeof PLACE_ITEM_KINDS)[number]
export const PLACE_ITEM_KIND_LABELS: Record<PlaceItemKind, { one: string; many: string }> = { comida: { one: 'Comida', many: 'Comidas' }, bebida: { one: 'Bebida', many: 'Bebidas' }, produto: { one: 'Produto', many: 'Produtos' }, experiencia: { one: 'Experiência', many: 'Experiências' } }
export const PLACE_ITEM_STATUS_LABELS: Record<PlaceItemStatus, string> = { quero: 'Quero experimentar', experimentei: 'Já experimentei', sem_interesse: 'Não tenho interesse' }
export const YES_MAYBE_NO = ['sim', 'talvez', 'nao'] as const
export type YesMaybeNo = (typeof YES_MAYBE_NO)[number]
export const YES_MAYBE_NO_LABELS: Record<YesMaybeNo, string> = { sim: 'Sim', talvez: 'Talvez', nao: 'Não' }
const money = z.preprocess((v) => (v === '' || v === undefined ? null : v), z.coerce.number().min(0).nullable()).optional()
export const placeItemSchema = baseSchema.extend({
  placeId: z.string().uuid().nullable().optional(),
  name: z.string().min(1).max(200),
  kind: z.enum(PLACE_ITEM_KINDS).nullable().optional().catch(null),
  url: z.string().max(2000).nullable().optional(),
  /** quero comprar em (1º dia do mês): aparece como previsto em Finanças */
  plannedFor: isoDate.nullable().optional(),
  description: z.string().max(2000).nullable().optional(),
  category: z.string().max(60).nullable().optional(),
  photo: z.string().max(2000).nullable().optional(),
  photos: z.array(z.string()).default([]),
  /** preço do cardápio: estimativa, nunca conta como gasto */
  price: money,
  notes: z.string().max(2000).nullable().optional(),
  status: z.enum(PLACE_ITEM_STATUSES).catch('quero'),
  triedOn: isoDate.nullable().optional(),
  /** quanto pagou no dia em que experimentou */
  pricePaid: money,
  rating: z.coerce.number().min(0).max(5).nullable().optional(),
  comments: z.string().max(4000).nullable().optional(),
  pros: z.string().max(2000).nullable().optional(),
  cons: z.string().max(2000).nullable().optional(),
  buyAgain: z.enum(YES_MAYBE_NO).nullable().optional(),
  recommend: z.enum(YES_MAYBE_NO).nullable().optional(),
  favorite: z.boolean().default(false),
  position: z.number().default(0),
})
export type PlaceItem = z.infer<typeof placeItemSchema>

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

/** Uma anotação de uma linha (listas de Pessoas, Viagens, Artistas…). */
const noteLine = z.object({ id: z.string().min(1).max(40), t: z.string().min(1).max(1000), at: isoDate.nullable().optional(), done: z.boolean().optional() })
export type NoteLine = z.infer<typeof noteLine>

/** Playlist: o link (Spotify, YouTube ou outro) e/ou as músicas dela, na ordem escolhida. */
export const musicLinkSchema = baseSchema.extend({
  name: z.string().min(1).max(120),
  url: z.string().max(2000).nullable().optional(),
  description: z.string().max(2000).nullable().optional(),
  cover: z.string().max(2000).nullable().optional(),
  /** as músicas da página Músicas, na ordem da playlist */
  trackIds: z.array(z.string().uuid()).max(500).default([]),
  moods: z.array(z.string().max(60)).max(30).default([]),
  favorite: z.boolean().default(false),
  position: z.number().default(0),
})
export type MusicLink = z.infer<typeof musicLinkSchema>

/** Álbum da página Música. */
export const musicAlbumSchema = baseSchema.extend({
  title: z.string().min(1).max(200),
  artist: z.string().max(200).nullable().optional(),
  year: z.number().int().min(1000).max(2200).nullable().optional(),
  cover: z.string().max(2000).nullable().optional(),
  url: z.string().max(2000).nullable().optional(),
  genreIds: z.array(z.string().uuid()).max(20).default([]),
  moods: z.array(z.string().max(60)).max(30).default([]),
  notes: z.string().max(4000).nullable().optional(),
  rating: z.number().min(0).max(5).nullable().optional(),
  favorite: z.boolean().default(false),
  position: z.number().default(0),
})
export type MusicAlbum = z.infer<typeof musicAlbumSchema>

/** Música da página Música. */
export const musicTrackSchema = baseSchema.extend({
  title: z.string().min(1).max(200),
  artist: z.string().max(200).nullable().optional(),
  albumId: z.string().uuid().nullable().optional(),
  url: z.string().max(2000).nullable().optional(),
  /** duração em segundos */
  durationSec: z.number().int().min(1).max(36000).nullable().optional(),
  lyrics: z.string().max(20000).nullable().optional(),
  genreIds: z.array(z.string().uuid()).max(20).default([]),
  moods: z.array(z.string().max(60)).max(30).default([]),
  notes: z.string().max(4000).nullable().optional(),
  rating: z.number().min(0).max(5).nullable().optional(),
  favorite: z.boolean().default(false),
  position: z.number().default(0),
})
export type MusicTrack = z.infer<typeof musicTrackSchema>

/** Uma banda, um cantor ou uma cantora (Ouvir › Artistas). As músicas e os álbuns vêm pelo nome escrito neles. */
export const musicArtistSchema = baseSchema.extend({
  name: z.string().min(1).max(200),
  kind: z.enum(['banda', 'cantora', 'cantor']).nullable().optional(),
  photo: z.string().max(2000).nullable().optional(),
  genreIds: z.array(z.string().uuid()).max(20).default([]),
  country: z.string().max(80).nullable().optional(),
  /** desde quando ela ouve, do jeito dela */
  since: z.string().max(80).nullable().optional(),
  url: z.string().max(2000).nullable().optional(),
  members: z.array(noteLine).default([]).catch([]),
  shows: z.array(noteLine).default([]).catch([]),
  notes: z.string().max(20000).nullable().optional(),
  rating: z.number().min(0).max(5).nullable().optional(),
  favorite: z.boolean().default(false),
  position: z.number().default(0),
})
export type MusicArtist = z.infer<typeof musicArtistSchema>

/* ---------- Gêneros ---------- */
export const MEDIA_KINDS = ['filme', 'serie', 'livro', 'musica'] as const
export type MediaKind = (typeof MEDIA_KINDS)[number]
export const MEDIA_KIND_LABELS: Record<MediaKind, string> = { filme: 'Filmes', serie: 'Séries', livro: 'Livros', musica: 'Músicas' }

/** Gênero (parentId vazio) ou subgênero. Os títulos e livros guardam os ids em genreIds. */
export const genreSchema = baseSchema.extend({
  parentId: z.string().uuid().nullable().optional(),
  name: z.string().min(1).max(120),
  appliesTo: z.array(z.enum(MEDIA_KINDS)).default(['filme', 'serie', 'livro']),
  description: z.string().max(4000).nullable().optional(),
  /** palavras da vibe (ex.: narrador não confiável) */
  vibe: z.array(z.string().max(60)).default([]),
  /** exemplos de títulos da vibe, mesmo os que ela ainda não viu */
  examples: z.string().max(4000).nullable().optional(),
  /** referências visuais (fotos) */
  refs: z.array(z.string()).default([]),
  favorite: z.boolean().default(false),
  position: z.number().default(0),
  /** cor do gênero (#rrggbb), usada nas etiquetas e filtros */
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).nullable().optional(),
  /** respostas das perguntas guiadas do gênero: id da pergunta → texto */
  answers: z.record(z.string(), z.string()).default({}),
  /** músicas e artistas que combinam com o gênero */
  music: z.array(z.string().max(200)).default([]),
  /** “Sobre”: texto longo dela (história, origem, características…) */
  about: z.string().max(20000).nullable().optional(),
  /** referências: links com nome (artigos, vídeos, listas…) */
  links: z.array(z.object({ label: z.string().max(80), url: z.string().max(2000) })).max(50).optional(),
})
export type Genre = z.infer<typeof genreSchema>

/* ---------- Filmes e Séries ---------- */
export const TITLE_KINDS = ['filme', 'serie'] as const
export type TitleKind = (typeof TITLE_KINDS)[number]
export const TITLE_STATUSES = ['quero', 'assistindo', 'finalizado', 'pausado', 'abandonado'] as const
export type TitleStatus = (typeof TITLE_STATUSES)[number]

/** Série de filmes (franquia): cada filme tem a sua review e a franquia tem a review geral. */
export const franchiseSchema = baseSchema.extend({
  name: z.string().min(1).max(200),
  notes: z.string().max(4000).nullable().optional(),
  favorite: z.boolean().optional(),
  position: z.number().default(0),
})
export type Franchise = z.infer<typeof franchiseSchema>

export const episodeSchema = z.object({
  id: z.string().min(1).max(40),
  number: z.number().int().min(0).max(5000),
  name: z.string().max(200).optional(),
  watched: z.boolean().default(false),
  watchedOn: isoDate.nullable().optional(),
})
export type Episode = z.infer<typeof episodeSchema>
export const seasonSchema = z.object({
  id: z.string().min(1).max(40),
  number: z.number().int().min(0).max(500),
  name: z.string().max(200).optional(),
  episodes: z.array(episodeSchema).default([]),
})
export type Season = z.infer<typeof seasonSchema>
export const characterSchema = z.object({
  id: z.string().min(1).max(40),
  name: z.string().max(200),
  photo: z.string().nullable().optional(),
  /** ex.: favorita, odiei amar */
  tag: z.string().max(60).optional(),
  note: z.string().max(2000).optional(),
})
export type Character = z.infer<typeof characterSchema>
export const songSchema = z.object({
  id: z.string().min(1).max(40),
  title: z.string().max(200),
  artist: z.string().max(200).optional(),
  /** onde toca (ex.: T1 E3, cena final) */
  where: z.string().max(200).optional(),
  url: z.string().max(2000).optional(),
})
export type Song = z.infer<typeof songSchema>
export const FAVORITE_KINDS = ['cena', 'frase', 'momento', 'outro'] as const
export const FAVORITE_KIND_LABELS: Record<(typeof FAVORITE_KINDS)[number], string> = { cena: 'Cena', frase: 'Frase', momento: 'Momento', outro: 'Outro' }
export const favoriteSchema = z.object({
  id: z.string().min(1).max(40),
  kind: z.enum(FAVORITE_KINDS).catch('outro'),
  text: z.string().max(2000),
  where: z.string().max(200).optional(),
})
export type Favorite = z.infer<typeof favoriteSchema>

export const watchEntrySchema = z.object({ id: z.string().min(1).max(40), date: isoDate, withWhom: z.string().max(200).nullable().optional(), note: z.string().max(2000).nullable().optional() })
export type WatchEntry = z.infer<typeof watchEntrySchema>

export const titleSchema = baseSchema.extend({
  kind: z.enum(TITLE_KINDS),
  title: z.string().min(1).max(300),
  originalTitle: z.string().max(300).nullable().optional(),
  year: z.number().int().min(1870).max(2200).nullable().optional(),
  genreIds: z.array(z.string().uuid()).default([]),
  platform: z.string().max(80).nullable().optional(),
  status: z.enum(TITLE_STATUSES),
  /** pôster: "midia:<caminho>", data URL (modo local) ou link */
  poster: z.string().nullable().optional(),
  synopsis: z.string().max(6000).nullable().optional(),
  creators: z.string().max(1000).nullable().optional(),
  castList: z.string().max(2000).nullable().optional(),
  minutes: z.number().int().min(0).max(1500).nullable().optional(),
  /** nota (0,5 a 5, meia estrela) */
  rating: z.number().min(0).max(5).nullable().optional(),
  startedOn: isoDate.nullable().optional(),
  finishedOn: isoDate.nullable().optional(),
  watchedWith: z.string().max(200).nullable().optional(),
  franchiseId: z.string().uuid().nullable().optional(),
  franchiseOrder: z.number().int().nullable().optional(),
  seasons: z.array(seasonSchema).default([]),
  characters: z.array(characterSchema).default([]),
  soundtrack: z.array(songSchema).default([]),
  favorites: z.array(favoriteSchema).default([]),
  favorite: z.boolean().optional(),
  /** vezes que viu: cada vez com data, com quem e um comentário */
  watchLog: z.array(watchEntrySchema).optional(),
  position: z.number().default(0),
})
export type Title = z.infer<typeof titleSchema>

/* ---------- Avaliações (escrita guiada) ---------- */
export const REVIEW_TARGETS = ['filme', 'serie', 'temporada', 'episodio', 'franquia', 'livro', 'lugar', 'saga', 'album', 'desejo', 'compra'] as const
export type ReviewTarget = (typeof REVIEW_TARGETS)[number]
export const REVIEW_LINK_KINDS = ['filme', 'serie', 'livro', 'lugar', 'hobby', 'playlist', 'album', 'musica', 'outro'] as const
export type ReviewLinkKind = (typeof REVIEW_LINK_KINDS)[number]
/** Uma ligação "me lembra": a um item do app (refId) ou só um nome/link (playlist, música…). */
export const reviewLinkSchema = z.object({
  id: z.string(),
  kind: z.enum(REVIEW_LINK_KINDS).catch('outro'),
  label: z.string().max(200),
  refId: z.string().nullable().optional(),
  /** o tipo da coisa no app (poema, meta, receita…), para abrir a página dela */
  refType: z.string().max(40).nullable().optional(),
  url: z.string().max(2000).nullable().optional(),
  /** a etapa/pergunta onde a ligação foi feita */
  questionId: z.string().max(120).nullable().optional(),
})
export type ReviewLink = z.infer<typeof reviewLinkSchema>

export const reviewSchema = baseSchema.extend({
  targetType: z.enum(REVIEW_TARGETS),
  /** o título, a franquia ou o livro (temporada e episódio apontam para a série) */
  targetId: z.string().uuid(),
  season: z.number().int().nullable().optional(),
  episode: z.number().int().nullable().optional(),
  status: z.enum(['rascunho', 'feita']),
  rating: z.number().min(0).max(5).nullable().optional(),
  feelings: z.array(z.string().max(60)).default([]),
  /** respostas: id da pergunta → texto. As perguntas criadas por ela usam a chave "q:<pergunta>". */
  answers: z.record(z.string(), z.string()).default({}),
  /** notas por aspecto (história, personagens…) */
  aspects: z.record(z.string(), z.number()).default({}),
  finishedOn: isoDate.nullable().optional(),
  /** "me lembra": ligações a outros itens (filme, série, livro, lugar, playlist, álbum, música) */
  links: z.array(reviewLinkSchema).default([]),
})
export type Review = z.infer<typeof reviewSchema>

/* ---------- Preferências (escolhas guardadas por chave: cores da Lua, perguntas próprias…) ---------- */
export const preferenceSchema = baseSchema.extend({
  key: z.string().min(1).max(80),
  data: z.record(z.string(), z.unknown()).default({}),
})
export type Preference = z.infer<typeof preferenceSchema>

/* ---------- Biblioteca ---------- */
export const BOOK_STATUSES = ['quero', 'lendo', 'lido', 'abandonado'] as const
export type BookStatus = (typeof BOOK_STATUSES)[number]
export const BOOK_FORMATS = ['bolso', 'padrao', 'grande', 'outro'] as const
export type BookSize = (typeof BOOK_FORMATS)[number]
export const BOOK_MEDIA = ['fisico', 'ebook', 'audio'] as const
export type BookMedia = (typeof BOOK_MEDIA)[number]
export const SHELF_POSES = ['em_pe', 'inclinado_dir', 'inclinado_esq', 'deitado'] as const
export type ShelfPose = (typeof SHELF_POSES)[number]
/** O visual da lombada na Estante (e o link da playlist do livro). */
export const bookSpineSchema = z.object({
  /** cor da lombada (#rrggbb); sem ela, vem da capa ou do nome */
  color: z.string().max(9).optional(),
  /** cor das letras */
  ink: z.string().max(9).optional(),
  /** letra do título (índice em SPINE_FONTS) */
  font: z.number().int().min(0).max(20).optional(),
  /** foto da lombada de verdade */
  photo: z.string().max(2000).nullable().optional(),
  /** link da playlist do livro */
  playlist: z.string().max(500).optional(),
})
export type BookSpine = z.infer<typeof bookSpineSchema>
export const bookQuoteSchema = z.object({ id: z.string().min(1).max(40), text: z.string().max(2000), page: z.string().max(20).optional(), note: z.string().max(1000).optional(), /** quem disse (personagem) */ who: z.string().max(120).optional(), /** quando foi guardada (Diário de leitura) */ date: isoDate.optional(), /** o registro de leitura de onde veio */ entryId: z.string().max(40).optional() })
export type BookQuote = z.infer<typeof bookQuoteSchema>
/** Diário de leitura: em que página parou naquele dia. */
export const BOOK_VERSIONS = ['fisico', 'digital', 'audio'] as const
export type BookVersion = (typeof BOOK_VERSIONS)[number]
export const BOOK_VERSION_LABELS: Record<BookVersion, string> = { fisico: 'Físico', digital: 'Digital', audio: 'Áudio' }
export const readingLogSchema = z.object({ id: z.string().min(1).max(40), date: isoDate, page: z.number().int().min(0).max(30000), note: z.string().max(1000).optional() })
export type ReadingLog = z.infer<typeof readingLogSchema>
export const bookSchema = baseSchema.extend({
  title: z.string().min(1).max(300),
  author: z.string().max(300).nullable().optional(),
  publisher: z.string().max(200).nullable().optional(),
  year: z.number().int().min(0).max(2200).nullable().optional(),
  isbn: z.string().max(20).nullable().optional(),
  pages: z.number().int().min(1).max(30000).nullable().optional(),
  /** tamanho do livro físico */
  format: z.enum(BOOK_FORMATS).nullable().optional(),
  widthCm: z.number().nullable().optional(),
  heightCm: z.number().nullable().optional(),
  thicknessCm: z.number().nullable().optional(),
  coverType: z.enum(['brochura', 'capa_dura']).nullable().optional(),
  /** capa: "midia:<caminho>", data URL (modo local) ou link */
  cover: z.string().nullable().optional(),
  spine: bookSpineSchema.default({}),
  genreIds: z.array(z.string().uuid()).default([]),
  status: z.enum(BOOK_STATUSES),
  currentPage: z.number().int().min(0).nullable().optional(),
  startedOn: isoDate.nullable().optional(),
  finishedOn: isoDate.nullable().optional(),
  rating: z.number().min(0).max(5).nullable().optional(),
  /** físico, e-book ou áudio */
  bookFormat: z.enum(BOOK_MEDIA).nullable().optional(),
  language: z.string().max(40).nullable().optional(),
  seriesName: z.string().max(200).nullable().optional(),
  seriesOrder: z.number().int().nullable().optional(),
  /** a saga do livro (a ordem fica em seriesOrder) */
  sagaId: z.string().uuid().nullable().optional(),
  /** links do livro (nome e endereço) */
  links: z.array(z.object({ label: z.string().max(80), url: z.string().max(2000) })).optional(),
  boughtAt: z.string().max(200).nullable().optional(),
  lentTo: z.string().max(200).nullable().optional(),
  shelfPose: z.enum(SHELF_POSES).default('em_pe'),
  /** deitado: o livro de baixo na pilha */
  stackOn: z.string().uuid().nullable().optional(),
  quotes: z.array(bookQuoteSchema).default([]),
  readingLog: z.array(readingLogSchema).default([]),
  /** onde ler e ouvir (opcionais) */
  audiobookUrl: z.string().max(2000).nullable().optional(),
  pdfUrl: z.string().max(2000).nullable().optional(),
  playlistUrl: z.string().max(2000).nullable().optional(),
  kindle: z.boolean().optional(),
  /** as versões que ela tem */
  versions: z.array(z.enum(BOOK_VERSIONS)).optional(),
  synopsis: z.string().max(6000).nullable().optional(),
  favorite: z.boolean().optional(),
  /** vezes que leu (releituras): data, com quem e comentário */
  readLog: z.array(watchEntrySchema).optional(),
  position: z.number().default(0),
})
export type Book = z.infer<typeof bookSchema>

/** Quem escreveu os livros (Biblioteca › Autores). Os livros vêm pelo nome escrito neles. */
export const bookAuthorSchema = baseSchema.extend({
  name: z.string().min(1).max(200),
  photo: z.string().max(2000).nullable().optional(),
  genreIds: z.array(z.string().uuid()).max(20).default([]),
  country: z.string().max(80).nullable().optional(),
  url: z.string().max(2000).nullable().optional(),
  notes: z.string().max(20000).nullable().optional(),
  rating: z.number().min(0).max(5).nullable().optional(),
  favorite: z.boolean().default(false),
  /** outros autores parecidos (ligação dos dois lados) */
  similarIds: z.array(z.string().uuid()).max(60).default([]),
  position: z.number().default(0),
})
export type BookAuthor = z.infer<typeof bookAuthorSchema>

/** Saga de livros: nome, autora, sinopse, links e anotações; a avaliação da saga fica em reviews (alvo "saga"). */
export const sagaSchema = baseSchema.extend({
  name: z.string().min(1).max(200),
  author: z.string().max(300).nullable().optional(),
  synopsis: z.string().max(6000).nullable().optional(),
  notes: z.string().max(4000).nullable().optional(),
  links: z.array(z.object({ label: z.string().max(80), url: z.string().max(2000) })).default([]),
  /** capa da saga (sem ela, usa a do 1º livro) */
  cover: z.string().max(2000).nullable().optional(),
  /** quantos livros a saga tem, mesmo os que ainda não estão na Biblioteca */
  totalBooks: z.number().int().min(1).max(200).nullable().optional(),
  favorite: z.boolean().default(false),
  position: z.number().default(0),
})
export type Saga = z.infer<typeof sagaSchema>

/** Enfeite da Estante (vaso, vela, cristais, planta ou foto dela). O registro "_estante" guarda a madeira. */
export const SHELF_ORNAMENTS = ['vaso', 'vela', 'cristais', 'planta', 'foto'] as const
export type ShelfOrnamentKind = (typeof SHELF_ORNAMENTS)[number]
export const shelfItemSchema = baseSchema.extend({
  kind: z.string().min(1).max(40),
  image: z.string().nullable().optional(),
  /** prateleira (0 = a de cima) */
  shelf: z.number().int().min(0).max(200).default(0),
  /** lugar na prateleira: 0 = começo, 1 = fim */
  position: z.number().default(0),
  /** tamanho: 1 = normal */
  size: z.number().min(0.2).max(4).default(1),
  data: z.record(z.string(), z.unknown()).default({}),
})
export type ShelfItem = z.infer<typeof shelfItemSchema>

/* ---------- Hobbies ---------- */
export const HOBBY_STATUSES = ['quero', 'praticando', 'pausado'] as const
export type HobbyStatus = (typeof HOBBY_STATUSES)[number]
/** Foto do que ela fez: a referência da imagem, a data e uma legenda. */
export const hobbyPhotoSchema = z.object({ id: z.string().min(1).max(40), ref: z.string().max(2000), date: isoDate.nullable().optional(), caption: z.string().max(300).optional() })
export type HobbyPhoto = z.infer<typeof hobbyPhotoSchema>
/** Um dia de prática no diário: tempo (minutos) e uma notinha. */
/** Um dia no diário do hobby: o que fez (note), o que aprendeu ou achou difícil, como se sentiu, a próxima coisa a tentar e uma foto. */
export const hobbyLogSchema = z.object({
  id: z.string().min(1).max(40),
  date: isoDate,
  minutes: z.number().int().min(0).max(1440).nullable().optional(),
  note: z.string().max(2000).optional(),
  learned: z.string().max(2000).optional(),
  feelings: z.array(z.string().max(40)).max(20).optional(),
  next: z.string().max(500).optional(),
  photo: z.string().max(2000).optional(),
})
export type HobbyLog = z.infer<typeof hobbyLogSchema>
/** Link para aprender (curso, vídeo…) ou a prática marcada no Calendário (`agenda`, com o id do compromisso). */
export const hobbyLinkSchema = z.object({ id: z.string().min(1).max(40), kind: z.enum(['aprender', 'agenda']).catch('aprender'), label: z.string().max(120).default(''), url: z.string().max(2000).default(''), eventId: z.string().uuid().nullable().optional() })
export type HobbyLink = z.infer<typeof hobbyLinkSchema>
export const hobbySchema = baseSchema.extend({
  name: z.string().min(1).max(120),
  category: z.string().max(80).nullable().optional(),
  pillar: pillarKey.nullable().optional(),
  status: z.enum(HOBBY_STATUSES),
  /** capa: "midia:<caminho>", data URL (modo local) ou link */
  cover: z.string().max(2000).nullable().optional(),
  /** ícone (GIF ou PNG enviado, ou link) e a cor do fundo dele */
  icon: z.string().max(2000).nullable().optional(),
  iconBg: z.string().regex(/^#[0-9a-fA-F]{6}$/).nullable().optional().catch(null),
  description: z.string().max(4000).nullable().optional(),
  materials: z.string().max(4000).nullable().optional(),
  links: z.array(hobbyLinkSchema).default([]),
  photos: z.array(hobbyPhotoSchema).default([]),
  journal: z.array(hobbyLogSchema).default([]),
  startedOn: isoDate.nullable().optional(),
  lastPracticed: isoDate.nullable().optional(),
  rating: z.number().min(0).max(5).nullable().optional(),
  favorite: z.boolean().optional(),
  position: z.number().default(0),
})
export type Hobby = z.infer<typeof hobbySchema>

/* ---------- Sorteio ---------- */
export const DRAW_TARGETS = ['filme', 'serie', 'livro', 'hobby', 'lugar', 'musica', 'album'] as const
export type DrawTarget = (typeof DRAW_TARGETS)[number]
export const drawSchema = baseSchema.extend({ targetType: z.enum(DRAW_TARGETS), targetId: z.string().uuid(), accepted: z.boolean().default(false) })
export type Draw = z.infer<typeof drawSchema>

/* ---------- Finanças (14/12) ---------- */
const finMoney = z.number().min(0).max(999_999_999_999)
export const FIN_FREQUENCIES = ['semanal', 'mensal', 'anual', 'personalizada'] as const
export type FinFrequency = (typeof FIN_FREQUENCIES)[number]
export const FIN_UNITS = ['dia', 'semana', 'mes', 'ano'] as const
export type FinUnit = (typeof FIN_UNITS)[number]
/** A série de uma conta fixa ou de uma entrada que se repete. Cada vencimento vira um registro próprio. */
export const finRecurrenceSchema = baseSchema.extend({
  kind: z.enum(['entrada', 'fixa']),
  name: z.string().min(1).max(200),
  amount: finMoney,
  category: z.string().max(60).nullable().optional(),
  frequency: z.enum(FIN_FREQUENCIES).default('mensal'),
  every: z.number().int().min(1).max(365).default(1),
  unit: z.enum(FIN_UNITS).default('mes'),
  startDate: isoDate,
  endDate: isoDate.nullable().optional(),
  paymentMethod: z.string().max(60).nullable().optional(),
  source: z.string().max(120).nullable().optional(),
  incomeType: z.string().max(60).nullable().optional(),
  notes: z.string().max(2000).nullable().optional(),
  active: z.boolean().default(true),
  generatedUntil: isoDate.nullable().optional(),
  position: z.number().default(0),
})
export type FinRecurrence = z.infer<typeof finRecurrenceSchema>
export const finIncomeSchema = baseSchema.extend({
  description: z.string().min(1).max(200),
  amount: finMoney,
  expectedDate: isoDate,
  receivedDate: isoDate.nullable().optional(),
  category: z.string().max(60).nullable().optional(),
  source: z.string().max(120).nullable().optional(),
  incomeType: z.string().max(60).nullable().optional(),
  status: z.enum(['previsto', 'recebido']).default('previsto'),
  recurrenceId: z.string().uuid().nullable().optional(),
  recurrenceDate: isoDate.nullable().optional(),
  notes: z.string().max(2000).nullable().optional(),
  favorite: z.boolean().optional(),
})
export type FinIncome = z.infer<typeof finIncomeSchema>
export const finBillSchema = baseSchema.extend({
  recurrenceId: z.string().uuid().nullable().optional(),
  recurrenceDate: isoDate.nullable().optional(),
  name: z.string().min(1).max(200),
  amount: finMoney,
  dueDate: isoDate,
  category: z.string().max(60).nullable().optional(),
  paymentMethod: z.string().max(60).nullable().optional(),
  status: z.enum(['pendente', 'paga']).default('pendente'),
  paidDate: isoDate.nullable().optional(),
  notes: z.string().max(2000).nullable().optional(),
  favorite: z.boolean().optional(),
  /** fatura de um cartão (AAAA-MM do vencimento): o valor é a soma das parcelas dela */
  cardId: z.string().uuid().nullable().optional(),
  invoice: z.string().max(7).nullable().optional(),
})
export type FinBill = z.infer<typeof finBillSchema>
export const finExpenseSchema = baseSchema.extend({
  description: z.string().min(1).max(200),
  amount: finMoney,
  date: isoDate,
  category: z.string().max(60).nullable().optional(),
  paymentMethod: z.string().max(60).nullable().optional(),
  notes: z.string().max(2000).nullable().optional(),
  /** foto do comprovante: "midia:<caminho>" ou data URL (modo local) */
  receipt: z.string().max(2000).nullable().optional(),
  favorite: z.boolean().optional(),
  /** a viagem deste gasto e a parte dela (Hospedagem, Comida…): o mesmo gasto aparece nos dois lugares */
  tripId: z.string().uuid().nullable().optional(),
  tripCat: z.string().max(60).nullable().optional(),
  /** compra no cartão: uma linha por parcela, todas com o mesmo purchaseId. Só sai do saldo quando a fatura é paga */
  cardId: z.string().uuid().nullable().optional(),
  purchaseId: z.string().uuid().nullable().optional(),
  parcel: z.number().int().min(1).max(60).nullable().optional(),
  parcels: z.number().int().min(1).max(60).nullable().optional(),
  invoice: z.string().max(7).nullable().optional(),
})
export type FinExpense = z.infer<typeof finExpenseSchema>
/** Cartão de crédito: só o apelido e os dias. O número nunca é guardado. */
export const finCardSchema = baseSchema.extend({
  name: z.string().min(1).max(60),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  closingDay: z.number().int().min(1).max(31),
  dueDay: z.number().int().min(1).max(31),
  notes: z.string().max(2000).nullable().optional(),
  archived: z.boolean().default(false),
  position: z.number().default(0),
})
export type FinCard = z.infer<typeof finCardSchema>
export const finAttachmentSchema = z.object({ id: z.string().min(1).max(40), label: z.string().max(120).default(''), url: z.string().max(2000).default('') })
export type FinAttachment = z.infer<typeof finAttachmentSchema>
export const finInvestmentSchema = baseSchema.extend({
  name: z.string().min(1).max(200),
  category: z.string().max(60).nullable().optional(),
  institution: z.string().max(120).nullable().optional(),
  rate: z.string().max(120).nullable().optional(),
  notes: z.string().max(4000).nullable().optional(),
  attachments: z.array(finAttachmentSchema).default([]),
  archived: z.boolean().default(false),
  favorite: z.boolean().optional(),
  position: z.number().default(0),
})
export type FinInvestment = z.infer<typeof finInvestmentSchema>
export const FIN_INVEST_MOVES = ['aporte', 'resgate', 'valor'] as const
export type FinInvestMoveKind = (typeof FIN_INVEST_MOVES)[number]
export const finInvestmentMoveSchema = baseSchema.extend({
  investmentId: z.string().uuid(),
  kind: z.enum(FIN_INVEST_MOVES),
  date: isoDate,
  amount: finMoney,
  quantity: z.number().min(0).nullable().optional(),
  notes: z.string().max(2000).nullable().optional(),
})
export type FinInvestmentMove = z.infer<typeof finInvestmentMoveSchema>
export const finReserveSchema = baseSchema.extend({
  name: z.string().min(1).max(200),
  goalMode: z.enum(['manual', 'meses']).default('manual'),
  goalAmount: finMoney.nullable().optional(),
  months: z.number().int().min(1).max(60).nullable().optional(),
  essentialCategories: z.array(z.string().max(60)).default([]),
  initialAmount: finMoney.default(0),
  location: z.string().max(200).nullable().optional(),
  startDate: isoDate.nullable().optional(),
  notes: z.string().max(2000).nullable().optional(),
  position: z.number().default(0),
})
export type FinReserve = z.infer<typeof finReserveSchema>
export const FIN_RESERVE_MOVES = ['deposito', 'retirada', 'ajuste'] as const
export type FinReserveMoveKind = (typeof FIN_RESERVE_MOVES)[number]
export const finReserveMoveSchema = baseSchema.extend({
  reserveId: z.string().uuid(),
  kind: z.enum(FIN_RESERVE_MOVES),
  date: isoDate,
  /** depósito e retirada são positivos; o ajuste pode ser negativo */
  amount: z.number().min(-999_999_999_999).max(999_999_999_999),
  description: z.string().max(200).nullable().optional(),
  notes: z.string().max(2000).nullable().optional(),
})
export type FinReserveMove = z.infer<typeof finReserveMoveSchema>

/* ---------- Palavras › Caderno de Poemas ---------- */
/** Aparência da folha do poema (tudo opcional: o que faltar vem do padrão dela ou do app). */
export const poemStyleSchema = z.object({
  font: z.string().max(40).optional(),
  size: z.number().min(12).max(40).optional(),
  color: z.string().max(40).optional(),
  paper: z.string().max(40).optional(),
  width: z.enum(['estreita', 'media', 'larga']).optional(),
  align: z.enum(['left', 'center', 'right']).optional(),
  lineHeight: z.number().min(1).max(3).optional(),
  stanzaGap: z.enum(['pequeno', 'medio', 'grande']).optional(),
})
export type PoemStyle = z.infer<typeof poemStyleSchema>
/** Capa do poema ou da coleção (separada do texto). */
export const poemCoverSchema = z.object({
  kind: z.enum(['cor', 'foto']),
  bg: z.string().max(40).optional(),
  /** foto: "midia:<caminho>" ou data URL (modo local) */
  image: z.string().max(3_000_000).nullable().optional(),
  title: z.string().max(200).nullable().optional(),
  subtitle: z.string().max(300).nullable().optional(),
  titleFont: z.string().max(40).optional(),
  textFont: z.string().max(40).optional(),
  ink: z.string().max(40).optional(),
  place: z.enum(['topo', 'meio', 'baixo']).optional(),
  align: z.enum(['left', 'center', 'right']).optional(),
  ornament: z.enum(['nenhum', 'ramo', 'moldura', 'filete', 'estrelas']).optional(),
  /** escurecer a foto para o texto aparecer (0 a 0,8) */
  shade: z.number().min(0).max(0.8).optional(),
})
export type PoemCover = z.infer<typeof poemCoverSchema>
export const POEM_REF_KINDS = ['musica', 'filme', 'serie', 'livro', 'outro'] as const
export type PoemRefKind = (typeof POEM_REF_KINDS)[number]
export const poemRefSchema = z.object({
  id: z.string().max(40),
  kind: z.enum(POEM_REF_KINDS),
  title: z.string().min(1).max(300),
  info: z.string().max(1000).nullable().optional(),
  url: z.string().max(2000).nullable().optional(),
})
export type PoemRef = z.infer<typeof poemRefSchema>
export const poemSchema = baseSchema.extend({
  title: z.string().max(300).nullable().optional(),
  body: z.string().max(200000).default(''),
  status: z.enum(['rascunho', 'pronto']).default('rascunho'),
  category: z.string().max(60).nullable().optional(),
  tags: z.array(z.string().max(60)).max(30).default([]),
  favorite: z.boolean().default(false),
  archived: z.boolean().default(false),
  style: poemStyleSchema.default({}),
  cover: poemCoverSchema.nullable().optional(),
  refs: z.array(poemRefSchema).max(30).default([]),
  /** os versos favoritos, pelo texto do verso */
  favLines: z.array(z.string().max(2000)).max(300).default([]),
  /** Minha leitura: as respostas dela, separadas do poema */
  reading: z.record(z.string(), z.string().max(5000)).default({}),
  caret: z.number().int().min(0).nullable().optional(),
  editedAt: z.string(),
  position: z.number().default(0),
})
export type Poem = z.infer<typeof poemSchema>
export const poemVersionSchema = baseSchema.extend({
  poemId: z.string().uuid(),
  number: z.number().int().min(1).max(100000),
  title: z.string().max(300).nullable().optional(),
  body: z.string().max(200000).default(''),
  note: z.string().max(1000).nullable().optional(),
})
export type PoemVersion = z.infer<typeof poemVersionSchema>
export const poemCollectionSchema = baseSchema.extend({
  name: z.string().min(1).max(200),
  description: z.string().max(4000).nullable().optional(),
  color: z.string().max(40).nullable().optional(),
  cover: poemCoverSchema.nullable().optional(),
  poemIds: z.array(z.string().uuid()).max(2000).default([]),
  status: z.enum(['andamento', 'concluida']).default('andamento'),
  dedication: z.string().max(2000).nullable().optional(),
  opening: z.string().max(20000).nullable().optional(),
  closing: z.string().max(20000).nullable().optional(),
  favorite: z.boolean().default(false),
  position: z.number().default(0),
})
export type PoemCollection = z.infer<typeof poemCollectionSchema>
export const FRAGMENT_STATUSES = ['guardado', 'desenvolvimento', 'transformado'] as const
export type FragmentStatus = (typeof FRAGMENT_STATUSES)[number]
export const FRAGMENT_STATUS_LABELS: Record<FragmentStatus, string> = { guardado: 'Guardado', desenvolvimento: 'Em desenvolvimento', transformado: 'Transformado' }
export const poemFragmentSchema = baseSchema.extend({
  text: z.string().min(1).max(5000),
  status: z.enum(FRAGMENT_STATUSES).default('guardado'),
  tags: z.array(z.string().max(60)).max(30).default([]),
  favorite: z.boolean().default(false),
  poemId: z.string().uuid().nullable().optional(),
  position: z.number().default(0),
})
export type PoemFragment = z.infer<typeof poemFragmentSchema>

/* ---------- Diário terapêutico (14/12) ---------- */
export const THERAPY_JOURNEY_STATUSES = ['andamento', 'pausada', 'concluida'] as const
export const therapyJourneySchema = baseSchema.extend({
  journey: z.string().min(1).max(60),
  status: z.enum(THERAPY_JOURNEY_STATUSES).default('andamento'),
  startedAt: z.string(),
  completedAt: z.string().nullable().optional(),
  lastChapter: z.number().int().min(0).max(100).nullable().optional(),
  lastStep: z.number().int().min(0).max(20).nullable().optional(),
  lastAt: z.string().nullable().optional(),
})
export type TherapyJourney = z.infer<typeof therapyJourneySchema>
/** Uma resposta guardada junto com o texto da pergunta (se o texto editorial mudar, a resposta continua com a pergunta de quando foi escrita). */
export const therapyAnswerSchema = z.object({ q: z.string().max(4000), a: z.string().max(100000), at: z.string().optional() })
export type TherapyAnswer = z.infer<typeof therapyAnswerSchema>
export const therapySessionSchema = baseSchema.extend({
  journey: z.string().min(1).max(60),
  chapter: z.number().int().min(0).max(100),
  round: z.number().int().min(1).max(1000).default(1),
  status: z.enum(['andamento', 'concluida']).default('andamento'),
  step: z.number().int().min(0).max(20).default(0),
  answers: z.record(z.string(), therapyAnswerSchema).default({}),
  lastAt: z.string(),
  completedAt: z.string().nullable().optional(),
})
export type TherapySession = z.infer<typeof therapySessionSchema>
export const THERAPY_ENTRY_KINDS = ['emocao', 'reflexao', 'descoberta', 'revisao', 'gatilho', 'padrao', 'estrategia', 'inventario'] as const
export type TherapyEntryKind = (typeof THERAPY_ENTRY_KINDS)[number]
export const therapyEntrySchema = baseSchema.extend({
  kind: z.enum(THERAPY_ENTRY_KINDS),
  at: z.string(),
  day: isoDate.nullable().optional(),
  title: z.string().max(300).nullable().optional(),
  body: z.string().max(100000).default(''),
  data: z.record(z.string(), z.unknown()).default({}),
  tags: z.array(z.string().max(60)).max(30).default([]),
  favorite: z.boolean().default(false),
  position: z.number().default(0),
})
export type TherapyEntry = z.infer<typeof therapyEntrySchema>

/* ---------- Beleza (14/12) ---------- */
export const beautyAreaSchema = baseSchema.extend({
  name: z.string().min(1).max(80),
  icon: z.string().max(40).nullable().optional(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).nullable().optional(),
  position: z.number().default(0),
})
export type BeautyArea = z.infer<typeof beautyAreaSchema>

export const BEAUTY_PRODUCT_STATUSES = ['quero', 'em_uso', 'pausado', 'finalizado', 'descartado'] as const
export type BeautyProductStatus = (typeof BEAUTY_PRODUCT_STATUSES)[number]
export const BEAUTY_PRODUCT_STATUS_LABELS: Record<BeautyProductStatus, string> = { quero: 'Quero comprar', em_uso: 'Em uso', pausado: 'Pausado', finalizado: 'Finalizado', descartado: 'Descartado' }

export const beautyProductSchema = baseSchema.extend({
  areaId: z.string().uuid().nullable().optional(),
  name: z.string().min(1).max(200),
  brand: z.string().max(120).nullable().optional(),
  category: z.string().max(80).nullable().optional(),
  photo: z.string().max(2000).nullable().optional(),
  price: z.number().min(0).nullable().optional(),
  store: z.string().max(120).nullable().optional(),
  url: z.string().max(2000).nullable().optional(),
  size: z.string().max(60).nullable().optional(),
  status: z.enum(BEAUTY_PRODUCT_STATUSES).catch('em_uso'),
  /** "rende X usos" (opcional, dito por ela) */
  yieldUses: z.number().int().min(1).max(100000).nullable().optional(),
  rating: z.number().int().min(1).max(5).nullable().optional(),
  notes: z.string().max(4000).nullable().optional(),
  favorite: z.boolean().default(false),
  position: z.number().default(0),
})
export type BeautyProduct = z.infer<typeof beautyProductSchema>

/** Um passo do cuidado: o produto vem de Produtos (por id), com a quantidade/jeito de aplicar. */
export const beautyCareStepSchema = z.object({
  id: z.string().min(1).max(40),
  title: z.string().max(300).default(''),
  productId: z.string().uuid().nullable().optional(),
  amount: z.string().max(120).nullable().optional(),
})
export type BeautyCareStep = z.infer<typeof beautyCareStepSchema>

export const beautyCareSchema = baseSchema.extend({
  areaId: z.string().uuid().nullable().optional(),
  title: z.string().min(1).max(200),
  category: z.string().max(80).nullable().optional(),
  description: z.string().max(4000).nullable().optional(),
  steps: z.array(beautyCareStepSchema).default([]),
  /** produtos usados fora dos passos */
  productIds: z.array(z.string().uuid()).default([]),
  /** frequência recomendada (texto livre: "1 vez na semana") */
  frequency: z.string().max(120).nullable().optional(),
  minutes: z.number().int().min(0).max(1440).nullable().optional(),
  /** quantidade e observações de aplicação */
  application: z.string().max(2000).nullable().optional(),
  photos: z.array(z.string().max(2000)).default([]),
  notes: z.string().max(4000).nullable().optional(),
  favorite: z.boolean().default(false),
  position: z.number().default(0),
})
export type BeautyCare = z.infer<typeof beautyCareSchema>

export const beautyCareLogSchema = baseSchema.extend({
  careId: z.string().uuid(),
  date: isoDate,
  note: z.string().max(4000).nullable().optional(),
  rating: z.number().int().min(1).max(5).nullable().optional(),
  photos: z.array(z.string().max(2000)).default([]),
})
export type BeautyCareLog = z.infer<typeof beautyCareLogSchema>

export const beautyPackSchema = baseSchema.extend({
  productId: z.string().uuid(),
  price: z.number().min(0).nullable().optional(),
  boughtOn: isoDate.nullable().optional(),
  store: z.string().max(120).nullable().optional(),
  size: z.string().max(60).nullable().optional(),
  openedOn: isoDate.nullable().optional(),
  finishedOn: isoDate.nullable().optional(),
  notes: z.string().max(2000).nullable().optional(),
  /** a compra lançada em Finanças (Despesas variáveis) */
  expenseId: z.string().uuid().nullable().optional(),
})
export type BeautyPack = z.infer<typeof beautyPackSchema>

export const beautyUseSchema = baseSchema.extend({
  productId: z.string().uuid(),
  packId: z.string().uuid().nullable().optional(),
  date: isoDate,
  careId: z.string().uuid().nullable().optional(),
  routineBlockId: z.string().uuid().nullable().optional(),
  note: z.string().max(1000).nullable().optional(),
})
export type BeautyUse = z.infer<typeof beautyUseSchema>

/** Tarefa de beleza que se repete (como o Catálogo da Casa): na rotina vira uma atividade ligada a ela. */
export const beautyTaskSchema = baseSchema.extend({
  /** a área (mesmo nome de campo do cômodo na Casa, para usar as mesmas telas) */
  roomId: z.string().uuid().nullable().optional(),
  careId: z.string().uuid().nullable().optional(),
  title: z.string().min(1).max(200),
  frequency: z.enum(ROUTINE_FREQUENCIES),
  weekdays: z.array(z.number().int().min(0).max(6)).default([]),
  monthDays: z.array(z.number().int().min(1).max(31)).default([]),
  timeOfDay: hhmm.nullable().optional(),
  period: z.enum(DAY_PERIODS).nullable().optional(),
  minutes: z.number().int().min(0).max(1440).nullable().optional(),
  priority: z.enum(TASK_PRIORITIES).nullable().optional(),
  description: z.string().max(4000).nullable().optional(),
  notes: z.string().max(4000).nullable().optional(),
  timesPerDay: z.number().int().min(1).max(12).optional(),
  /** quantas vezes na semana ou no mês (os dias ela escolhe em Montar a rotina) */
  perPeriod: z.number().int().min(1).max(31).nullable().optional(),
  /** os produtos usados (de Produtos, por id): cada check conta 1 uso de cada um */
  productIds: z.array(z.string().uuid()).default([]),
  /** passo a passo; cada passo pode ter um produto e a quantidade */
  steps: z.array(beautyCareStepSchema).default([]),
  position: z.number().default(0),
})
export type BeautyTask = z.infer<typeof beautyTaskSchema>

/* ---------- Minha identidade visual (15/12) ---------- */
const strArr = (n: number, len = 120) => z.array(z.string().max(len)).max(n).default([])

export const visualCategorySchema = baseSchema.extend({
  name: z.string().min(1).max(80),
  description: z.string().max(2000).nullable().optional(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).nullable().optional(),
  kind: z.enum(['universo', 'arquivo']).catch('universo'),
  favorite: z.boolean().default(false),
  archived: z.boolean().default(false),
  position: z.number().default(0),
})
export type VisualCategory = z.infer<typeof visualCategorySchema>

/** Uma referência do Arquivo visual: a imagem fica guardada uma vez só; categorias e painéis só apontam para ela. */
export const visualRefSchema = baseSchema.extend({
  image: z.string().max(2000000).nullable().optional(),
  title: z.string().min(1).max(200),
  description: z.string().max(4000).nullable().optional(),
  sourceUrl: z.string().max(2000).nullable().optional(),
  categoryIds: z.array(z.string().uuid()).max(100).default([]),
  styleKeys: strArr(40, 80),
  tags: strArr(40, 60),
  colors: strArr(12, 7),
  date: isoDate.nullable().optional(),
  favorite: z.boolean().default(false),
  archived: z.boolean().default(false),
  position: z.number().default(0),
})
export type VisualRef = z.infer<typeof visualRefSchema>

export const PALETTE_ROLES = ['principal', 'complementar', 'apoio', 'destaque'] as const
export type PaletteRole = (typeof PALETTE_ROLES)[number]
export const PALETTE_ROLE_LABELS: Record<PaletteRole, string> = { principal: 'Principal', complementar: 'Complementar', apoio: 'Apoio', destaque: 'Destaque' }
export const visualColorSchema = z.object({
  id: z.string().min(1).max(40),
  hex: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  name: z.string().max(60).nullable().optional(),
  role: z.enum(PALETTE_ROLES).catch('apoio'),
  note: z.string().max(400).nullable().optional(),
})
export type VisualColor = z.infer<typeof visualColorSchema>
export const visualPaletteSchema = baseSchema.extend({
  name: z.string().min(1).max(120),
  colors: z.array(visualColorSchema).max(40).default([]),
  notes: z.string().max(4000).nullable().optional(),
  tags: strArr(30, 60),
  favorite: z.boolean().default(false),
  archived: z.boolean().default(false),
  position: z.number().default(0),
})
export type VisualPalette = z.infer<typeof visualPaletteSchema>

/** Uma parte da combinação do Laboratório (roupa, sapato, bolsa…): cor, o que é e, se quiser, uma referência do Arquivo. */
export const lookPartSchema = z.object({
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).nullable().optional(),
  label: z.string().max(120).nullable().optional(),
  refId: z.string().uuid().nullable().optional(),
  texture: z.string().max(40).nullable().optional(),
})
export type LookPart = z.infer<typeof lookPartSchema>
export const visualLookSchema = baseSchema.extend({
  name: z.string().min(1).max(120),
  parts: z.record(z.string(), lookPartSchema).default({}),
  baseId: z.string().uuid().nullable().optional(),
  notes: z.string().max(4000).nullable().optional(),
  tags: strArr(30, 60),
  favorite: z.boolean().default(false),
  archived: z.boolean().default(false),
  position: z.number().default(0),
})
export type VisualLook = z.infer<typeof visualLookSchema>

export const PANEL_STATUSES = ['rascunho', 'andamento', 'pronto'] as const
export type PanelStatus = (typeof PANEL_STATUSES)[number]
export const PANEL_STATUS_LABELS: Record<PanelStatus, string> = { rascunho: 'Rascunho', andamento: 'Em andamento', pronto: 'Pronto' }
/** Um elemento do painel. A ordem na lista é a ordem das camadas (o último fica na frente). */
export const panelElementSchema = z.object({
  id: z.string().min(1).max(40),
  type: z.enum(['image', 'text', 'color', 'shape', 'texture', 'look']),
  x: z.number(),
  y: z.number(),
  w: z.number(),
  h: z.number(),
  rot: z.number().optional(),
  opacity: z.number().min(0).max(1).optional(),
  /** imagem: a referência do Arquivo; corte = zoom e posição (0 a 1) */
  refId: z.string().uuid().nullable().optional(),
  zoom: z.number().optional(),
  cx: z.number().optional(),
  cy: z.number().optional(),
  /** texto */
  text: z.string().max(2000).optional(),
  font: z.string().max(40).optional(),
  size: z.number().optional(),
  bold: z.boolean().optional(),
  italic: z.boolean().optional(),
  align: z.enum(['left', 'center', 'right']).optional(),
  /** cor do texto, da forma ou da amostra */
  color: z.string().max(9).optional(),
  /** forma: retângulo, círculo, arco, pílula */
  shape: z.enum(['rect', 'circle', 'arch', 'pill', 'line']).optional(),
  radius: z.number().optional(),
  /** textura desenhada pelo app */
  texture: z.string().max(40).optional(),
  /** combinação do Laboratório */
  lookId: z.string().uuid().nullable().optional(),
  label: z.string().max(120).optional(),
  locked: z.boolean().optional(),
})
export type PanelElement = z.infer<typeof panelElementSchema>
export const visualPanelSchema = baseSchema.extend({
  name: z.string().min(1).max(160),
  description: z.string().max(4000).nullable().optional(),
  template: z.string().max(40).nullable().optional(),
  status: z.enum(PANEL_STATUSES).catch('rascunho'),
  background: z.string().max(40).nullable().optional(),
  width: z.number().int().min(200).max(6000).default(1200),
  height: z.number().int().min(200).max(6000).default(900),
  elements: z.array(panelElementSchema).default([]),
  tags: strArr(30, 60),
  favorite: z.boolean().default(false),
  archived: z.boolean().default(false),
  position: z.number().default(0),
})
export type VisualPanel = z.infer<typeof visualPanelSchema>
export const visualPanelVersionSchema = baseSchema.extend({
  panelId: z.string().uuid(),
  note: z.string().max(400).nullable().optional(),
  background: z.string().max(40).nullable().optional(),
  elements: z.array(panelElementSchema).default([]),
})
export type VisualPanelVersion = z.infer<typeof visualPanelVersionSchema>

export const visualAnswerSchema = baseSchema.extend({
  stage: z.string().min(1).max(60),
  question: z.string().min(1).max(80),
  choice: z.string().max(200).nullable().optional(),
  choices: strArr(40, 200),
  text: z.string().max(8000).nullable().optional(),
  data: z.record(z.string(), z.unknown()).default({}),
})
export type VisualAnswer = z.infer<typeof visualAnswerSchema>

export const TRAIT_SIDES = ['perfil', 'atual', 'desejado'] as const
export type TraitSide = (typeof TRAIT_SIDES)[number]
export const visualTraitSchema = baseSchema.extend({
  side: z.enum(TRAIT_SIDES).catch('perfil'),
  topic: z.string().min(1).max(60),
  text: z.string().min(1).max(2000),
  status: z.enum(['hipotese', 'aceita', 'recusada']).catch('aceita'),
  source: z.string().max(120).nullable().optional(),
  image: z.string().max(2000000).nullable().optional(),
  position: z.number().default(0),
})
export type VisualTrait = z.infer<typeof visualTraitSchema>

export const LIBRARY_MARKS = ['gostei', 'nao_gostei', 'explorar'] as const
export type LibraryMark = (typeof LIBRARY_MARKS)[number]
export const LIBRARY_MARK_LABELS: Record<LibraryMark, string> = { gostei: 'Gostei', nao_gostei: 'Não gostei', explorar: 'Quero explorar' }
export const visualLibrarySchema = baseSchema.extend({
  kind: z.enum(['estilo', 'termo']),
  builtinKey: z.string().max(60).nullable().optional(),
  name: z.string().min(1).max(120),
  description: z.string().max(4000).nullable().optional(),
  data: z.record(z.string(), z.unknown()).default({}),
  mark: z.enum(LIBRARY_MARKS).nullable().optional(),
  notes: z.string().max(4000).nullable().optional(),
  tags: strArr(30, 60),
  favorite: z.boolean().default(false),
  archived: z.boolean().default(false),
  position: z.number().default(0),
})
export type VisualLibraryEntry = z.infer<typeof visualLibrarySchema>

export const visualSnapshotSchema = baseSchema.extend({
  title: z.string().min(1).max(160),
  date: isoDate,
  note: z.string().max(8000).nullable().optional(),
  data: z.record(z.string(), z.unknown()).default({}),
  favorite: z.boolean().default(false),
})
export type VisualSnapshot = z.infer<typeof visualSnapshotSchema>

/* ---------- Guarda-roupa (Beleza › Guarda-roupa) ---------- */
export const WARDROBE_OPTION_KINDS = ['categoria', 'estado', 'cor', 'estampa', 'estilo', 'ocasiao', 'clima', 'etiqueta', 'material', 'estacao', 'local', 'campo'] as const
export type WardrobeOptionKind = (typeof WARDROBE_OPTION_KINDS)[number]
export const wardrobeOptionSchema = baseSchema.extend({
  kind: z.enum(WARDROBE_OPTION_KINDS),
  /** a sugerida do app que esta linha muda; vazio = criada por ela */
  builtinKey: z.string().max(60).nullable().optional(),
  name: z.string().min(1).max(80),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).nullable().optional(),
  parent: z.string().max(60).nullable().optional(),
  hidden: z.boolean().default(false),
  data: z.record(z.string(), z.unknown()).default({}),
  position: z.number().default(0),
})
export type WardrobeOption = z.infer<typeof wardrobeOptionSchema>

export const wardrobeItemSchema = baseSchema.extend({
  name: z.string().max(120).default(''),
  photos: strArr(12, 3000000),
  category: z.string().max(60).nullable().optional(),
  subcategory: z.string().max(60).nullable().optional(),
  kind: z.string().max(80).nullable().optional(),
  colors: strArr(20, 60),
  patterns: strArr(20, 60),
  size: z.string().max(40).nullable().optional(),
  brand: z.string().max(80).nullable().optional(),
  materials: strArr(20, 60),
  seasons: strArr(10, 60),
  styles: strArr(20, 60),
  occasions: strArr(20, 60),
  climates: strArr(10, 60),
  tags: strArr(40, 60),
  notes: z.string().max(4000).nullable().optional(),
  acquiredOn: isoDate.nullable().optional(),
  price: z.number().nullable().optional(),
  store: z.string().max(120).nullable().optional(),
  location: z.string().max(60).nullable().optional(),
  care: z.string().max(2000).nullable().optional(),
  fit: z.string().max(2000).nullable().optional(),
  comfort: z.number().int().min(1).max(5).nullable().optional(),
  custom: z.record(z.string(), z.unknown()).default({}),
  status: z.string().max(60).nullable().optional(),
  incomplete: z.boolean().default(false),
  favorite: z.boolean().default(false),
  archived: z.boolean().default(false),
  position: z.number().default(0),
})
export type WardrobeItem = z.infer<typeof wardrobeItemSchema>

/** Um elemento do look no editor: a foto e o nome da peça ficam guardados (o look antigo não se perde se a peça sair). */
export const lookElementSchema = z.object({
  id: z.string().min(1).max(40),
  itemId: z.string().max(40).nullable().optional(),
  photo: z.string().max(3000000).nullable().optional(),
  label: z.string().max(120).optional(),
  x: z.number(),
  y: z.number(),
  w: z.number(),
  h: z.number(),
  rot: z.number().optional(),
})
export type LookElement = z.infer<typeof lookElementSchema>
export const wardrobeLookSchema = baseSchema.extend({
  name: z.string().min(1).max(120),
  elements: z.array(lookElementSchema).default([]),
  itemIds: z.array(z.string()).max(60).default([]),
  occasions: strArr(20, 60),
  styles: strArr(20, 60),
  seasons: strArr(10, 60),
  climates: strArr(10, 60),
  notes: z.string().max(4000).nullable().optional(),
  baseId: z.string().uuid().nullable().optional(),
  favorite: z.boolean().default(false),
  archived: z.boolean().default(false),
  position: z.number().default(0),
})
export type WardrobeLook = z.infer<typeof wardrobeLookSchema>

export const wardrobePlanSchema = baseSchema.extend({
  date: isoDate,
  lookId: z.string().uuid().nullable().optional(),
  period: z.string().max(40).nullable().optional(),
  purpose: z.string().max(60).nullable().optional(),
  status: z.enum(['planejado', 'usado']).catch('planejado'),
  notes: z.string().max(2000).nullable().optional(),
  position: z.number().default(0),
})
export type WardrobePlan = z.infer<typeof wardrobePlanSchema>

export const wardrobeWearSchema = baseSchema.extend({
  itemId: z.string().uuid(),
  date: isoDate,
  lookId: z.string().uuid().nullable().optional(),
  planId: z.string().uuid().nullable().optional(),
  source: z.enum(['manual', 'calendario']).catch('manual'),
})
export type WardrobeWear = z.infer<typeof wardrobeWearSchema>

/* ---------- Saúde (Médicos, Treinos e Progresso) ---------- */
export const HEALTH_ITEM_KINDS = ['consulta', 'exame', 'procedimento', 'retorno'] as const
export type HealthItemKind = (typeof HEALTH_ITEM_KINDS)[number]
export const HEALTH_STATUSES = ['preciso_pesquisar', 'pesquisando', 'preciso_agendar', 'agendado', 'realizado', 'aguardando_retorno', 'cancelado'] as const
export type HealthStatus = (typeof HEALTH_STATUSES)[number]

export const healthSpecialtySchema = baseSchema.extend({
  /** a sugerida do app que esta linha muda; vazio = criada por ela */
  builtinKey: z.string().max(60).nullable().optional(),
  name: z.string().min(1).max(80),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).nullable().optional(),
  icon: z.string().max(40).nullable().optional(),
  hidden: z.boolean().default(false),
  position: z.number().default(0),
})
export type HealthSpecialty = z.infer<typeof healthSpecialtySchema>

export const healthProSchema = baseSchema.extend({
  name: z.string().min(1).max(160),
  specialty: z.string().max(60).nullable().optional(),
  kind: z.enum(['profissional', 'clinica']).catch('profissional'),
  address: z.string().max(400).nullable().optional(),
  phone: z.string().max(120).nullable().optional(),
  link: z.string().max(1000).nullable().optional(),
  email: z.string().max(200).nullable().optional(),
  whatsapp: z.string().max(60).nullable().optional(),
  register: z.string().max(80).nullable().optional(),
  hours: z.string().max(400).nullable().optional(),
  coverage: z.enum(['convenio', 'particular', 'ambos']).nullable().optional(),
  planName: z.string().max(120).nullable().optional(),
  price: z.number().nullable().optional(),
  rating: z.number().int().min(1).max(5).nullable().optional(),
  notes: z.string().max(4000).nullable().optional(),
  files: strArr(30, 3000000),
  favorite: z.boolean().default(false),
  position: z.number().default(0),
})
export type HealthPro = z.infer<typeof healthProSchema>

export const healthItemSchema = baseSchema.extend({
  kind: z.enum(HEALTH_ITEM_KINDS).catch('consulta'),
  name: z.string().min(1).max(200),
  description: z.string().max(4000).nullable().optional(),
  reason: z.string().max(4000).nullable().optional(),
  prep: z.string().max(4000).nullable().optional(),
  result: z.string().max(8000).nullable().optional(),
  specialty: z.string().max(60).nullable().optional(),
  proId: z.string().uuid().nullable().optional(),
  coverage: z.enum(['convenio', 'particular']).nullable().optional(),
  returnOn: isoDate.nullable().optional(),
  repeatMonths: z.number().int().nullable().optional(),
  estimated: z.number().nullable().optional(),
  paid: z.number().nullable().optional(),
  date: isoDate.nullable().optional(),
  time: hhmm.nullable().optional(),
  deadline: isoDate.nullable().optional(),
  place: z.string().max(400).nullable().optional(),
  notes: z.string().max(4000).nullable().optional(),
  status: z.enum(HEALTH_STATUSES).catch('preciso_agendar'),
  /** o compromisso do Calendário que é esta mesma consulta */
  eventId: z.string().uuid().nullable().optional(),
  files: strArr(30, 3000000),
  position: z.number().default(0),
})
export type HealthItem = z.infer<typeof healthItemSchema>

/** Remédio: tudo escrito por ela (o app não sugere remédio nem dose). */
export const healthMedSchema = baseSchema.extend({
  name: z.string().min(1).max(120),
  dose: z.string().max(120).nullable().optional(),
  times: z.array(hhmm).max(12).default([]),
  /** 0 = domingo; vazio = todos os dias */
  weekdays: z.array(z.number().int().min(0).max(6)).default([]),
  startsOn: isoDate,
  endsOn: isoDate.nullable().optional(),
  /** quantos havia na caixa em `stockAt`; o que foi tomado depois é descontado na hora */
  stock: z.number().min(0).nullable().optional(),
  stockAt: z.string().nullable().optional(),
  perDose: z.number().positive().default(1),
  notify: z.boolean().default(true),
  notes: z.string().max(4000).nullable().optional(),
  archived: z.boolean().default(false),
  position: z.number().default(0),
})
export type HealthMed = z.infer<typeof healthMedSchema>
export const healthMedLogSchema = baseSchema.extend({
  medId: z.string().uuid(),
  date: isoDate,
  time: hhmm,
  taken: z.boolean().default(true),
  takenAt: z.string().nullable().optional(),
})
export type HealthMedLog = z.infer<typeof healthMedLogSchema>
export const healthVaccineSchema = baseSchema.extend({
  name: z.string().min(1).max(120),
  dose: z.string().max(80).nullable().optional(),
  date: isoDate.nullable().optional(),
  nextOn: isoDate.nullable().optional(),
  place: z.string().max(200).nullable().optional(),
  notes: z.string().max(4000).nullable().optional(),
  files: strArr(10, 3000000),
  position: z.number().default(0),
})
export type HealthVaccine = z.infer<typeof healthVaccineSchema>

export const fitMediaSchema = z.object({ ref: z.string().max(3000000), type: z.enum(['gif', 'video', 'imagem']).catch('imagem'), caption: z.string().max(200).nullable().optional() })
export type FitMedia = z.infer<typeof fitMediaSchema>

export const fitExerciseSchema = baseSchema.extend({
  name: z.string().min(1).max(160),
  modality: z.string().max(60).nullable().optional(),
  region: z.string().max(80).nullable().optional(),
  description: z.string().max(4000).nullable().optional(),
  objective: z.string().max(1000).nullable().optional(),
  /** as demonstrações que ela enviou (GIFs, vídeos e fotos); vazio = sem demonstração */
  media: z.array(fitMediaSchema).default([]),
  guidance: z.string().max(4000).nullable().optional(),
  startPosition: z.string().max(2000).nullable().optional(),
  steps: strArr(30, 1000),
  sets: z.number().int().nullable().optional(),
  reps: z.string().max(40).nullable().optional(),
  load: z.string().max(40).nullable().optional(),
  duration: z.string().max(40).nullable().optional(),
  distance: z.string().max(40).nullable().optional(),
  restSec: z.number().int().nullable().optional(),
  notes: z.string().max(4000).nullable().optional(),
  adaptations: z.string().max(4000).nullable().optional(),
  /** o movimento animado: vazio = reconhecido pelo nome, 'nenhum' = sem animação (27/12) */
  movement: z.string().max(60).nullable().optional(),
  favorite: z.boolean().default(false),
  position: z.number().default(0),
})
export type FitExercise = z.infer<typeof fitExerciseSchema>

/** Um exercício dentro de um treino: aponta para o cadastro e pode mudar séries, repetições, carga e descanso só neste treino. */
export const fitSessionItemSchema = z.object({
  id: z.string().min(1).max(40),
  exerciseId: z.string().uuid(),
  sets: z.number().int().nullable().optional(),
  reps: z.string().max(40).nullable().optional(),
  load: z.string().max(40).nullable().optional(),
  duration: z.string().max(40).nullable().optional(),
  restSec: z.number().int().nullable().optional(),
  notes: z.string().max(1000).nullable().optional(),
})
export type FitSessionItem = z.infer<typeof fitSessionItemSchema>

export const fitSessionSchema = baseSchema.extend({
  name: z.string().min(1).max(160),
  modality: z.string().max(60).nullable().optional(),
  /** o foco do dia (abdômen, quadríceps, a série de yoga…) */
  focus: z.string().max(80).nullable().optional(),
  objective: z.string().max(1000).nullable().optional(),
  description: z.string().max(4000).nullable().optional(),
  weekdays: z.array(z.number().int().min(0).max(6)).default([]),
  period: z.string().max(40).nullable().optional(),
  time: hhmm.nullable().optional(),
  durationMin: z.number().int().nullable().optional(),
  notes: z.string().max(4000).nullable().optional(),
  items: z.array(fitSessionItemSchema).default([]),
  /** a ordem dentro de cada dia do plano: { "1": 0 } */
  planOrder: z.record(z.string(), z.number()).default({}),
  habitId: z.string().uuid().nullable().optional(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).nullable().optional(),
  archived: z.boolean().default(false),
  position: z.number().default(0),
})
export type FitSession = z.infer<typeof fitSessionSchema>

export const fitSetSchema = z.object({ reps: z.string().max(40).nullable().optional(), load: z.string().max(40).nullable().optional(), done: z.boolean().default(false) })
export type FitSet = z.infer<typeof fitSetSchema>
export const fitEntrySchema = z.object({
  exerciseId: z.string().max(40),
  name: z.string().max(160),
  done: z.boolean().default(false),
  skipped: z.boolean().default(false),
  sets: z.array(fitSetSchema).default([]),
  notes: z.string().max(1000).nullable().optional(),
})
export type FitEntry = z.infer<typeof fitEntrySchema>
export const fitLogSchema = baseSchema.extend({
  sessionId: z.string().uuid().nullable().optional(),
  sessionName: z.string().max(160).default(''),
  modality: z.string().max(60).nullable().optional(),
  date: isoDate,
  startedAt: z.string().nullable().optional(),
  finishedAt: z.string().nullable().optional(),
  seconds: z.number().int().nullable().optional(),
  status: z.enum(['concluido', 'parcial']).catch('concluido'),
  feeling: z.string().max(60).nullable().optional(),
  difficulties: z.string().max(4000).nullable().optional(),
  notes: z.string().max(4000).nullable().optional(),
  entries: z.array(fitEntrySchema).default([]),
})
export type FitLog = z.infer<typeof fitLogSchema>

export const bodyPhotoSchema = z.object({ angle: z.string().max(40), ref: z.string().max(3000000) })
export type BodyPhoto = z.infer<typeof bodyPhotoSchema>
export const bodyCheckinSchema = baseSchema.extend({
  date: isoDate,
  weight: z.number().nullable().optional(),
  measures: z.record(z.string(), z.number()).default({}),
  photos: z.array(bodyPhotoSchema).default([]),
  notes: z.string().max(4000).nullable().optional(),
  extra: z.string().max(4000).nullable().optional(),
})
export type BodyCheckin = z.infer<typeof bodyCheckinSchema>

/* ================= Estudos ================= */

export const STUDY_AREAS = ['idiomas', 'pessoais', 'curiosidades', 'paises'] as const
export type StudyArea = (typeof STUDY_AREAS)[number]
export const STUDY_LEVELS = ['A1', 'A2', 'B1', 'B2', 'C'] as const
export type StudyLevel = (typeof STUDY_LEVELS)[number]
export const STUDY_STATUSES = ['nao_iniciei', 'ja_iniciei', 'em_andamento', 'concluido', 'revisado'] as const
export type StudyStatus = (typeof STUDY_STATUSES)[number]

/** Idioma, categoria (de uma área ou de um nível do idioma) ou continente. */
export const studyGroupSchema = baseSchema.extend({
  area: z.enum(STUDY_AREAS),
  kind: z.enum(['idioma', 'categoria', 'continente']).catch('categoria'),
  parentId: z.string().uuid().nullable().optional(),
  level: z.enum(STUDY_LEVELS).nullable().optional(),
  name: z.string().min(1).max(160),
  description: z.string().max(4000).nullable().optional(),
  color: z.string().nullable().optional(),
  icon: z.string().max(40).nullable().optional(),
  /** idioma: { reference, flag, colors: [..], level } */
  meta: z.record(z.unknown()).default({}),
  builtinKey: z.string().max(120).nullable().optional(),
  hidden: z.boolean().default(false),
  position: z.number().default(0),
})
export type StudyGroup = z.infer<typeof studyGroupSchema>

/** Um tópico de estudo (também cada país), que é o seu próprio caderno. */
export const studyTopicSchema = baseSchema.extend({
  area: z.enum(STUDY_AREAS),
  groupId: z.string().uuid().nullable().optional(),
  parentId: z.string().uuid().nullable().optional(),
  kind: z.enum(['topico', 'pais']).catch('topico'),
  level: z.enum(STUDY_LEVELS).nullable().optional(),
  title: z.string().min(1).max(200),
  description: z.string().max(4000).nullable().optional(),
  objective: z.string().max(4000).nullable().optional(),
  status: z.enum(STUDY_STATUSES).catch('nao_iniciei'),
  studied: z.boolean().default(false),
  exercised: z.boolean().default(false),
  reviewed: z.boolean().default(false),
  startedOn: isoDate.nullable().optional(),
  completedOn: isoDate.nullable().optional(),
  favorite: z.boolean().default(false),
  /** país: capital, idiomas, moeda, populacao, localizacao, flag */
  info: z.record(z.string()).default({}),
  builtinKey: z.string().max(120).nullable().optional(),
  position: z.number().default(0),
})
export type StudyTopic = z.infer<typeof studyTopicSchema>

/** Tipos de coluna da tabela do caderno. */
export const NOTE_COL_TYPES = ['texto', 'numero', 'etiqueta', 'multi', 'status', 'data', 'arquivo', 'caixa', 'link'] as const
export type NoteColType = (typeof NOTE_COL_TYPES)[number]
export const NOTE_BLOCK_TYPES = ['h1', 'h2', 'h3', 'h4', 'p', 'ul', 'ol', 'todo', 'callout', 'quote', 'image', 'link', 'divider', 'toggle', 'page', 'table', 'sheet', 'columns', 'gallery', 'video'] as const
export type NoteBlockType = (typeof NOTE_BLOCK_TYPES)[number]
/** Um pedaço do texto com cor, marca-texto, negrito, itálico, sublinhado ou riscado (de `s` até antes de `e`). */
export const noteMarkSchema = z.object({ s: z.number().int().min(0), e: z.number().int().min(0), c: z.string().max(30).optional(), h: z.string().max(30).optional(), b: z.boolean().optional(), i: z.boolean().optional(), u: z.boolean().optional(), x: z.boolean().optional() })
export type NoteMark = z.infer<typeof noteMarkSchema>
/** Opção de uma coluna de cápsulas da tabela (nome e cor). */
export const noteOptSchema = z.object({ l: z.string().max(80), c: z.string().max(30), /** a página que a cápsula abre (só nos livros de Espiritualidade) */ to: z.string().max(60).optional().catch(undefined) })
export type NoteOpt = z.infer<typeof noteOptSchema>
type NoteBlockShape = {
  id: string
  type: NoteBlockType
  text: string
  checked?: boolean
  url?: string
  ref?: string
  color?: string
  indent?: number
  body?: string
  rows?: string[][]
  cols?: NoteColType[]
  marks?: NoteMark[]
  kids?: NoteBlockShape[][]
  /** galeria: as imagens (midia:… ou link) */
  refs?: string[]
  ratios?: number[]
  copts?: (NoteOpt[] | null)[]
  tview?: { f?: { c: number; v: string[] } | null; g?: number | null; v?: 'quadro' | 'galeria' | null }
  /** título que encolhe: 1 a 4 */
  lvl?: number
  /** colunas com a linha vertical entre elas */
  rule?: boolean
  cw?: (number | null)[]
}
export const noteBlockSchema: z.ZodType<NoteBlockShape, z.ZodTypeDef, unknown> = z.object({
  id: z.string(),
  type: z.enum(NOTE_BLOCK_TYPES).catch('p'),
  text: z.string().default(''),
  checked: z.boolean().optional(),
  /** link, ou o endereço da imagem */
  url: z.string().optional(),
  /** imagem enviada (midia:...) ou o subtópico da página interna */
  ref: z.string().optional(),
  color: z.string().optional(),
  /** recuo da lista (0 a 3) */
  indent: z.number().optional(),
  /** destaque/alternador: texto de dentro */
  body: z.string().optional(),
  /** tabela: as linhas (a primeira é o cabeçalho) */
  rows: z.array(z.array(z.string().max(2000)).max(30)).max(200).optional(),
  /** tabela: o tipo de cada coluna */
  cols: z.array(z.enum(NOTE_COL_TYPES).catch('texto')).max(30).optional(),
  /** cores e estilos de pedaços do texto */
  marks: z.array(noteMarkSchema).max(500).optional().catch(undefined),
  /** colunas: os blocos de cada coluna (sem colunas dentro de colunas) */
  kids: z.lazy(() => z.array(z.array(noteBlockSchema).max(400)).max(5)).optional().catch(undefined),
  /** galeria: as imagens (midia:…, imagem local ou link) */
  refs: z.array(z.string().max(3000000)).max(24).optional().catch(undefined),
  /** colunas: a largura de cada uma (frações que somam 1) */
  ratios: z.array(z.number()).max(5).optional().catch(undefined),
  /** tabela: as opções de cada coluna de cápsulas */
  copts: z.array(z.array(noteOptSchema).max(60).nullable()).max(30).optional().catch(undefined),
  /** tabela: filtro e agrupamento escolhidos */
  tview: z.object({ f: z.object({ c: z.number(), v: z.array(z.string()) }).nullable().optional(), g: z.number().nullable().optional(), v: z.enum(['quadro', 'galeria']).nullable().optional().catch(null) }).optional().catch(undefined),
  lvl: z.number().int().min(1).max(4).optional().catch(undefined),
  rule: z.boolean().optional().catch(undefined),
  /** tabela: a largura de cada coluna em px (arrastar a beirada do título); null = automática */
  cw: z.array(z.number().min(40).max(1200).nullable()).max(30).optional().catch(undefined),
}) as never
export type NoteBlock = NoteBlockShape

/** Propriedade de uma página do Fichário (texto, número, seleção, data, link…), com as opções das cápsulas. */
export const notePropSchema = z.object({ id: z.string(), name: z.string().max(80), type: z.enum(NOTE_COL_TYPES).catch('texto'), value: z.string().max(4000).default(''), opts: z.array(noteOptSchema).max(60).optional().catch(undefined) })
export type NoteProp = z.infer<typeof notePropSchema>
/** A página do Fichário: capa (um degradê pronto, uma foto ou um link), a altura da capa, larga ou não e as propriedades. */
export const notePageSchema = z.object({ cover: z.string().max(3000000).nullable().optional(), y: z.number().min(0).max(100).optional(), wide: z.boolean().optional(), props: z.array(notePropSchema).max(40).optional() })
export type NotePageLook = z.infer<typeof notePageSchema>

/** O caderno de um tópico (um por tópico). O Fichário lê estes mesmos registros. */
export const studyNoteSchema = baseSchema.extend({
  topicId: z.string().uuid(),
  blocks: z.array(noteBlockSchema).catch([]),
  plain: z.string().nullable().optional(),
  page: notePageSchema.optional().catch(undefined),
})
export type StudyNote = z.infer<typeof studyNoteSchema>

export const STUDY_MATERIAL_KINDS = ['playlist', 'video', 'ebook', 'pdf', 'apostila', 'documentario', 'aula', 'link', 'outro'] as const
export type StudyMaterialKind = (typeof STUDY_MATERIAL_KINDS)[number]
/** Vídeo, link, PDF ou apostila de um tópico (livros, filmes, séries e músicas vêm da Biblioteca, por Ligações). */
export const studyMaterialSchema = baseSchema.extend({
  topicId: z.string().uuid(),
  kind: z.enum(STUDY_MATERIAL_KINDS).catch('link'),
  title: z.string().min(1).max(300),
  url: z.string().max(3000).nullable().optional(),
  file: z.string().max(3000).nullable().optional(),
  notes: z.string().max(4000).nullable().optional(),
  done: z.boolean().default(false),
  position: z.number().default(0),
})
export type StudyMaterial = z.infer<typeof studyMaterialSchema>

/* ---------- Registros ao concluir (20/12) ---------- */
export const CHECK_ITEM_KINDS = ['habit', 'task', 'routine', 'event'] as const
export type CheckItemKind = (typeof CHECK_ITEM_KINDS)[number]

/** O que ela registra ao marcar algo como feito: cada registro é independente (vários no mesmo dia, nada é sobrescrito). */
export const checkRecordSchema = baseSchema.extend({
  itemKind: z.enum(CHECK_ITEM_KINDS),
  itemId: z.string().uuid(),
  date: isoDate,
  note: z.string().max(8000).nullable().optional(),
  photos: z.array(z.string().max(3000000)).max(12).default([]),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).nullable().optional(),
  colorName: z.string().max(120).nullable().optional(),
  amount: z.number().nullable().optional(),
  /** a coisa ligada ao registro (ex.: o livro lido), pelo tipo das Ligações */
  refType: z.string().max(40).nullable().optional(),
  refId: z.string().uuid().nullable().optional(),
})
export type CheckRecord = z.infer<typeof checkRecordSchema>

/* ---------- Diário de Leitura (Etapa 4) ---------- */
export const readingQuoteSchema = z.object({ id: z.string().min(1).max(40), text: z.string().max(4000), page: z.number().int().min(0).max(30000).nullable().optional(), /** o comentário dela sobre a frase */ note: z.string().max(1000).optional() })
export type ReadingQuote = z.infer<typeof readingQuoteSchema>
/** Cada atualização de leitura é uma entrada independente do diário do livro (nada é sobrescrito). */
export const readingEntrySchema = baseSchema.extend({
  bookId: z.string().uuid(),
  date: isoDate,
  page: z.number().int().min(0).max(30000).nullable().optional(),
  chapter: z.string().max(200).nullable().optional(),
  body: z.string().max(20000).nullable().optional(),
  feelings: z.array(z.string().max(60)).max(20).default([]),
  liked: z.string().max(4000).nullable().optional(),
  disliked: z.string().max(4000).nullable().optional(),
  reflections: z.string().max(8000).nullable().optional(),
  quotes: z.array(readingQuoteSchema).max(60).default([]),
  photos: z.array(z.string().max(3000000)).max(12).default([]),
  /** de que página começou o trecho (as páginas lidas = page − pageFrom) */
  pageFrom: z.number().int().min(0).max(30000).nullable().optional(),
  /** tempo de leitura, em minutos (opcional) */
  minutes: z.number().int().min(0).max(1440).nullable().optional(),
  /** impressão: o assunto (personagens, teoria…); sem assunto = registro de leitura */
  topic: z.string().max(40).nullable().optional(),
})
export type ReadingEntry = z.infer<typeof readingEntrySchema>

/* ---------- Diário (o do dia a dia, 22/12) ---------- */
/** Uma resposta guarda a pergunta e a categoria daquele dia (se ela mudar as perguntas depois, o que foi escrito continua com a pergunta de então). */
export const journalAnswerSchema = z.object({ q: z.string().max(400), c: z.string().max(40).optional(), a: z.string().max(100000) })
export type JournalAnswer = z.infer<typeof journalAnswerSchema>
/** Um dia escrito do Diário. Dia sem nada não tem registro. */
export const journalDaySchema = baseSchema.extend({
  day: isoDate,
  title: z.string().max(300).nullable().optional(),
  answers: z.record(z.string(), journalAnswerSchema).default({}),
  freeText: z.string().max(200000).nullable().optional(),
})
export type JournalDay = z.infer<typeof journalDaySchema>
/** Página extra de um dia (o mesmo editor em blocos do Caderno de Estudos). */
export const journalPageSchema = baseSchema.extend({
  day: isoDate,
  title: z.string().max(200).default(''),
  template: z.string().max(40).nullable().optional(),
  blocks: z.array(noteBlockSchema).catch([]),
  plain: z.string().nullable().optional(),
  position: z.number().default(0),
})
export type JournalPage = z.infer<typeof journalPageSchema>

/* ---------- Saúde › Ocorrências (Etapa 5) ---------- */
export const SITUATION_FIELD_TYPES = ['texto', 'numero', 'opcao', 'sim_nao', 'lista'] as const
export type SituationFieldType = (typeof SITUATION_FIELD_TYPES)[number]
export const situationFieldSchema = z.object({ id: z.string().min(1).max(40), label: z.string().min(1).max(80), type: z.enum(SITUATION_FIELD_TYPES).catch('texto'), options: z.array(z.string().max(60)).max(20).optional() })
export type SituationField = z.infer<typeof situationFieldSchema>
/** Situação de saúde que volta ou merece acompanhamento (ex.: Bartolinite). Os episódios ficam em health_episodes. */
export const healthSituationSchema = baseSchema.extend({
  name: z.string().min(1).max(160),
  description: z.string().max(4000).nullable().optional(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).nullable().optional(),
  fields: z.array(situationFieldSchema).max(30).default([]),
  notes: z.string().max(8000).nullable().optional(),
  favorite: z.boolean().default(false),
  archived: z.boolean().default(false),
  position: z.number().default(0),
})
export type HealthSituation = z.infer<typeof healthSituationSchema>
export const EPISODE_IMPACTS = ['nenhum', 'pouco', 'medio', 'muito', 'parou'] as const
export type EpisodeImpact = (typeof EPISODE_IMPACTS)[number]
export const EPISODE_IMPACT_LABELS: Record<EpisodeImpact, string> = { nenhum: 'Não atrapalhou', pouco: 'Atrapalhou pouco', medio: 'Atrapalhou', muito: 'Atrapalhou muito', parou: 'Parei as atividades' }
export const MED_EFFECTS = ['sim', 'parcial', 'nao', 'cedo'] as const
export type MedEffect = (typeof MED_EFFECTS)[number]
export const MED_EFFECT_LABELS: Record<MedEffect, string> = { sim: 'Fez efeito', parcial: 'Ajudou um pouco', nao: 'Não fez efeito', cedo: 'Ainda não sei' }
export const episodeMedSchema = z.object({
  id: z.string().min(1).max(40),
  name: z.string().min(1).max(160),
  dose: z.string().max(200).nullable().optional(),
  start: isoDate.nullable().optional(),
  end: isoDate.nullable().optional(),
  effect: z.enum(MED_EFFECTS).nullable().optional().catch(null),
  /** trocou por (o nome do remédio seguinte) */
  switchedTo: z.string().max(160).nullable().optional(),
  /** por que trocou ou parou */
  why: z.string().max(1000).nullable().optional(),
  /** quanto pagou (vira um gasto em Finanças; o valor de verdade mora lá) */
  cost: z.number().min(0).nullable().optional(),
  expenseId: z.string().uuid().nullable().optional(),
  notes: z.string().max(2000).nullable().optional(),
})
export type EpisodeMed = z.infer<typeof episodeMedSchema>
/** 22/12: o registro do dia ganhou “comparado a ontem” e “mudei alguma coisa” (o que mudou e em quê). */
export const EPISODE_TRENDS = ['melhor', 'igual', 'pior'] as const
export type EpisodeTrend = (typeof EPISODE_TRENDS)[number]
export const EPISODE_CHANGES = ['comecei', 'troquei', 'parei', 'outro'] as const
export type EpisodeChange = (typeof EPISODE_CHANGES)[number]
export const episodeNoteSchema = z.object({
  id: z.string().min(1).max(40),
  date: isoDate,
  text: z.string().max(4000),
  intensity: z.number().int().min(0).max(10).nullable().optional(),
  trend: z.enum(EPISODE_TRENDS).nullable().optional().catch(null),
  change: z.enum(EPISODE_CHANGES).nullable().optional().catch(null),
  changeWhat: z.string().max(200).nullable().optional(),
})
export type EpisodeNote = z.infer<typeof episodeNoteSchema>
export const healthEpisodeSchema = baseSchema.extend({
  situationId: z.string().uuid(),
  startDate: isoDate,
  endDate: isoDate.nullable().optional(),
  intensity: z.number().int().min(0).max(10).nullable().optional(),
  impact: z.enum(EPISODE_IMPACTS).nullable().optional().catch(null),
  symptoms: z.array(z.string().max(120)).max(40).default([]),
  evolution: z.array(episodeNoteSchema).max(200).default([]),
  meds: z.array(episodeMedSchema).max(40).default([]),
  itemIds: z.array(z.string().uuid()).max(40).default([]),
  guidance: z.string().max(8000).nullable().optional(),
  extra: z.record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.array(z.string())])).default({}),
  alerts: z.array(z.string().max(60)).max(20).default([]),
  photos: z.array(z.string().max(3000000)).max(20).default([]),
  notes: z.string().max(8000).nullable().optional(),
})
export type HealthEpisode = z.infer<typeof healthEpisodeSchema>

// ── Alimentação e Compras (22/12): um Mercado só, compartilhado ──────────
export const FOOD_KINDS = ['ingrediente', 'preparo', 'montagem', 'produto'] as const
export type FoodKind = (typeof FOOD_KINDS)[number]
/** Um ingrediente de uma receita: a coisa da Biblioteca (o mesmo registro do estoque) e a quantidade para as porções da receita. */
export const foodIngredientSchema = z.object({ id: z.string().min(1).max(40), spice: z.boolean().nullable().optional(), qty: z.number().min(0).max(1000000).nullable().optional(), unit: z.string().max(20).nullable().optional(), note: z.string().max(120).nullable().optional() })
export type FoodIngredient = z.infer<typeof foodIngredientSchema>
/** Um componente de uma montagem (proteína, acompanhamento, molho…): aponta para o preparo da Biblioteca, com a quantidade para as porções da montagem. */
export const foodPartSchema = z.object({ id: z.string().min(1).max(40), role: z.string().max(30), qty: z.number().min(0).max(1000000).nullable().optional(), unit: z.string().max(20).nullable().optional() })
export type FoodPart = z.infer<typeof foodPartSchema>
export const foodLinkSchema = z.object({ label: z.string().max(120).default(''), url: z.string().max(2000) })
/** Cada vez que fez (a avaliação da receita): data, nota, a frase, o que achou, o que mudaria e foto. */
export const foodUseSchema = z.object({ id: z.string().min(1).max(40), day: isoDate, rating: z.number().min(0.5).max(5).nullable().optional(), phrase: z.string().max(300).nullable().optional(), comment: z.string().max(2000).nullable().optional(), change: z.string().max(2000).nullable().optional(), photo: z.string().max(2000).nullable().optional() })
export type FoodUse = z.infer<typeof foodUseSchema>
export const foodItemSchema = baseSchema.extend({
  kind: z.enum(FOOD_KINDS).catch('ingrediente'),
  name: z.string().min(1).max(200),
  category: z.string().max(60).nullable().optional(),
  marketCat: z.string().max(60).nullable().optional(),
  brand: z.string().max(120).nullable().optional(),
  photo: z.string().max(2000).nullable().optional(),
  description: z.string().max(4000).nullable().optional(),
  unit: z.string().max(20).nullable().optional(),
  stock: z.number().nullable().optional(),
  stockMin: z.number().min(0).nullable().optional(),
  stockIdeal: z.number().min(0).nullable().optional(),
  location: z.string().max(60).nullable().optional(),
  priceEst: z.number().min(0).nullable().optional(),
  ingredients: z.array(foodIngredientSchema).catch([]),
  parts: z.array(foodPartSchema).catch([]),
  steps: z.array(z.string().max(4000)).catch([]),
  minutes: z.number().int().min(0).nullable().optional(),
  servings: z.number().positive().catch(2),
  yieldText: z.string().max(120).nullable().optional(),
  glasses: z.number().int().min(0).nullable().optional(),
  difficulty: z.string().max(20).nullable().optional(),
  links: z.array(foodLinkSchema).catch([]),
  notes: z.string().max(8000).nullable().optional(),
  uses: z.array(foodUseSchema).catch([]),
  favorite: z.boolean().default(false),
  position: z.number().default(0),
})
export type FoodItem = z.infer<typeof foodItemSchema>
export const MEAL_SLOTS = ['cafe', 'almoco', 'lanche', 'jantar', 'sobremesa', 'extra'] as const
export type MealSlot = (typeof MEAL_SLOTS)[number]
/** Um item de um horário: a coisa da Biblioteca, quantas porções e (no café e no lanche) se é de comer ou de beber. */
export const mealItemSchema = z.object({ id: z.string().min(1).max(40), servings: z.number().positive().max(1000).nullable().optional(), role: z.enum(['comer', 'beber']).nullable().optional() })
export type MealItem = z.infer<typeof mealItemSchema>
export const foodMealSchema = baseSchema.extend({
  day: isoDate,
  slot: z.enum(MEAL_SLOTS),
  title: z.string().max(120).nullable().optional(),
  items: z.array(mealItemSchema).catch([]),
  done: z.boolean().default(false),
  stockDone: z.boolean().default(false),
  note: z.string().max(2000).nullable().optional(),
  position: z.number().default(0),
})
export type FoodMeal = z.infer<typeof foodMealSchema>
export const stockMoveSchema = baseSchema.extend({
  itemId: z.string().uuid(),
  day: isoDate,
  delta: z.number(),
  reason: z.enum(['compra', 'uso', 'ajuste']),
  price: z.number().min(0).nullable().optional(),
  store: z.string().max(120).nullable().optional(),
  note: z.string().max(500).nullable().optional(),
  ref: z.string().max(80).nullable().optional(),
})
export type StockMove = z.infer<typeof stockMoveSchema>
export const shopListSchema = baseSchema.extend({
  name: z.string().min(1).max(120),
  plannedFor: isoDate.nullable().optional(),
  category: z.string().max(60).nullable().optional(),
  store: z.string().max(120).nullable().optional(),
  notes: z.string().max(4000).nullable().optional(),
  status: z.enum(['aberta', 'concluida']).catch('aberta'),
  doneOn: isoDate.nullable().optional(),
  expenseId: z.string().uuid().nullable().optional(),
  position: z.number().default(0),
})
export type ShopList = z.infer<typeof shopListSchema>
export const SHOP_STATUSES = ['desejado', 'pendente', 'selecionado', 'comprado', 'cancelado'] as const
export type ShopStatus = (typeof SHOP_STATUSES)[number]
export const SHOP_STATUS_LABELS: Record<ShopStatus, string> = { desejado: 'Desejado', pendente: 'Pendente', selecionado: 'Selecionado', comprado: 'Comprado', cancelado: 'Cancelado' }
/** De onde veio a necessidade (“para quê”): a receita, a refeição, o mínimo do estoque… */
export const shopSourceSchema = z.object({ t: z.string().max(20), id: z.string().max(80).nullable().optional(), label: z.string().max(120), qty: z.number().nullable().optional() })
export type ShopSource = z.infer<typeof shopSourceSchema>
export const shopItemSchema = baseSchema.extend({
  kind: z.enum(['mercado', 'geral']).catch('geral'),
  listId: z.string().uuid().nullable().optional(),
  itemId: z.string().uuid().nullable().optional(),
  name: z.string().min(1).max(200),
  category: z.string().max(60).nullable().optional(),
  image: z.string().max(2000).nullable().optional(),
  description: z.string().max(4000).nullable().optional(),
  qty: z.number().min(0).nullable().optional(),
  unit: z.string().max(20).nullable().optional(),
  priceEst: z.number().min(0).nullable().optional(),
  url: z.string().max(2000).nullable().optional(),
  store: z.string().max(120).nullable().optional(),
  priority: z.enum(['baixa', 'media', 'alta']).nullable().optional(),
  dueDate: isoDate.nullable().optional(),
  notes: z.string().max(4000).nullable().optional(),
  origin: z.string().max(30).nullable().optional(),
  originId: z.string().max(80).nullable().optional(),
  sources: z.array(shopSourceSchema).catch([]),
  status: z.enum(SHOP_STATUSES).catch('pendente'),
  boughtQty: z.number().min(0).nullable().optional(),
  paid: z.number().min(0).nullable().optional(),
  boughtOn: isoDate.nullable().optional(),
  boughtStore: z.string().max(120).nullable().optional(),
  expenseId: z.string().uuid().nullable().optional(),
  position: z.number().default(0),
})
export type ShopItem = z.infer<typeof shopItemSchema>

/* ---------- Espiritualidade (28/12) ---------- */

export const SPIRIT_BOOKS = ['bruxaria-grimorio', 'bruxaria-sombras', 'pombagira-grimorio', 'pombagira-sombras', 'taro', 'cigano', 'ano', 'catalogo'] as const
export type SpiritBook = (typeof SPIRIT_BOOKS)[number]
export const SPIRIT_KINDS = ['livro', 'capitulo', 'pagina', 'ficha', 'pratica', 'modelo', 'carta', 'metodo', 'celebracao', 'propriedade', 'tipo', 'duvida', 'fonte'] as const
export type SpiritKind = (typeof SPIRIT_KINDS)[number]
export const SPIRIT_STUDY = ['nao_estudado', 'em_andamento', 'estudado', 'revisar'] as const
export type SpiritStudy = (typeof SPIRIT_STUDY)[number]
export const SPIRIT_FIELD_TYPES = ['texto', 'longo', 'lista', 'data', 'link', 'fotos'] as const
export const SPIRIT_ORIGINS = ['documentado', 'tradicao', 'interpretacao', 'pessoal'] as const
export type SpiritOrigin = (typeof SPIRIT_ORIGINS)[number]
/** Um campo da ficha: o nome, o tipo, de onde vem o que está escrito (documentado, tradição, interpretação, pessoal) e o conteúdo. */
export const spiritFieldSchema = z.object({
  id: z.string().max(60),
  label: z.string().max(120),
  type: z.enum(SPIRIT_FIELD_TYPES).catch('longo'),
  origin: z.enum(SPIRIT_ORIGINS).nullable().optional().catch(null),
  value: z.string().max(40000).default(''),
  photos: z.array(z.string().max(3000000)).max(40).optional().catch(undefined),
})
export type SpiritField = z.infer<typeof spiritFieldSchema>
/** Material de uma prática ou celebração (com o que falta comprar). */
export const spiritMaterialSchema = z.object({ id: z.string().max(60), name: z.string().max(200), qty: z.string().max(80).default(''), have: z.boolean().optional(), wishId: z.string().uuid().nullable().optional().catch(null), nodeId: z.string().uuid().nullable().optional().catch(null) })
export type SpiritMaterial = z.infer<typeof spiritMaterialSchema>
export const spiritLinkSchema = z.object({ id: z.string().max(60), kind: z.string().max(40).default('link'), label: z.string().max(300).default(''), url: z.string().max(3000).default('') })
export type SpiritLink = z.infer<typeof spiritLinkSchema>

/**
 * Tudo o que é página na Espiritualidade: a capa de cada livro, capítulos, páginas, fichas, práticas, modelos, cartas,
 * métodos, celebrações, propriedades, tipos, dúvidas e fontes. `book` diz de quem é: Bruxaria e Pombagira nunca se misturam.
 */
export const spiritNodeSchema = baseSchema.extend({
  book: z.enum(SPIRIT_BOOKS),
  kind: z.enum(SPIRIT_KINDS),
  parentId: z.string().uuid().nullable().optional(),
  title: z.string().min(1).max(300),
  subtitle: z.string().max(400).nullable().optional(),
  summary: z.string().max(8000).nullable().optional(),
  icon: z.string().max(3000).nullable().optional(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).nullable().optional(),
  image: z.string().max(3000000).nullable().optional(),
  look: z.record(z.unknown()).default({}).catch({}),
  blocks: z.array(noteBlockSchema).default([]).catch([]),
  plain: z.string().nullable().optional(),
  fields: z.array(spiritFieldSchema).default([]).catch([]),
  templateId: z.string().uuid().nullable().optional(),
  propertyIds: z.array(z.string().uuid()).default([]).catch([]),
  typeId: z.string().uuid().nullable().optional(),
  status: z.string().max(40).nullable().optional(),
  study: z.enum(SPIRIT_STUDY).default('nao_estudado').catch('nao_estudado'),
  studyBlocks: z.array(noteBlockSchema).default([]).catch([]),
  resources: z.array(spiritLinkSchema).default([]).catch([]),
  materials: z.array(spiritMaterialSchema).default([]).catch([]),
  meta: z.record(z.unknown()).default({}).catch({}),
  favorite: z.boolean().default(false),
  builtinKey: z.string().max(160).nullable().optional(),
  position: z.number().default(0),
})
export type SpiritNode = z.infer<typeof spiritNodeSchema>

export const SPIRIT_RECORD_KINDS = ['realizacao', 'ano', 'tiragem', 'sonho'] as const
export type SpiritRecordKind = (typeof SPIRIT_RECORD_KINDS)[number]
export const spiritCardSchema = z.object({ id: z.string().max(60), position: z.string().max(200).default(''), cardId: z.string().uuid().nullable().optional().catch(null), reversed: z.boolean().optional(), note: z.string().max(8000).default('') })
export type SpiritCard = z.infer<typeof spiritCardSchema>
/** Tudo o que tem data: cada realização de uma prática, o plano e o relato do ano de uma celebração, tiragens e sonhos. */
export const spiritRecordSchema = baseSchema.extend({
  kind: z.enum(SPIRIT_RECORD_KINDS),
  /** a ficha original (prática, celebração ou método); apagar a ficha não apaga o registro */
  nodeId: z.string().uuid().nullable().optional(),
  /** bruxaria | pombagira | taro | cigano */
  area: z.string().max(40).nullable().optional(),
  title: z.string().max(300).default(''),
  date: isoDate.nullable().optional(),
  time: hhmm.nullable().optional(),
  year: z.number().int().min(1900).max(2300).nullable().optional(),
  done: z.boolean().default(false),
  /** os textos de cada tipo de registro (experiência, interpretação, pergunta…) */
  data: z.record(z.unknown()).default({}).catch({}),
  /** fichas relacionadas: práticas da celebração, símbolos do sonho */
  nodeIds: z.array(z.string().uuid()).default([]).catch([]),
  cards: z.array(spiritCardSchema).default([]).catch([]),
  materials: z.array(spiritMaterialSchema).default([]).catch([]),
  photos: z.array(z.string().max(3000000)).default([]).catch([]),
  links: z.array(spiritLinkSchema).default([]).catch([]),
  favorite: z.boolean().default(false),
})
export type SpiritRecord = z.infer<typeof spiritRecordSchema>

/** Uma versão anterior de uma página ou ficha (para recuperar). */
export const spiritVersionSchema = baseSchema.extend({ nodeId: z.string().uuid(), snapshot: z.record(z.unknown()).default({}) })
export type SpiritVersion = z.infer<typeof spiritVersionSchema>

/* ---------- Favoritos do Mês (28/12) ---------- */
export const monthKey = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/)
/** `src`: de onde vêm os registros desta subcategoria (vazio = de qualquer página). */
export const favSubSchema = z.object({ id: z.string().min(1).max(40), name: z.string().min(1).max(120), src: z.array(z.string().max(60)).max(20).default([]).catch([]), archived: z.boolean().optional() })
export type FavSub = z.infer<typeof favSubSchema>
export const favCategorySchema = baseSchema.extend({
  name: z.string().min(1).max(120),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).nullable().optional().catch(null),
  subs: z.array(favSubSchema).default([]).catch([]),
  archived: z.boolean().default(false),
  position: z.number().default(0),
})
export type FavCategory = z.infer<typeof favCategorySchema>
export const FAV_SCOPES = ['favorito', 'edicao'] as const
/** `scope`: aparece em cada favorito ou uma vez na edição do mês. Sem categoria = geral. */
export const favQuestionSchema = baseSchema.extend({
  text: z.string().min(1).max(400),
  scope: z.enum(FAV_SCOPES).default('favorito').catch('favorito'),
  categoryId: z.string().uuid().nullable().optional(),
  subId: z.string().max(40).nullable().optional(),
  active: z.boolean().default(true),
  archived: z.boolean().default(false),
  position: z.number().default(0),
})
export type FavQuestion = z.infer<typeof favQuestionSchema>
/** A resposta guarda o texto da pergunta: mudar o modelo depois não mexe nos meses que já passaram. */
export const favAnswerSchema = z.object({ id: z.string().max(60), q: z.string().max(400), a: z.string().max(20000) })
export type FavAnswer = z.infer<typeof favAnswerSchema>
export const FAV_COVERS = ['favoritos', 'foto', 'colagem'] as const
export const favEditionSchema = baseSchema.extend({
  month: monthKey,
  title: z.string().max(200).nullable().optional(),
  word: z.string().max(80).nullable().optional(),
  phrase: z.string().max(1000).nullable().optional(),
  notes: z.string().max(40000).nullable().optional(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).nullable().optional().catch(null),
  coverMode: z.enum(FAV_COVERS).default('favoritos').catch('favoritos'),
  cover: z.string().max(3000000).nullable().optional(),
  photos: z.array(z.string()).default([]).catch([]),
  answers: z.array(favAnswerSchema).default([]).catch([]),
  /** a ordem das partes da folha */
  layout: z.array(z.string().max(40)).default([]).catch([]),
  done: z.boolean().default(false),
  doneAt: z.string().nullable().optional(),
  /** o dia da tarefa de encerramento, quando ela muda só neste mês */
  taskDate: isoDate.nullable().optional(),
})
export type FavEdition = z.infer<typeof favEditionSchema>
/** Planejamento (28/12): um por mês ou semana de destino. Guarda só o andamento; os registros continuam nas páginas deles. */
const planStepState = z.object({ s: z.enum(['ok', 'pulada']), at: z.string().max(40) })
const planRef = z.object({ type: z.string().max(40), id: z.string().max(120), title: z.string().max(400), stage: z.string().max(60) })
export type PlanRef = z.infer<typeof planRef>
const planSnap = z.object({ at: z.string().max(40), items: z.array(z.object({ k: z.string().max(80), t: z.string().max(400), d: z.string().max(10), s: z.string().max(5) })).max(600) })
export const planCycleSchema = baseSchema.extend({
  kind: z.enum(['mes', 'semana']),
  /** AAAA-MM do mês, ou o primeiro dia da semana */
  key: z.string().max(10),
  startedAt: z.string().nullable().optional(),
  done: z.boolean().default(false),
  doneAt: z.string().nullable().optional(),
  taskDate: isoDate.nullable().optional(),
  /** a etapa em que ela parou */
  current: z.string().max(60).nullable().optional(),
  steps: z.record(z.string(), planStepState).default({}).catch({}),
  notes: z.record(z.string(), z.string().max(20000)).default({}).catch({}),
  priorities: z.array(z.object({ id: z.string().max(60), text: z.string().max(400), type: z.string().max(40).optional(), ref: z.string().max(120).optional() })).default([]).catch([]),
  /** o que ela escolheu para o período, ligado ao registro original */
  picks: z.array(planRef).default([]).catch([]),
  /** as etapas daquele dia (guardadas ao concluir) */
  roster: z.array(z.object({ id: z.string().max(60), name: z.string().max(200), group: z.string().max(40) })).default([]).catch([]),
  /** como cada semana estava quando foi revisada, para mostrar o que mudou */
  snaps: z.record(z.string(), planSnap).default({}).catch({}),
})
export type PlanCycle = z.infer<typeof planCycleSchema>
/** O resumo guardado na hora da escolha: só aparece se o registro original sumir. */
export const favSnapshotSchema = z.object({ title: z.string().max(400).optional(), image: z.string().nullable().optional(), sub: z.string().max(400).nullable().optional(), rating: z.number().nullable().optional(), review: z.string().max(4000).nullable().optional() })
export type FavSnapshot = z.infer<typeof favSnapshotSchema>
export const favItemSchema = baseSchema.extend({
  month: monthKey,
  chosenOn: isoDate.nullable().optional(),
  categoryId: z.string().uuid().nullable().optional(),
  subId: z.string().max(40).nullable().optional(),
  /** o registro de origem; sem ele, é um favorito manual */
  refType: z.string().max(40).nullable().optional(),
  refId: z.string().max(120).nullable().optional(),
  /** a avaliação escolhida, quando há mais de uma */
  reviewId: z.string().max(120).nullable().optional(),
  snapshot: favSnapshotSchema.default({}).catch({}),
  title: z.string().max(400).nullable().optional(),
  image: z.string().max(3000000).nullable().optional(),
  description: z.string().max(8000).nullable().optional(),
  /** a nota deste favorito, separada da nota original */
  rating: z.number().min(0).max(5).nullable().optional(),
  why: z.string().max(20000).nullable().optional(),
  quote: z.string().max(4000).nullable().optional(),
  tags: z.array(z.string().max(60)).default([]).catch([]),
  notes: z.string().max(20000).nullable().optional(),
  answers: z.array(favAnswerSchema).default([]).catch([]),
  /** principal da categoria e favorito geral do mês */
  main: z.boolean().default(false),
  top: z.boolean().default(false),
  position: z.number().default(0),
})
export type FavItem = z.infer<typeof favItemSchema>

/* ---------- A central (28/12): Pessoas, Viagens, Documentos e Linha da vida ---------- */
const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/).nullable().optional()
export const personGiftSchema = z.object({ id: z.string().min(1).max(40), t: z.string().min(1).max(300), given: isoDate.nullable().optional(), /** o desejo criado a partir desta ideia */ wish: z.string().max(40).nullable().optional() })
export type PersonGift = z.infer<typeof personGiftSchema>
export const personSchema = baseSchema.extend({
  name: z.string().min(1).max(120),
  circle: z.string().max(40).default('familia'),
  color: hexColor,
  photo: z.string().max(3000000).nullable().optional(),
  birthday: isoDate.nullable().optional(),
  /** ela não sabe o ano: a idade não aparece */
  noYear: z.boolean().default(false),
  likes: z.array(noteLine).default([]).catch([]),
  gifts: z.array(personGiftSchema).default([]).catch([]),
  told: z.array(noteLine).default([]).catch([]),
  asks: z.array(noteLine).default([]).catch([]),
  notes: z.string().max(20000).nullable().optional(),
  favorite: z.boolean().default(false),
  position: z.number().default(0),
})
export type Person = z.infer<typeof personSchema>
/** Uma coisa da mala: escrita por ela ou trazida do Guarda-roupa, dos estoques ou de Beleza (`ref` aponta para o original). */
export const bagItemSchema = z.object({ id: z.string().min(1).max(40), t: z.string().min(1).max(200), from: z.enum(['meu', 'roupa', 'casa', 'comida', 'beleza']).catch('meu'), ref: z.string().max(60).nullable().optional(), done: z.boolean().default(false) })
export type BagItem = z.infer<typeof bagItemSchema>
export const tripDaySchema = z.object({ id: z.string().min(1).max(40), date: isoDate.nullable().optional(), title: z.string().max(120).default(''), items: z.array(noteLine).default([]) })
export type TripDay = z.infer<typeof tripDaySchema>
export const tripCostSchema = z.object({ id: z.string().min(1).max(60), name: z.string().min(1).max(80), plan: z.number().min(0).default(0) })
export type TripCost = z.infer<typeof tripCostSchema>
/** Um lugar da viagem: o do Explorar (`placeId`), com as fotos que ela pesquisou e as que tirou lá. */
export const tripStopSchema = z.object({ id: z.string().min(1).max(40), placeId: z.string().uuid(), before: z.array(z.string()).default([]), after: z.array(z.string()).default([]), visitId: z.string().max(40).nullable().optional() })
export type TripStop = z.infer<typeof tripStopSchema>
export const tripSchema = baseSchema.extend({
  name: z.string().min(1).max(200),
  place: z.string().max(200).nullable().optional(),
  startsOn: isoDate.nullable().optional(),
  endsOn: isoDate.nullable().optional(),
  days: z.array(tripDaySchema).default([]).catch([]),
  bag: z.array(bagItemSchema).default([]).catch([]),
  costs: z.array(tripCostSchema).default([]).catch([]),
  stops: z.array(tripStopSchema).default([]).catch([]),
  photosBefore: z.array(z.string()).default([]).catch([]),
  photosAfter: z.array(z.string()).default([]).catch([]),
  notes: z.string().max(20000).nullable().optional(),
  favorite: z.boolean().default(false),
  position: z.number().default(0),
})
export type Trip = z.infer<typeof tripSchema>
/** Só o nome, o prazo e onde está guardado. A foto mora cifrada no Cofre (vault_files). */
export const documentSchema = baseSchema.extend({
  name: z.string().min(1).max(200),
  kind: z.string().max(40).default('pessoal'),
  place: z.string().max(200).nullable().optional(),
  dueOn: isoDate.nullable().optional(),
  remindDays: z.number().int().min(0).max(365).default(30),
  notes: z.string().max(8000).nullable().optional(),
  favorite: z.boolean().default(false),
  position: z.number().default(0),
})
export type LifeDocument = z.infer<typeof documentSchema>
/** Um marco: escrito por ela, ou uma coisa do app que ela pôs na linha (`refType` e `refId`). */
export const lifeMarkSchema = baseSchema.extend({
  year: z.number().int().min(1900).max(2300),
  date: isoDate.nullable().optional(),
  title: z.string().min(1).max(300),
  body: z.string().max(20000).nullable().optional(),
  photos: z.array(z.string()).default([]).catch([]),
  withWhom: z.string().max(300).nullable().optional(),
  color: hexColor,
  refType: z.string().max(40).nullable().optional(),
  refId: z.string().max(120).nullable().optional(),
  position: z.number().default(0),
})
export type LifeMark = z.infer<typeof lifeMarkSchema>
