import { useCollection, useInsert, useRemove, useUpdate } from '@/data/hooks'
import { CALENDAR_VIEWS, type RoutineBlock } from '@/domain/entities'
import { todayISO } from '@/lib/format'
import { nowISO } from '@/lib/id'
import { usePreference } from '../prefs/usePreference'

/**
 * Revisões do Diário na Rotina (15/12).
 * A diária, a semanal e a mensal podem virar atividades da rotina (aparecem na Rotina e no Calendário, só com o nome).
 * A revisão de uma jornada vira uma pendência quando a jornada é concluída, até ser feita.
 * Os ids ficam na preferência `diario-revisoes` (sem coluna nova no banco).
 */
export type RoutineReview = 'diaria' | 'semanal' | 'mensal'
export type ReviewSchedule = { time: string; weekday?: number; monthDay?: number }
export type ReviewPrefs = {
  /** a atividade da rotina de cada revisão (quando está na rotina) */
  blocks: Partial<Record<RoutineReview, string>>
  schedule: Record<RoutineReview, ReviewSchedule>
  /** a pendência "Revisão da jornada" de cada jornada concluída */
  journeyTasks: Record<string, string>
}

/** Os horários de fábrica: diária todo dia 21:00; semanal domingo 20:00; mensal no último dia do mês 20:00 (31 = último dia). */
export const REVIEW_DEFAULTS: ReviewPrefs = {
  blocks: {},
  schedule: { diaria: { time: '21:00' }, semanal: { time: '20:00', weekday: 0 }, mensal: { time: '20:00', monthDay: 31 } },
  journeyTasks: {},
}

export const REVIEW_BLOCK_TITLE: Record<RoutineReview, string> = { diaria: 'Revisão diária', semanal: 'Revisão semanal', mensal: 'Revisão mensal' }

const plus = (hhmm: string, min: number) => {
  const t = Math.min(23 * 60 + 59, Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3)) + min)
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`
}

/** Os campos da atividade da rotina de uma revisão. */
export function reviewBlockFields(type: RoutineReview, s: ReviewSchedule): Pick<RoutineBlock, 'title' | 'frequency' | 'weekdays' | 'monthDays' | 'target' | 'startTime' | 'endTime'> {
  return {
    title: REVIEW_BLOCK_TITLE[type],
    frequency: type === 'diaria' ? 'diario' : type,
    weekdays: type === 'semanal' ? [s.weekday ?? 0] : [],
    monthDays: type === 'mensal' ? [s.monthDay ?? 31] : [],
    target: null,
    startTime: s.time,
    endTime: plus(s.time, 20),
  }
}

export function useReviewRoutine() {
  const pref = usePreference<ReviewPrefs>('diario-revisoes', REVIEW_DEFAULTS)
  const blocks = useCollection('routine_blocks').data ?? []
  const tasks = useCollection('tasks').data ?? []
  const insertBlock = useInsert('routine_blocks')
  const updateBlock = useUpdate('routine_blocks')
  const removeBlock = useRemove('routine_blocks')
  const insertTask = useInsert('tasks')
  const updateTask = useUpdate('tasks')
  const value = { ...REVIEW_DEFAULTS, ...pref.value, schedule: { ...REVIEW_DEFAULTS.schedule, ...pref.value.schedule } }

  /** A atividade da rotina da revisão (se ainda existe: ela pode ter sido excluída na Rotina). */
  const blockOf = (type: RoutineReview) => {
    const id = value.blocks[type]
    return id ? (blocks.find((b) => b.id === id && !b.deletedAt) ?? null) : null
  }

  const setOn = (type: RoutineReview, on: boolean) => {
    const b = blockOf(type)
    if (on && !b) {
      const id = insertBlock.mutate({ ...reviewBlockFields(type, value.schedule[type]), spiritual: false, pillar: null, exdates: [], position: Date.now() })
      pref.save({ blocks: { ...value.blocks, [type]: id } })
    } else if (!on && b) {
      removeBlock.mutate(b, 'Revisão tirada da rotina')
      const next = { ...value.blocks }
      delete next[type]
      pref.save({ blocks: next })
    }
  }

  const setSchedule = (type: RoutineReview, patch: Partial<ReviewSchedule>) => {
    const s = { ...value.schedule[type], ...patch }
    pref.save({ schedule: { ...value.schedule, [type]: s } })
    const b = blockOf(type)
    if (b) updateBlock.mutate({ id: b.id, patch: reviewBlockFields(type, s) })
  }

  /** A pendência da revisão de uma jornada (a que ainda não foi feita). */
  const journeyTask = (journey: string) => {
    const id = value.journeyTasks[journey]
    return id ? (tasks.find((t) => t.id === id && !t.deletedAt) ?? null) : null
  }

  /** Ao concluir uma jornada: cria a pendência “Revisão da jornada …” para hoje (uma só por jornada). */
  const onJourneyDone = (journey: string, title: string) => {
    if (journeyTask(journey)) return
    const id = insertTask.mutate({
      title: `Revisão da jornada “${title}”`,
      notes: 'Do Diário terapêutico: abra Diário › Revisões › Por jornada. Fica aqui até você fazer.',
      area: 'pendencias',
      pillar: null,
      status: 'pendente',
      priority: null,
      dueDate: todayISO(),
      dueTime: null,
      recurrence: null,
      views: [...CALENDAR_VIEWS],
      completedAt: null,
      position: 0,
    })
    pref.save({ journeyTasks: { ...value.journeyTasks, [journey]: id } })
  }

  /** Fez a revisão da jornada: a pendência fica concluída. */
  const onJourneyReviewed = (journey: string) => {
    const t = journeyTask(journey)
    if (t && t.status !== 'concluido') updateTask.mutate({ id: t.id, patch: { status: 'concluido', completedAt: nowISO() } })
  }

  return { value, blockOf, setOn, setSchedule, journeyTask, onJourneyDone, onJourneyReviewed, loading: pref.loading }
}
