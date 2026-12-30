import { FAV_PREFS, type FavPrefs } from './favorites'
import { useFinishEdition } from './favorites-hooks'
import { PLAN_PREFS, type PlanPrefs } from './planning'
import { useFinishCycle } from './planning-hooks'
import { useMemo } from 'react'
import { useCollection, useInsert, useUpdate } from '@/data/hooks'
import { enqueue } from '@/data/write-queue'
import { toast } from '@/design-system/components/Toaster'
import { nowISO } from '@/lib/id'
import { habitOnFinish, habitOnLogRemoved } from './health'
import { TRIP_RELATION, type CalendarData, type CalendarItem } from './calendar'
import type { Task } from './entities'
import { useToggleRoutine } from './day'
import { useToggleHabit, useToggleTask } from './hooks'
import { useMealAsk } from './meal-ask'
import { isRecurring, logFor } from './tasks'
import { askRecord } from './records'

const EMPTY: never[] = []

/** Tudo o que o Calendário e a mini página do dia leem, de uma vez. */
export function useCalendarData(): { data: CalendarData; isLoading: boolean } {
  const events = useCollection('events')
  const eventLogs = useCollection('event_logs')
  const tasks = useCollection('tasks')
  const taskLogs = useCollection('task_logs')
  const routine = useCollection('routine_blocks')
  const routineLogs = useCollection('routine_logs')
  const habits = useCollection('habits')
  const habitLogs = useCollection('habit_logs')
  const houseTasks = useCollection('house_tasks')
  const houseRooms = useCollection('house_rooms')
  const fitSessions = useCollection('fit_sessions')
  const fitLogs = useCollection('fit_logs')
  const foodMeals = useCollection('food_meals')
  const foodItems = useCollection('food_items')
  const shopLists = useCollection('shop_lists')
  const places = useCollection('places')
  const healthItems = useCollection('health_items')
  const spiritNodes = useCollection('spirit_nodes')
  const spiritRecords = useCollection('spirit_records')
  const favEditions = useCollection('fav_editions')
  const preferences = useCollection('preferences')
  const favPref = preferences.data?.find((p) => p.key === 'favoritos-do-mes' && !p.deletedAt)?.data
  const planCycles = useCollection('plan_cycles')
  const people = useCollection('people')
  const documents = useCollection('documents')
  const trips = useCollection('trips')
  const planPref = preferences.data?.find((p) => p.key === 'planejamento' && !p.deletedAt)?.data
  const links = useCollection('entity_links')
  const tripLinks = useMemo(() => (links.data ?? EMPTY).filter((l) => l.relation === TRIP_RELATION), [links.data])
  const data = useMemo(
    () => ({
      events: events.data ?? EMPTY,
      // antes da migração, a tabela pode não existir: segue sem registros
      eventLogs: eventLogs.data ?? EMPTY,
      tasks: tasks.data ?? EMPTY,
      // antes da migração das tarefas repetidas, a tabela pode não existir: segue sem registros
      taskLogs: taskLogs.data ?? EMPTY,
      routine: routine.data ?? EMPTY,
      routineLogs: routineLogs.data ?? EMPTY,
      habits: habits.data ?? EMPTY,
      habitLogs: habitLogs.data ?? EMPTY,
      houseTasks: houseTasks.data ?? EMPTY,
      houseRooms: houseRooms.data ?? EMPTY,
      fitSessions: fitSessions.data ?? EMPTY,
      fitLogs: fitLogs.data ?? EMPTY,
      foodMeals: foodMeals.data ?? EMPTY,
      foodItems: foodItems.data ?? EMPTY,
      shopLists: shopLists.data ?? EMPTY,
      places: places.data ?? EMPTY,
      healthItems: healthItems.data ?? EMPTY,
      tripLinks,
      spiritNodes: spiritNodes.data ?? EMPTY,
      spiritRecords: spiritRecords.data ?? EMPTY,
      favEditions: favEditions.data ?? EMPTY,
      favPrefs: { ...FAV_PREFS, ...(favPref as Partial<FavPrefs> | undefined) },
      // antes da migração, a tabela pode não existir: sem planejamentos ainda, só as tarefas calculadas
      planCycles: planCycles.data ?? EMPTY,
      people: people.data ?? EMPTY,
      documents: documents.data ?? EMPTY,
      trips: trips.data ?? EMPTY,
      planPrefs: { ...PLAN_PREFS, ...(planPref as Partial<PlanPrefs> | undefined) },
    }),
    [events.data, eventLogs.data, tasks.data, taskLogs.data, routine.data, routineLogs.data, habits.data, habitLogs.data, houseTasks.data, houseRooms.data, fitSessions.data, fitLogs.data, foodMeals.data, foodItems.data, shopLists.data, places.data, healthItems.data, tripLinks, spiritNodes.data, spiritRecords.data, favEditions.data, favPref, planCycles.data, planPref, people.data, documents.data, trips.data],
  )
  return {
    data,
    isLoading: events.isLoading || tasks.isLoading || routine.isLoading || habits.isLoading,
  }
}

/** Marcar uma tarefa como feita num dia: as repetidas guardam o dia; as outras mudam o status. */
export function useToggleTaskOn() {
  const toggleTask = useToggleTask()
  const logs = useCollection('task_logs').data ?? EMPTY
  const insert = useInsert('task_logs')
  const update = useUpdate('task_logs')
  return (task: Task, date: string, done: boolean) => {
    if (!isRecurring(task)) return toggleTask(task, done)
    const log = logFor(logs, task.id, date)
    if (log) update.mutate({ id: log.id, patch: { done } })
    else insert.mutate({ taskId: task.id, date, done })
    if (done) askRecord({ kind: 'task', id: task.id, date })
  }
}

/** "Feito" de um compromisso num dia. */
export function useToggleEvent() {
  const insert = useInsert('event_logs')
  const update = useUpdate('event_logs')
  return (eventId: string, date: string, logId: string | null, done: boolean) => {
    if (logId) update.mutate({ id: logId, patch: { done } })
    else insert.mutate({ eventId, date, done })
    if (done) askRecord({ kind: 'event', id: eventId, date })
  }
}

/**
 * Check de um treino na Rotina do dia: marca como feito sem o treino guiado (fica no Histórico como “feito”, sem as séries)
 * e marca o hábito ligado. Tirar o check apaga só esse registro rápido; um treino guiado se apaga no Histórico.
 */
export function useToggleWorkout() {
  const sessions = useCollection('fit_sessions').data ?? EMPTY
  const logs = useCollection('fit_logs').data ?? EMPTY
  const habitLogs = useCollection('habit_logs').data ?? EMPTY
  const insertLog = useInsert('fit_logs')
  const insertHabit = useInsert('habit_logs')
  const updateHabit = useUpdate('habit_logs')
  return (sessionId: string, date: string, done: boolean) => {
    const s = sessions.find((x) => x.id === sessionId)
    if (!s) return
    const habitLog = s.habitId ? habitLogs.find((l) => l.habitId === s.habitId && l.date === date && !l.deletedAt) : undefined
    const dayLogs = logs.filter((l) => !l.deletedAt && l.sessionId === sessionId && l.date === date)
    if (done) {
      if (dayLogs.length) return
      const id = insertLog.mutate({ sessionId, sessionName: s.name, modality: s.modality ?? null, date, startedAt: null, finishedAt: nowISO(), seconds: null, status: 'concluido', feeling: null, difficulties: null, notes: null, entries: [] })
      if (s.habitId) {
        const what = habitOnFinish(habitLog)
        if (what === 'criar') insertHabit.mutate({ habitId: s.habitId, date, done: true, source: 'treino', sourceId: id })
        else if (what === 'marcar') updateHabit.mutate({ id: habitLog!.id, patch: { done: true, source: 'treino', sourceId: id } })
      }
      return
    }
    const quick = dayLogs.filter((l) => !l.entries.length)
    if (!quick.length) {
      if (dayLogs.length) toast({ message: 'Este treino foi feito com o “Iniciar treino”. Para apagar, use Saúde › Treinos › Histórico.' })
      return
    }
    const now = nowISO()
    for (const l of quick) {
      enqueue('fit_logs', 'remove', l.id, { ...l, deletedAt: now })
      if (s.habitId) {
        const others = logs.filter((x) => !x.deletedAt && x.date === date && !quick.includes(x) && sessions.find((y) => y.id === x.sessionId)?.habitId === s.habitId).map((x) => x.id)
        const r = habitOnLogRemoved(habitLog, l.id, others)
        if (r.action === 'desmarcar') updateHabit.mutate({ id: habitLog!.id, patch: { done: false, source: null, sourceId: null } })
        else if (r.action === 'passar') updateHabit.mutate({ id: habitLog!.id, patch: { sourceId: r.to } })
      }
    }
  }
}

/** Check de qualquer item do Calendário (compromisso, tarefa, rotina ou hábito). */
export function useToggleCalendarItem(tasks: Task[]) {
  const toggleEvent = useToggleEvent()
  const toggleTaskOn = useToggleTaskOn()
  const toggleRoutine = useToggleRoutine()
  const toggleHabit = useToggleHabit()
  const toggleWorkout = useToggleWorkout()
  const updateMeal = useUpdate('food_meals')
  const updateSpirit = useUpdate('spirit_records')
  const finishEdition = useFinishEdition()
  const finishCycle = useFinishCycle()
  return (item: CalendarItem, date: string, done: boolean) => {
    if (item.kind === 'event') toggleEvent(item.id, date, item.logId, done)
    else if (item.kind === 'task') {
      const t = tasks.find((x) => x.id === item.id)
      if (t) toggleTaskOn(t, date, done)
    } else if (item.kind === 'routine') toggleRoutine(item.id, date, item.logId, done)
    else if (item.kind === 'habit') toggleHabit(item.id, date, item.logId, done)
    else if (item.kind === 'workout') toggleWorkout(item.id, date, done)
    else if (item.kind === 'meal') {
      updateMeal.mutate({ id: item.id, patch: { done } })
      useMealAsk.getState().ask(item.id, done)
    }
    else if (item.kind === 'spirit') updateSpirit.mutate({ id: item.id, patch: { done } })
    else if (item.kind === 'fav') finishEdition(item.id, done)
    else if (item.kind === 'plan') finishCycle(item.id, done)
  }
}
