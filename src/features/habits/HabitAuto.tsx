import { useEffect, useRef } from 'react'
import { useCollection, useInsert, useUpdate } from '@/data/hooks'
import type { CollectionMap, CollectionName } from '@/data/collections'
import { habitDueOn, isFlexible } from '@/domain/habits'
import { autoDone, autoStep, type AutoSources } from '@/domain/habit-auto'
import { addDaysISO, dayMonth, localDayOf, todayISO } from '@/lib/format'
import { toast } from '@/design-system/components/Toaster'
import { modalityOf } from '@/domain/modalities'
import { useModalities } from '../health/useModalities'
import { useHabitAuto } from './useHabitAuto'

const EMPTY: never[] = []

/** Marca sozinho os hábitos ligados a uma coisa que ela já registrou, hoje ou nos últimos sete dias. Só entra em ação quando algum hábito pede. */
export function HabitAuto() {
  const { links, ready } = useHabitAuto()
  return ready && Object.values(links).some((l) => l.length) ? <Runner links={links} /> : null
}
function Runner({ links }: { links: Record<string, string[]> }) {
  const today = todayISO()
  let loaded = true
  const useList = <K extends CollectionName>(k: K) => {
    const data = useCollection(k).data
    if (!data) loaded = false
    return (data ?? EMPTY) as CollectionMap[K][]
  }
  const habits = useList('habits')
  const logsQ = useCollection('habit_logs')
  const insert = useInsert('habit_logs')
  const update = useUpdate('habit_logs')
  const mods = useModalities().list
  const src: AutoSources = {
    readings: useList('reading_entries'), books: useList('books'), events: useList('events'), eventLogs: useList('event_logs'), journalDays: useList('journal_days'), journalPages: useList('journal_pages'),
    connections: useList('spiritual_connections'), spirit: useList('spirit_records'), blocks: useList('routine_blocks'), routineLogs: useList('routine_logs'), uses: useList('beauty_uses'), hobbies: useList('hobbies'),
    fitLogs: useList('fit_logs'), sessions: useList('fit_sessions'), modality: (name) => modalityOf(mods, name)?.id, topics: useList('study_topics'), groups: useList('study_groups'),
    therapyEntries: useList('therapy_entries'), therapySessions: useList('therapy_sessions'), poems: useList('poems'), fragments: useList('poem_fragments'),
    meals: useList('food_meals'), meds: useList('health_meds'), medLogs: useList('health_med_logs'), houseTasks: useList('house_tasks'),
  }
  const logs = logsQ.data
  // hoje e a última semana: registrar hoje a leitura de ontem também marca o hábito de ontem (31/12)
  const steps = !logs ? [] : Array.from({ length: 8 }, (_, i) => addDaysISO(today, -i)).flatMap((day) => {
    const done = autoDone(src, day)
    return habits.flatMap((h) => {
      const keys = links[h.id]
      if (!keys?.length || h.archived || h.deletedAt || (!isFlexible(h) && !habitDueOn(h, day)) || (h.createdAt && day < localDayOf(h.createdAt))) return []
      const log = logs.find((l) => l.habitId === h.id && l.date === day && !l.deletedAt)
      const step = autoStep(keys.some((k) => done.has(k)), log)
      // só desmarca com tudo carregado: uma lista que ainda não chegou não é prova de que ela não fez
      return step && (step !== 'desmarcar' || loaded) ? [{ h, log, step, day }] : []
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
