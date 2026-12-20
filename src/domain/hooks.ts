import { useMemo } from 'react'
import { useCollection, useInsert, useUpdate } from '@/data/hooks'
import { todayISO } from '@/lib/format'
import { nowISO } from '@/lib/id'
import type { Habit, Task } from './entities'
import { habitDueOn } from './habits'
import { effectiveStatus, STATUSES } from './statuses'
import { priorityRank } from './tasks'
import { askRecord } from './records'

/**
 * Consultas de domínio reutilizadas pelo Dashboard e pelas páginas.
 * Todas leem das mesmas coleções — nunca de cópias.
 */
export function useTasks() {
  const q = useCollection('tasks')
  return { ...q, tasks: q.data ?? [] }
}

export const isOpen = (t: Pick<Task, 'status'>) => !STATUSES[t.status].closed

export function useToggleTask() {
  const update = useUpdate('tasks')
  return (task: Task, done: boolean) => {
    update.mutate({
      id: task.id,
      patch: done ? { status: 'concluido', completedAt: nowISO() } : { status: 'pendente', completedAt: null },
    })
    if (done) askRecord({ kind: 'task', id: task.id, date: todayISO() })
  }
}

/** Tarefas por área, abertas primeiro e ordenadas pelo prazo. */
const taskRank = (t: Task, today: string) => {
  const s = effectiveStatus(t, today)
  return s === 'atrasado' ? 0 : STATUSES[s].closed ? 3 : t.dueDate ? 1 : 2
}

/** Desempate quando ela ainda não escolheu a ordem no ⋮⋮: prioridade e horário. */
export const taskTie = (t: Task) => `${priorityRank(t.priority)}|${t.dueTime ?? '99'}`

export function sortTasksForDisplay(tasks: Task[], today: string) {
  return [...tasks].sort((a, b) => taskRank(a, today) - taskRank(b, today) || (a.dueDate ?? '9').localeCompare(b.dueDate ?? '9') || a.position - b.position || taskTie(a).localeCompare(taskTie(b)))
}

/** Tarefas do mesmo dia trocam de lugar livremente pelo ⋮⋮ (a prioridade e o horário não travam); entre dias, manda o prazo. */
export const taskOrderGroup = (t: Task, today: string) => `${taskRank(t, today)}|${t.dueDate ?? ''}`
export const TASK_ORDER_OUTSIDE = 'Arrastar muda a ordem dentro do mesmo dia. Para mudar o dia, use Editar ou “Adiar 1 dia”.'

/** O hábito tem dia marcado nesta data (diários e semanais em dias fixos). */
export const habitAppliesOn = (h: Pick<Habit, 'weekdays' | 'frequency'>, iso: string) => habitDueOn(h, iso)

export function useHabitsForDay(date: string = todayISO()) {
  const habits = useCollection('habits')
  const logs = useCollection('habit_logs', { date })
  const items = useMemo(
    () =>
      (habits.data ?? [])
        .filter((h) => !h.archived && habitAppliesOn(h, date))
        .sort((a, b) => a.position - b.position)
        .map((h) => ({ habit: h, log: (logs.data ?? []).find((l) => l.habitId === h.id) ?? null })),
    [habits.data, logs.data, date],
  )
  return { items, isLoading: habits.isLoading || logs.isLoading }
}

export function useToggleHabit() {
  const insert = useInsert('habit_logs')
  const update = useUpdate('habit_logs')
  return (habitId: string, date: string, existingLogId: string | null, done: boolean) => {
    // marcado à mão: a marcação passa a ser dela (não é mais “do treino”)
    if (existingLogId) update.mutate({ id: existingLogId, patch: { done, source: null, sourceId: null } })
    else insert.mutate({ habitId, date, done })
    if (done) askRecord({ kind: 'habit', id: habitId, date })
  }
}
