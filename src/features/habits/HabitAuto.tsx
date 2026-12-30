import { useEffect, useRef } from 'react'
import { useCollection, useInsert, useUpdate } from '@/data/hooks'
import type { CollectionMap, CollectionName } from '@/data/collections'
import { habitDueOn, isFlexible } from '@/domain/habits'
import { autoDone, autoStep, type AutoSources } from '@/domain/habit-auto'
import { addDaysISO, dayMonth, localDayOf, todayISO } from '@/lib/format'
import { toast } from '@/design-system/components/Toaster'
import { useHabitAuto } from './useHabitAuto'

const EMPTY: never[] = []
const useList = <K extends CollectionName>(k: K) => (useCollection(k).data ?? EMPTY) as CollectionMap[K][]

/** Marca sozinho os hábitos ligados a uma coisa que ela já registrou, hoje ou nos últimos sete dias. Só entra em ação quando algum hábito pede. */
export function HabitAuto() {
  const { map } = useHabitAuto()
  return Object.keys(map).length ? <Runner map={map} /> : null
}
function Runner({ map }: { map: ReturnType<typeof useHabitAuto>['map'] }) {
  const today = todayISO()
  const habits = useList('habits')
  const logsQ = useCollection('habit_logs')
  const insert = useInsert('habit_logs')
  const update = useUpdate('habit_logs')
  const src: AutoSources = {
    readings: useList('reading_entries'), books: useList('books'), events: useList('events'), eventLogs: useList('event_logs'), journalDays: useList('journal_days'), journalPages: useList('journal_pages'),
    connections: useList('spiritual_connections'), spirit: useList('spirit_records'), blocks: useList('routine_blocks'), routineLogs: useList('routine_logs'), uses: useList('beauty_uses'), hobbies: useList('hobbies'),
  }
  const logs = logsQ.data
  // hoje e a última semana: registrar hoje a leitura de ontem também marca o hábito de ontem (31/12)
  const steps = !logs ? [] : Array.from({ length: 8 }, (_, i) => addDaysISO(today, -i)).flatMap((day) => {
    const done = autoDone(src, day)
    return habits.flatMap((h) => {
    const kind = map[h.id]
    if (!kind || h.archived || h.deletedAt || (!isFlexible(h) && !habitDueOn(h, day)) || (h.createdAt && day < localDayOf(h.createdAt))) return []
    const log = logs.find((l) => l.habitId === h.id && l.date === day && !l.deletedAt)
    const step = autoStep(done.has(kind), log)
    return step ? [{ h, log, step, day }] : []
    })
  })
  const sig = steps.map((s) => `${s.h.id}:${s.day}:${s.step}`).join('|')
  // o que já foi pedido nesta volta não é pedido de novo enquanto a gravação não chega
  const last = useRef('')
  useEffect(() => {
    if (!sig) return void (last.current = '')
    if (sig === last.current) return
    last.current = sig
    for (const { h, log, step, day } of steps) {
      if (step === 'criar') insert.mutate({ habitId: h.id, date: day, done: true, source: 'auto' })
      else if (log) update.mutate({ id: log.id, patch: step === 'marcar' ? { done: true, source: 'auto' } : { done: false, source: 'auto-off' } })
      if (step !== 'desmarcar') toast({ message: `Hábito marcado: ${h.name}${day === today ? '' : `, em ${dayMonth(day)}`}.` })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig])
  return null
}
