import { useMemo } from 'react'
import { useCollection, useInsert, useUpdate } from '@/data/hooks'
import { todayISO } from '@/lib/format'
import { nowISO } from '@/lib/id'
import type { Habit, Task } from './entities'
import { habitDueOn } from './habits'
import { effectiveStatus, STATUSES } from './statuses'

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
  return (task: Task, done: boolean) =>
    update.mutate({
      id: task.id,
      patch: done ? { status: 'concluido', completedAt: nowISO() } : { status: 'pendente', completedAt: null },
    })
}

/** Tarefas por área, abertas primeiro e ordenadas pelo prazo. */
export function sortTasksForDisplay(tasks: Task[], today: string) {
  const rank = (t: Task) => {
    const s = effectiveStatus(t, today)
    return s === 'atrasado' ? 0 : STATUSES[s].closed ? 3 : t.dueDate ? 1 : 2
  }
  return [...tasks].sort((a, b) => rank(a) - rank(b) || (a.dueDate ?? '9').localeCompare(b.dueDate ?? '9') || a.position - b.position)
}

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
    if (existingLogId) update.mutate({ id: existingLogId, patch: { done } })
    else insert.mutate({ habitId, date, done })
  }
}
