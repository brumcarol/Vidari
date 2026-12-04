import { useMemo } from 'react'
import { useCollection } from '@/data/hooks'
import type { GoalSources } from '@/domain/goals'

const EMPTY: never[] = []

/** Metas, projetos e tudo de onde as metas contam sozinhas. */
export function useGoals() {
  const goals = useCollection('goals')
  const projects = useCollection('projects')
  const habits = useCollection('habits')
  const habitLogs = useCollection('habit_logs')
  const routine = useCollection('routine_blocks')
  const routineLogs = useCollection('routine_logs')
  const tasks = useCollection('tasks')
  const houseTasks = useCollection('house_tasks')
  const books = useCollection('books')
  const titles = useCollection('titles')
  const places = useCollection('places')
  const hobbies = useCollection('hobbies')
  const src: GoalSources = useMemo(
    () => ({
      habits: habits.data ?? EMPTY,
      habitLogs: habitLogs.data ?? EMPTY,
      routine: routine.data ?? EMPTY,
      routineLogs: routineLogs.data ?? EMPTY,
      tasks: tasks.data ?? EMPTY,
      houseTasks: houseTasks.data ?? EMPTY,
      books: books.data ?? EMPTY,
      titles: titles.data ?? EMPTY,
      places: places.data ?? EMPTY,
      hobbies: hobbies.data ?? EMPTY,
    }),
    [habits.data, habitLogs.data, routine.data, routineLogs.data, tasks.data, houseTasks.data, books.data, titles.data, places.data, hobbies.data],
  )
  return {
    goals: goals.data ?? EMPTY,
    projects: projects.data ?? EMPTY,
    src,
    isLoading: goals.isLoading || projects.isLoading,
  }
}
