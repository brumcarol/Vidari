import { useMemo } from 'react'
import type { CalendarData } from '@/domain/calendar'
import { useCalendarData } from '@/domain/calendar-hooks'

const NONE: never[] = []

/**
 * Os dados da Casa no formato das visualizações do app (Calendário, Agenda, Corrente…):
 * só a rotina da casa e as tarefas soltas da área Casa. Nunca cópias.
 */
export function useHouseViewData(): CalendarData {
  const { data } = useCalendarData()
  return useMemo(() => {
    const routine = data.routine.filter((b) => !!b.houseTaskId)
    const ids = new Set(routine.map((b) => b.id))
    const tasks = data.tasks.filter((t) => t.area === 'casa')
    const tids = new Set(tasks.map((t) => t.id))
    return {
      events: NONE,
      eventLogs: NONE,
      tasks,
      taskLogs: data.taskLogs.filter((l) => tids.has(l.taskId)),
      routine,
      routineLogs: data.routineLogs.filter((l) => ids.has(l.routineBlockId)),
      habits: NONE,
      habitLogs: NONE,
      houseTasks: data.houseTasks,
      houseRooms: data.houseRooms,
    }
  }, [data])
}
