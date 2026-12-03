import { useMemo } from 'react'
import { useCollection, useInsert, useUpdate } from '@/data/hooks'
import { occursOn } from '@/lib/recurrence'
import { todayISO, weekdayOfISO } from '@/lib/format'
import type { CalendarEvent, RoutineBlock } from './entities'

/**
 * Consultas "do dia" compartilhadas pelo Dashboard, mini calendário e
 * (futuramente) pelas páginas de Calendário, Rotina e Espiritualidade.
 */

const byTime = (a?: string | null, b?: string | null) => (a ?? '00:00').localeCompare(b ?? '00:00')

/** Compromissos de uma data: pontuais daquele dia + recorrências que caem nele. */
export function eventsOn(events: CalendarEvent[], iso: string) {
  return events.filter((e) => occursOn(e, iso)).sort((a, b) => (a.allDay === b.allDay ? byTime(a.startTime, b.startTime) : a.allDay ? -1 : 1))
}

export function useEventsForDay(iso: string = todayISO()) {
  const q = useCollection('events')
  const events = useMemo(() => eventsOn(q.data ?? [], iso), [q.data, iso])
  return { events, all: q.data ?? [], isLoading: q.isLoading }
}

export const routineAppliesOn = (b: Pick<RoutineBlock, 'weekdays'>, iso: string) => b.weekdays.length === 0 || b.weekdays.includes(weekdayOfISO(iso))

/** Atividades da rotina de uma data, com o registro de conclusão daquele dia. */
export function useRoutineForDay(iso: string = todayISO()) {
  const blocks = useCollection('routine_blocks')
  const logs = useCollection('routine_logs', { date: iso })
  const items = useMemo(
    () =>
      (blocks.data ?? [])
        .filter((b) => routineAppliesOn(b, iso))
        .sort((a, b) => a.startTime.localeCompare(b.startTime) || a.position - b.position)
        .map((block) => ({ block, log: (logs.data ?? []).find((l) => l.routineBlockId === block.id) ?? null })),
    [blocks.data, logs.data, iso],
  )
  return { items, isLoading: blocks.isLoading || logs.isLoading }
}

export function useToggleRoutine() {
  const insert = useInsert('routine_logs')
  const update = useUpdate('routine_logs')
  return (routineBlockId: string, date: string, existingLogId: string | null, done: boolean) => {
    if (existingLogId) update.mutate({ id: existingLogId, patch: { done } })
    else insert.mutate({ routineBlockId, date, done })
  }
}

/** Conexões espirituais registradas numa data. */
export function useSpiritualForDay(iso: string = todayISO()) {
  const q = useCollection('spiritual_connections', { date: iso })
  const items = useMemo(() => [...(q.data ?? [])].sort((a, b) => byTime(a.time, b.time)), [q.data])
  return { items, isLoading: q.isLoading }
}
