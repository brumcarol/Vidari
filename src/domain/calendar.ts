import { centralDatesOn, centralRoute } from './central'
import type { EventKind } from './entities'
import { kindColor, kindLabel } from './eventKinds'
import type { FavEdition, PlanCycle, Person, LifeDocument, Trip, SpiritNode, SpiritRecord, EntityLink, HealthItem, CalendarEvent, CalendarView, DayPeriod, EventLog, FitLog, FitSession, FoodItem, FoodMeal, ShopList, Habit, HabitLog, HouseRoom, HouseTask, Place, RoutineBlock, RoutineLog, Task, TaskLog } from './entities'
import { originColor, type PillarKey } from './pillars'
import { eventsOn, routineAppliesOn } from './day'
import { describeHabit, habitDueOn, isFlexible, periodOf, targetOf } from './habits'
import { describeRoutine, describeRoutineFull, routineIsFlexible, routinePeriodOf, routineTargetOf } from './routine'
import { levelOf, routineLevel, routineViews, type CalLevel } from './calendar-rules'
import { lateLabel, perDayOf, routineLate, timesDone, timesLabel } from './house'
import { editionsDueOn, FAV_COLOR, monthName, type FavPrefs } from './favorites'
import { PLAN_COLOR, planDueOn, planTitle, type PlanPrefs } from './planning'
import { AREA_NAME, celebMeta, celebrationsOn, RECORD_LABEL } from './spirit'
import { AREA_LABELS, describeRepeat, taskDoneOn, taskOccursOn, taskShowsIn } from './tasks'

/**
 * O Calendário junta, sem copiar nada, compromissos, tarefas com prazo de todas as páginas
 * (Casa, Beleza, Finanças…), a rotina e os hábitos. Em qual visão cada um aparece segue a regra
 * automática de `calendar-rules.ts` (ou a escolha manual de tarefas e compromissos).
 */
/** workout = treino do plano da semana (Treinos): na diária, na semanal e no mês */
/** meal = refeição planejada na Alimentação (23/12), só na diária, check = feita (sem baixa no estoque) */
/** care = consulta, exame ou procedimento com data (28/12): fica em Saúde; aqui só aparece */
/** shop = lista de compras com data (só mostra; abre a lista) */
export type CalendarItemKind = 'event' | 'task' | 'routine' | 'habit' | 'workout' | 'meal' | 'shop' | 'visit' | 'care' | 'spirit' | 'fav' | 'plan' | 'central'
/** Os tipos que moram em outra página (abrem lá, sem paginazinha nem lápis). */
export type LinkedKind = 'meal' | 'shop' | 'visit' | 'care' | 'spirit' | 'fav' | 'plan' | 'central'
export const isLinkedKind = (k: CalendarItemKind): k is LinkedKind => k === 'meal' || k === 'shop' || k === 'visit' || k === 'care' || k === 'spirit' || k === 'fav' || k === 'plan' || k === 'central'
/** mes:2027-01 ou semana:2027-01-03 → a página no planejamento certo, na etapa em que ela parou. */
const planSearch = (id: string) => (id.startsWith('mes:') ? { parte: 'mes', m: id.slice(4) } : { parte: 'semana', s: id.slice(7) })
export const linkedRoute = (k: LinkedKind, id: string) => (k === 'central' ? centralRoute(id) : k === 'plan' ? { to: '/planejamento', search: planSearch(id) } : k === 'fav' ? { to: '/palavras/favoritos-do-mes', search: { m: id } } : k === 'spirit' ? { to: '/ver/$tipo/$id', params: { tipo: 'espirito', id } } : k === 'care' ? { to: '/ver/$tipo/$id', params: { tipo: 'consulta', id } } : k === 'visit' ? { to: '/ver/$tipo/$id', params: { tipo: 'lugar', id }, search: { aba: 'visitas' } } : k === 'meal' ? { to: '/corpo/alimentacao/refeicoes' } : { to: '/pilares/financas/compras/listas', search: { lista: id } })

export interface CalendarItem {
  /** rotina de todo dia: no mês fica por último em cada dia */
  everyday?: boolean
  key: string
  kind: CalendarItemKind
  id: string
  title: string
  pillar: PillarKey | null
  start: string | null
  end: string | null
  /** de onde vem, ex.: "Casa · toda terça" */
  origin: string
  /** pode receber check (todos os tipos) */
  checkable: boolean
  done: boolean
  /** registro existente de conclusão do dia (rotina/hábito/tarefa repetida) */
  logId: string | null
  /** período do dia sem horário (tarefas da casa: manhã, tarde ou noite) */
  period?: DayPeriod | null
  /** compromisso: o tipo (consulta, aniversário…) */
  eventKind?: EventKind
  /** cor própria (tarefas da casa: a cor do cômodo); sem ela, vale a do pilar */
  color?: string | null
  /** a ordem escolhida (rotina e pendência), para as coisas sem horário */
  position?: number
}

export interface CalendarData {
  events: CalendarEvent[]
  eventLogs: EventLog[]
  tasks: Task[]
  taskLogs: TaskLog[]
  routine: RoutineBlock[]
  routineLogs: RoutineLog[]
  habits: Habit[]
  habitLogs: HabitLog[]
  /** tarefas do Catálogo de cômodos (dão o período e a origem "Casa" às atividades da rotina da casa) */
  houseTasks?: HouseTask[]
  houseRooms?: HouseRoom[]
  /** os treinos (séries) e o que foi feito: entram sozinhos na Rotina do dia */
  fitSessions?: FitSession[]
  fitLogs?: FitLog[]
  /** as refeições planejadas e a Biblioteca (para o nome): entram sozinhas no dia */
  foodMeals?: FoodMeal[]
  foodItems?: FoodItem[]
  /** listas de compras abertas com data planejada */
  shopLists?: ShopList[]
  /** os lugares visitados e avaliados: ficam de registro no dia em que ela foi (22/12) */
  places?: Place[]
  /** consultas, exames e procedimentos marcados */
  healthItems?: HealthItem[]
  /** cor de cada atividade, nos calendários da Espiritualidade (a do tipo da prática) */
  routineColors?: Record<string, string>
  spiritNodes?: SpiritNode[]
  spiritRecords?: SpiritRecord[]
  favEditions?: FavEdition[]
  favPrefs?: FavPrefs
  planCycles?: PlanCycle[]
  /** a central (28/12): aniversários, prazos de documentos e viagens */
  people?: Person[]
  documents?: LifeDocument[]
  trips?: Trip[]
  planPrefs?: PlanPrefs
  /** qual lista vai em cada ida ao mercado (compromisso → lista) */
  tripLinks?: EntityLink[]
}

const FIT_PERIOD: Record<string, DayPeriod> = { manha: 'manha', 'manhã': 'manha', tarde: 'tarde', noite: 'noite' }
const plusMinutes = (hhmm: string, min: number) => {
  const [h, m] = hhmm.split(':').map(Number) as [number, number]
  const t = Math.min(23 * 60 + 59, h * 60 + m + min)
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`
}

/** Os treinos do plano da semana num dia, como itens da Rotina (check = feito). */
export function workoutItemsOn(data: CalendarData, iso: string): CalendarItem[] {
  const wd = new Date(`${iso}T12:00:00`).getDay()
  return (data.fitSessions ?? [])
    .filter((s) => !s.archived && !s.deletedAt && s.weekdays.includes(wd))
    .map((s) => {
      const log = (data.fitLogs ?? []).find((l) => !l.deletedAt && l.sessionId === s.id && l.date === iso) ?? null
      return {
        key: `w:${s.id}`,
        kind: 'workout' as const,
        id: s.id,
        title: s.name,
        pillar: 'saude' as PillarKey,
        start: s.time ?? null,
        end: s.time && s.durationMin ? plusMinutes(s.time, s.durationMin) : null,
        origin: ['Treino', s.modality, s.durationMin ? `${s.durationMin} min` : null].filter(Boolean).join(' · '),
        checkable: true,
        done: !!log,
        logId: log?.id ?? null,
        period: s.time ? null : (FIT_PERIOD[(s.period ?? '').toLowerCase()] ?? null),
        color: originColor('saude', 'saude' as PillarKey),
        position: s.position,
      }
    })
}

const MEAL_LABEL: Record<string, string> = { cafe: 'Café da manhã', almoco: 'Almoço', lanche: 'Lanche', jantar: 'Jantar', sobremesa: 'Sobremesa', extra: 'Extra' }
const MEAL_PERIOD: Record<string, DayPeriod | null> = { cafe: 'manha', almoco: 'tarde', lanche: 'tarde', jantar: 'noite', sobremesa: 'noite', extra: null }
const MEAL_ORDER: Record<string, number> = { cafe: 1, almoco: 2, lanche: 3, jantar: 4, sobremesa: 5, extra: 6 }

/** As refeições planejadas de um dia, como itens do dia (check = feita; a baixa no estoque continua pedindo confirmação na Alimentação). */
export function mealItemsOn(data: CalendarData, iso: string): CalendarItem[] {
  const names = new Map((data.foodItems ?? []).map((i) => [i.id, i.name]))
  return (data.foodMeals ?? [])
    .filter((m) => !m.deletedAt && m.day === iso && (m.items.length || m.title))
    .map((m) => ({
      key: `m:${m.id}`,
      kind: 'meal' as const,
      id: m.id,
      title: m.title?.trim() || m.items.map((x) => names.get(x.id)).filter(Boolean).join(' + ') || MEAL_LABEL[m.slot]!,
      pillar: 'saude' as PillarKey,
      start: null,
      end: null,
      origin: `Refeição · ${MEAL_LABEL[m.slot]}`,
      checkable: true,
      done: m.done,
      logId: null,
      period: MEAL_PERIOD[m.slot] ?? null,
      color: originColor('alimentacao', 'saude' as PillarKey),
      position: MEAL_ORDER[m.slot],
    }))
}

/** Listas de compras abertas com data: aparecem no dia (sem check; concluir é na lista, que pergunta da despesa). */
export function shopItemsOn(data: CalendarData, iso: string): CalendarItem[] {
  return (data.shopLists ?? [])
    .filter((l) => !l.deletedAt && l.status === 'aberta' && l.plannedFor === iso)
    .map((l) => ({ key: `s:${l.id}`, kind: 'shop' as const, id: l.id, title: l.name, pillar: 'financas' as PillarKey, start: null, end: null, origin: ['Lista de compras', l.store].filter(Boolean).join(' · '), checkable: false, done: false, logId: null, color: originColor('mercado', 'financas' as PillarKey) }))
}

const stars = (n: number) => `nota ${String(n).replace('.', ',')} de 5`

/** Lugares visitados e avaliados, no dia da visita (sem check: é só o registro; tocar abre o lugar). */
export function visitItemsOn(data: CalendarData, iso: string): CalendarItem[] {
  return (data.places ?? [])
    .filter((p) => !p.deletedAt)
    .flatMap((p) => {
      const visit = (p.visits ?? []).find((v) => v.date === iso)
      // a nota da visita; sem ela, a do lugar vale para o dia em que foi
      const rating = visit?.rating || (p.status === 'visitado' && p.visitedOn === iso ? p.rating : null)
      if (!rating) return []
      return [{ key: `v:${p.id}`, kind: 'visit' as const, id: p.id, title: p.name, pillar: null, start: visit?.time || null, end: null, origin: `Visita · ${stars(rating)}`, checkable: false, done: false, logId: null, color: 'var(--v-page-explorar, var(--v-brand))' }]
    })
}

/** As consultas, exames e procedimentos marcados, no dia e na hora deles. */
export function careItemsOn(data: CalendarData, iso: string): CalendarItem[] {
  // a que é também um compromisso já aparece como compromisso: uma vez só no dia
  const events = new Set(data.events.filter((e) => !e.deletedAt).map((e) => e.id))
  return (data.healthItems ?? [])
    .filter((h) => !h.deletedAt && h.date === iso && h.status !== 'cancelado' && !(h.eventId && events.has(h.eventId)))
    .map((h) => ({ key: `c:${h.id}`, kind: 'care' as const, id: h.id, title: h.name, pillar: 'saude' as PillarKey, start: h.time || null, end: null, origin: ['Saúde', h.specialty, h.place].filter(Boolean).join(' · '), checkable: false, done: h.status === 'realizado', logId: null, color: originColor('saude', 'saude' as PillarKey) }))
}

/** Favoritos do Mês (28/12): a tarefa de encerramento é a própria edição, uma só nas três visões. */
export function favItemsOn(data: CalendarData, iso: string): CalendarItem[] {
  if (!data.favPrefs) return []
  return editionsDueOn(iso, data.favEditions ?? [], data.favPrefs).map(({ month, edition }) => ({ kind: 'fav' as const, key: `f:${month}`, id: month, title: `Favoritos de ${monthName(month)}`, pillar: null, start: null, end: null, origin: 'Favoritos do Mês', color: edition?.color ?? FAV_COLOR, checkable: true, done: !!edition?.done, logId: null }))
}

/** Planejamento (28/12): a tarefa do mês (nos últimos dias) e a da semana são o próprio planejamento, nunca cópias. */
export function planItemsOn(data: CalendarData, iso: string): CalendarItem[] {
  if (!data.planPrefs) return []
  const time = data.planPrefs.time
  return planDueOn(iso, data.planCycles ?? [], data.planPrefs).map((d) => ({ kind: 'plan' as const, key: `n:${d.kind}:${d.key}`, id: `${d.kind}:${d.key}`, title: planTitle(d), pillar: null, start: d.kind === 'semana' ? time || null : null, end: null, origin: 'Planejamento', color: `var(--v-page-planejamento, ${PLAN_COLOR})`, checkable: true, done: !!d.cycle?.done, logId: null }))
}

/** Aniversários, prazos dos documentos e dias de viagem (28/12): lidos das páginas deles. */
export function centralItemsOn(data: CalendarData, iso: string): CalendarItem[] {
  return centralDatesOn(iso, data).map((x) => ({ kind: 'central' as const, key: `d:${x.id}`, id: x.id, title: x.title, pillar: null, start: null, end: null, origin: x.origin, color: x.color, checkable: false, done: false, logId: null }))
}

/** Espiritualidade (28/12): os Sabás e Esbás do dia, as práticas marcadas ou feitas, as tiragens e os sonhos. Os mesmos registros de lá. */
export function spiritItemsOn(data: CalendarData, iso: string): CalendarItem[] {
  const base = { kind: 'spirit' as const, pillar: 'espiritualidade' as PillarKey, end: null, logId: null, color: originColor('espiritualidade', 'espiritualidade' as PillarKey) }
  return [
    ...celebrationsOn(data.spiritNodes ?? [], iso).map((n) => ({ ...base, key: `x:${n.id}`, id: n.id, title: n.title, start: null, origin: celebMeta(n).group === 'esba' ? 'Esbá' : 'Sabá', checkable: false, done: false })),
    ...(data.spiritRecords ?? [])
      .filter((r) => !r.deletedAt && r.date === iso && r.kind !== 'ano')
      .map((r) => ({ ...base, key: `x:${r.id}`, id: r.id, title: r.title || RECORD_LABEL[r.kind], start: r.time || null, origin: [RECORD_LABEL[r.kind], r.area ? AREA_NAME[r.area] : null].filter(Boolean).join(' · '), checkable: r.kind === 'realizacao', done: r.kind === 'realizacao' && r.done })),
  ]
}

export const TRIP_RELATION = 'mercado'
/** A lista ligada a uma ida ao mercado (28/12). */
export const tripListId = (links: EntityLink[] | undefined, eventId: string) => (links ?? []).find((l) => !l.deletedAt && l.relation === TRIP_RELATION && l.fromId === eventId)?.toId ?? null

const withRule = (base: string, rule: string | null) => (rule ? `${base} · ${rule}` : base)

/** `view` null = tudo do dia, sem filtro de visão (mini página do dia). */
/** A página de onde vem a tarefa de cada área (para a cor dela no Calendário). */
const AREA_PAGE: Partial<Record<Task['area'], string>> = { pendencias: 'pendencias', casa: 'casa', beleza: 'beleza', saude: 'saude', estudos: 'estudos', financas: 'financas', espiritualidade: 'espiritualidade', projetos: 'metas' }

/** As atrasadas da rotina (semanais e mensais com dia marcado que passaram sem check), para o fim do dia de hoje (28/12). */
export function lateItemsOn(data: CalendarData, today: string): (CalendarItem & { lateLabel: string })[] {
  return routineLate(data.routine, data.routineLogs, today)
    .filter((l) => !routineAppliesOn(l.block, today))
    .map(({ block: b, date }) => ({
      key: `l:${b.id}`,
      kind: 'routine' as const,
      id: b.id,
      title: b.title,
      pillar: b.pillar ?? null,
      start: null,
      end: null,
      origin: b.houseTaskId ? 'Casa' : b.beautyTaskId ? 'Beleza' : 'Rotina',
      checkable: true,
      done: false,
      logId: data.routineLogs.find((x) => x.routineBlockId === b.id && x.date === today)?.id ?? null,
      color: originColor(b.houseTaskId ? 'casa' : b.beautyTaskId ? 'beleza' : 'rotina', b.pillar),
      lateLabel: lateLabel({ block: b, date }),
    }))
}

export function calendarItemsOn(data: CalendarData, iso: string, view: CalendarView | null): CalendarItem[] {
  const out: CalendarItem[] = []
  for (const e of eventsOn(data.events, iso, view ?? undefined)) {
    const log = data.eventLogs.find((l) => l.eventId === e.id && l.date === iso) ?? null
    out.push({
      key: `e:${e.id}`,
      kind: 'event',
      id: e.id,
      title: e.title,
      pillar: e.pillar ?? null,
      start: e.allDay ? null : (e.startTime ?? null),
      end: e.allDay ? null : (e.endTime ?? null),
      origin: withRule(kindLabel(e.kind), describeRepeat({ recurrence: e.recurrence, dueDate: e.date })),
      eventKind: e.kind ?? 'compromisso',
      color: e.color ?? (e.pillar ? null : kindColor(e.kind)),
      checkable: true,
      done: !!log?.done,
      logId: log?.id ?? null,
    })
  }
  for (const t of data.tasks) {
    if (t.area === 'inbox' || t.status === 'cancelado' || (view && !taskShowsIn(t, view)) || !taskOccursOn(t, iso)) continue
    const log = data.taskLogs.find((l) => l.taskId === t.id && l.date === iso) ?? null
    out.push({
      key: `t:${t.id}`,
      kind: 'task',
      id: t.id,
      title: t.title,
      pillar: t.pillar ?? null,
      start: t.dueTime ?? null,
      end: null,
      origin: withRule(AREA_LABELS[t.area], describeRepeat(t)),
      color: originColor(AREA_PAGE[t.area] ?? null, t.pillar),
      checkable: true,
      done: taskDoneOn(t, iso, data.taskLogs),
      logId: log?.id ?? null,
      position: t.position,
    })
  }
  const routineOrigin = (b: RoutineBlock) => (b.houseTaskId ? `Casa · ${describeRoutineFull(b)}` : b.beautyTaskId ? `Beleza · ${describeRoutineFull(b)}` : b.spiritArea ? `${AREA_NAME[b.spiritArea] ?? 'Espiritualidade'} · ${describeRoutine(b)}` : `Rotina · ${describeRoutine(b)}`)
  const roomColor = (b: RoutineBlock): string | null => {
    if (data.routineColors?.[b.id]) return data.routineColors[b.id]!
    if (!b.houseTaskId) return originColor('rotina', b.pillar)
    const roomId = data.houseTasks?.find((t) => t.id === b.houseTaskId)?.roomId
    return (roomId && data.houseRooms?.find((r) => r.id === roomId)?.color) || originColor('casa', b.pillar)
  }
  const housePeriod = (b: RoutineBlock): DayPeriod | null => (b.houseTaskId && !b.startTime ? (data.houseTasks?.find((t) => t.id === b.houseTaskId)?.period ?? null) : null)
  for (const b of data.routine) {
    const log = data.routineLogs.find((l) => l.routineBlockId === b.id && l.date === iso) ?? null
    // "X vezes na semana/no mês" (sem dia fixo): na diária, enquanto falta para a meta (ou se já foi feita neste dia)
    if (view === 'dia' && routineIsFlexible(b) && !b.houseTaskId && !b.beautyTaskId && !b.exdates?.includes(iso)) {
      const p = routinePeriodOf(b, iso)
      const count = data.routineLogs.filter((l) => l.routineBlockId === b.id && l.done && l.date >= p.from && l.date <= p.to).length
      if (log?.done || count < routineTargetOf(b))
        out.push({ key: `r:${b.id}`, kind: 'routine', id: b.id, title: b.title, pillar: b.pillar ?? null, start: b.startTime ?? null, end: b.endTime ?? null, origin: `${routineOrigin(b)} · ${count} de ${routineTargetOf(b)}`, checkable: true, done: !!log?.done, logId: log?.id ?? null, period: housePeriod(b), color: roomColor(b), position: b.position })
      continue
    }
    // as da Casa e da Beleza sem dia marcado não entram em dia nenhum: esperam em Montar a rotina (28/12)
    if (!routineAppliesOn(b, iso) || (view && !routineViews(b).includes(view))) continue
    out.push({
      key: `r:${b.id}`,
      kind: 'routine',
      id: b.id,
      title: b.title,
      pillar: b.pillar ?? null,
      start: b.startTime ?? null,
      end: b.endTime ?? null,
      origin: [routineOrigin(b), perDayOf(b) > 1 ? timesLabel(perDayOf(b), timesDone(log, perDayOf(b))) : null].filter(Boolean).join(' · '),
      checkable: true,
      done: !!log?.done,
      logId: log?.id ?? null,
      period: housePeriod(b),
      color: roomColor(b),
      position: b.position,
      everyday: (b.frequency ?? 'diario') === 'diario' && !b.onlyDate && b.weekdays.length === 0,
    })
  }
  if (view !== 'mes') {
    for (const h of data.habits) {
      const log = data.habitLogs.find((l) => l.habitId === h.id && l.date === iso) ?? null
      // "X vezes" (sem dia fixo): na diária, enquanto falta para a meta (ou se já foi feito neste dia)
      if (view === 'dia' && !h.archived && isFlexible(h)) {
        const p = periodOf(h, iso)
        const count = data.habitLogs.filter((l) => l.habitId === h.id && l.done && l.date >= p.from && l.date <= p.to).length
        if (log?.done || count < targetOf(h))
          out.push({ key: `h:${h.id}`, kind: 'habit', id: h.id, title: h.name, pillar: h.pillar ?? null, start: null, end: null, origin: `Hábito · ${describeHabit(h)} · ${count} de ${targetOf(h)}`, color: originColor('habitos', h.pillar), checkable: true, done: !!log?.done, logId: log?.id ?? null })
        continue
      }
      // dias fixos: semanal e diária; os de todo dia, só na diária
      if (h.archived || !habitDueOn(h, iso) || (view === 'semana' && h.weekdays.length === 0)) continue
      out.push({
        key: `h:${h.id}`,
        kind: 'habit',
        id: h.id,
        title: h.name,
        pillar: h.pillar ?? null,
        start: null,
        end: null,
        origin: `Hábito · ${describeHabit(h)}`,
        color: originColor('habitos', h.pillar),
        checkable: true,
        done: !!log?.done,
        logId: log?.id ?? null,
      })
    }
  }
  if (view === 'dia' || view === null) out.push(...mealItemsOn(data, iso))
  if (view === null || view === 'dia' || view === 'semana' || view === 'mes') out.push(...workoutItemsOn(data, iso), ...shopItemsOn(data, iso).filter((s) => !out.some((o) => o.kind === 'event' && o.eventKind === 'mercado' && tripListId(data.tripLinks, o.id) === s.id)), ...visitItemsOn(data, iso), ...careItemsOn(data, iso), ...spiritItemsOn(data, iso), ...favItemsOn(data, iso), ...planItemsOn(data, iso), ...centralItemsOn(data, iso))
  return out.sort((a, b) => (a.start ?? '').localeCompare(b.start ?? '') || a.title.localeCompare(b.title, 'pt-BR'))
}

/** O nível de um item do dia: mensal (data marcada), semanal (dias da semana) ou diário. */
export function itemLevel(i: CalendarItem, data: CalendarData): CalLevel {
  if (i.kind === 'routine') {
    const b = data.routine.find((x) => x.id === i.id)
    return b ? routineLevel(b) : 'diario'
  }
  if (i.kind === 'event' || i.kind === 'task') {
    const src = i.kind === 'event' ? data.events.find((x) => x.id === i.id) : data.tasks.find((x) => x.id === i.id)
    return src ? levelOf(src) : 'mensal'
  }
  if (i.kind === 'habit') return data.habits.find((x) => x.id === i.id)?.weekdays.length ? 'semanal' : 'diario'
  if (i.kind === 'plan') return i.id.startsWith('mes:') ? 'mensal' : 'semanal'
  return i.kind === 'workout' ? 'semanal' : i.kind === 'meal' ? 'diario' : 'mensal'
}

/** O dia só com os níveis escolhidos no filtro “O que mostrar”. */
export const calendarItemsAt = (data: CalendarData, iso: string, levels: readonly CalLevel[]) => calendarItemsOn(data, iso, null).filter((i) => levels.includes(itemLevel(i, data)))

/* ---------- Visão diária: horários ---------- */

export const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number) as [number, number]
  return h * 60 + m
}
export const fromMinutes = (min: number) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`

/** Duração assumida para itens com horário de início e sem fim. */
export const DEFAULT_DURATION = 30

export interface TimedItem {
  item: CalendarItem
  start: number
  end: number
  /** coluna e total de colunas do grupo em que se sobrepõe */
  col: number
  cols: number
  conflict: boolean
}

/** Posiciona os itens com horário e marca os que se sobrepõem. */
export function layoutDay(items: CalendarItem[]): TimedItem[] {
  const timed = items
    .filter((i) => i.start)
    .map((item) => {
      const start = toMinutes(item.start!)
      const endRaw = item.end ? toMinutes(item.end) : start + DEFAULT_DURATION
      return {
        item,
        start,
        end: Math.max(endRaw, start + 15),
        col: 0,
        cols: 1,
        conflict: false,
      }
    })
    .sort((a, b) => a.start - b.start || b.end - a.end)
  // grupos de itens que se encostam no tempo
  let group: TimedItem[] = []
  let groupEnd = -1
  const close = () => {
    const colsEnd: number[] = []
    for (const t of group) {
      let c = colsEnd.findIndex((e) => e <= t.start)
      if (c === -1) c = colsEnd.length
      colsEnd[c] = t.end
      t.col = c
    }
    for (const t of group) {
      t.cols = colsEnd.length
      t.conflict = group.some((o) => o !== t && o.start < t.end && t.start < o.end)
    }
  }
  for (const t of timed) {
    if (t.start >= groupEnd && group.length) {
      close()
      group = []
    }
    group.push(t)
    groupEnd = Math.max(groupEnd, t.end)
  }
  if (group.length) close()
  return timed
}

export interface Conflict {
  a: CalendarItem
  b: CalendarItem
  from: number
  to: number
}

export function conflictsOf(all: TimedItem[]): Conflict[] {
  // a visita já feita é só um registro: não briga com nada
  const timed = all.filter((t) => t.item.kind !== 'visit')
  const out: Conflict[] = []
  for (let i = 0; i < timed.length; i++)
    for (let j = i + 1; j < timed.length; j++) {
      const x = timed[i]!
      const y = timed[j]!
      if (x.start < y.end && y.start < x.end)
        out.push({
          a: x.item,
          b: y.item,
          from: Math.max(x.start, y.start),
          to: Math.min(x.end, y.end),
        })
    }
  return out
}

/** Horários livres dentro do dia (entre o início e o fim escolhidos), com pelo menos `min` minutos. */
export function freeSlots(timed: TimedItem[], dayStart: number, dayEnd: number, min = 30): { from: number; to: number }[] {
  const busy = timed
    .map((t) => [Math.max(t.start, dayStart), Math.min(t.end, dayEnd)] as const)
    .filter(([a, b]) => b > a)
    .sort((a, b) => a[0] - b[0])
  const out: { from: number; to: number }[] = []
  let cursor = dayStart
  for (const [a, b] of busy) {
    if (a - cursor >= min) out.push({ from: cursor, to: a })
    cursor = Math.max(cursor, b)
  }
  if (dayEnd - cursor >= min) out.push({ from: cursor, to: dayEnd })
  return out
}

export function durationLabel(min: number) {
  const h = Math.floor(min / 60)
  const m = min % 60
  if (!h) return `${m} min`
  return m ? `${h}h${String(m).padStart(2, '0')}` : `${h}h`
}
