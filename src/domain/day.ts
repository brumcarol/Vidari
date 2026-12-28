import { useMemo } from 'react'
import { useCollection, useInsert, useUpdate } from '@/data/hooks'
import { occursOn } from '@/lib/recurrence'
import { addDaysISO, todayISO, toISODateInTZ } from '@/lib/format'
import type { CalendarEvent, CalendarView, RoutineBlock } from './entities'
import { routineDueOn } from './routine'
import { perDayOf, stepTimes, timesDone } from './house'
import { showsIn } from './calendar-rules'
import { usesAfterCheck } from './beauty-ask'
import { askRecord } from './records'

/**
 * Consultas "do dia" compartilhadas pelo Dashboard, mini calendário e
 * (futuramente) pelas páginas de Calendário, Rotina e Espiritualidade.
 */

const byTime = (a?: string | null, b?: string | null) => (a ?? '00:00').localeCompare(b ?? '00:00')

/** Aparece nesta visão do Calendário? (automático pela repetição, ou a escolha manual) */
export const eventShowsIn = (e: Pick<CalendarEvent, 'views' | 'recurrence'>, view: CalendarView) => showsIn(e, view)

/**
 * Compromissos de uma data: pontuais daquele dia + recorrências que caem nele.
 * Com `view`, só os que a usuária escolheu mostrar nessa visão.
 */
export function eventsOn(events: CalendarEvent[], iso: string, view?: CalendarView) {
  return events.filter((e) => occursOn(e, iso) && (!view || eventShowsIn(e, view))).sort((a, b) => (a.allDay === b.allDay ? byTime(a.startTime, b.startTime) : a.allDay ? -1 : 1))
}

/** Compromissos de um dia como aparecem na visão diária (Agenda de hoje, mini página do dia). */
export function useEventsForDay(iso: string = todayISO()) {
  const q = useCollection('events')
  const events = useMemo(() => eventsOn(q.data ?? [], iso, 'dia'), [q.data, iso])
  return { events, all: q.data ?? [], isLoading: q.isLoading }
}

/** A atividade da rotina cai nesta data? (dias fixos; as soltas ficam na página Rotina) */
export const routineAppliesOn = (b: RoutineBlock, iso: string) => routineDueOn(b, iso)

/**
 * A atividade é de Casa ou de Beleza e por isso fica só no bloco dela na página principal, não na Rotina geral (pedido de 13/12):
 * Casa = veio do Catálogo de cômodos (Rotina da casa); Beleza = atividade com o pilar Beleza, a não ser que tenha mini rotina
 * (ex.: a Rotina matinal), que continua na Rotina, ou que veio das Tarefas de beleza (`beautyTaskId`).
 */
export const isBeautyRoutine = (b: Pick<RoutineBlock, 'houseTaskId' | 'pillar' | 'steps' | 'beautyTaskId'>) => !!b.beautyTaskId || (!b.houseTaskId && b.pillar === 'beleza' && !b.steps?.some((st) => !!st.miniId))
export const isOwnModuleRoutine = (b: Pick<RoutineBlock, 'houseTaskId' | 'pillar' | 'steps' | 'beautyTaskId'>) => !!b.houseTaskId || isBeautyRoutine(b)

/** Na página inicial, cada coisa só no seu bloco (28/12): Casa, Beleza, Espiritualidade e Treinos não entram no bloco Rotina. */
export const inBeautyBlock = (b: Pick<RoutineBlock, 'houseTaskId' | 'pillar' | 'beautyTaskId'> & { spiritual?: boolean }) => !b.houseTaskId && (!!b.beautyTaskId || b.pillar === 'beleza')
export const inSpiritBlock = (b: Pick<RoutineBlock, 'houseTaskId' | 'pillar' | 'beautyTaskId' | 'spiritual'>) => !b.houseTaskId && !inBeautyBlock(b) && (!!b.spiritual || b.pillar === 'espiritualidade')
export const hasOwnBlock = (b: Pick<RoutineBlock, 'houseTaskId' | 'pillar' | 'beautyTaskId' | 'spiritual'>) => !!b.houseTaskId || inBeautyBlock(b) || inSpiritBlock(b)

/** Atividades da rotina de uma data, com o registro de conclusão daquele dia. */
export function useRoutineForDay(iso: string = todayISO()) {
  const blocks = useCollection('routine_blocks')
  const logs = useCollection('routine_logs', { date: iso })
  const items = useMemo(
    () =>
      (blocks.data ?? [])
        .filter((b) => routineAppliesOn(b, iso))
        .sort((a, b) => byTime(a.startTime, b.startTime) || a.position - b.position)
        .map((block) => ({
          block,
          log: (logs.data ?? []).find((l) => l.routineBlockId === block.id) ?? null,
        })),
    [blocks.data, logs.data, iso],
  )
  return { items, isLoading: blocks.isLoading || logs.isLoading }
}

/**
 * A de todo dia que ficou para trás ontem não vira outra linha: quem faz hoje marca os dois dias (28/12).
 * Devolve ontem, se é o caso; null se não.
 */
export function dailyCatchUp(b: Pick<RoutineBlock, 'id' | 'frequency' | 'onlyDate' | 'exdates' | 'weekdays' | 'monthDays' | 'createdAt'> | undefined, logs: { routineBlockId: string; date: string; done: boolean }[], date: string) {
  if (!b || b.onlyDate || (b.frequency ?? 'diario') !== 'diario' || date !== todayISO()) return null
  const before = addDaysISO(date, -1)
  if (!routineDueOn(b as RoutineBlock, before) || (b.createdAt && toISODateInTZ(new Date(b.createdAt)) > before)) return null
  return logs.some((l) => l.routineBlockId === b.id && l.date === before && l.done) ? null : before
}
/** os dias de ontem marcados junto com hoje nesta visita: desmarcar hoje desfaz também */
const caughtUp = new Set<string>()

export function useToggleRoutine() {
  const insert = useInsert('routine_logs')
  const update = useUpdate('routine_logs')
  const blocks = useCollection('routine_blocks').data
  const logs = useCollection('routine_logs').data
  /**
   * `stepsDone`: os passos feitos naquele dia (quando a atividade tem passos).
   * Atividade de várias vezes no dia (ex.: lavar a louça 3 vezes): marcar soma uma vez e só fica feita na última;
   * desmarcar uma feita tira uma vez.
   */
  return (routineBlockId: string, date: string, existingLogId: string | null, done: boolean, stepsDone?: string[]) => {
    const extra: { stepsDone?: string[]; times?: number } = stepsDone ? { stepsDone } : {}
    const block = blocks?.find((b) => b.id === routineBlockId)
    const per = block ? perDayOf(block) : 1
    if (per > 1) {
      const log = existingLogId ? logs?.find((l) => l.id === existingLogId) : logs?.find((l) => l.routineBlockId === routineBlockId && l.date === date && !l.deletedAt)
      const next = stepTimes(per, timesDone(log, per), done)
      done = next.done
      extra.times = next.times
      if (!existingLogId && log) existingLogId = log.id
    }
    const prev = existingLogId ? logs?.find((l) => l.id === existingLogId) : logs?.find((l) => l.routineBlockId === routineBlockId && l.date === date && !l.deletedAt)
    if (existingLogId) update.mutate({ id: existingLogId, patch: { done, ...extra } })
    else insert.mutate({ routineBlockId, date, done, ...extra })
    const both = `${routineBlockId}:${date}`
    if (done) {
      const before = dailyCatchUp(block, logs ?? [], date)
      if (before) {
        const old = logs?.find((l) => l.routineBlockId === routineBlockId && l.date === before && !l.deletedAt)
        const patch = { done: true, ...(per > 1 ? { times: per } : {}) }
        if (old) update.mutate({ id: old.id, patch })
        else insert.mutate({ routineBlockId, date: before, ...patch })
        caughtUp.add(both)
      }
    } else if (caughtUp.delete(both)) {
      const old = logs?.find((l) => l.routineBlockId === routineBlockId && l.date === addDaysISO(date, -1) && !l.deletedAt)
      if (old) update.mutate({ id: old.id, patch: { done: false, ...(per > 1 ? { times: 0 } : {}) } })
    }
    if (done) askRecord({ kind: 'routine', id: routineBlockId, date })
    // Beleza: cada check do cuidado conta 1 uso de cada produto dele; desmarcar tira
    usesAfterCheck(block, date, per > 1 ? (extra.times ?? 0) - timesDone(prev, per) : (done ? 1 : 0) - (prev?.done ? 1 : 0))
  }
}

/** Conexões espirituais registradas numa data. */
export function useSpiritualForDay(iso: string = todayISO()) {
  const q = useCollection('spiritual_connections', { date: iso })
  const items = useMemo(() => [...(q.data ?? [])].sort((a, b) => byTime(a.time, b.time)), [q.data])
  return { items, isLoading: q.isLoading }
}
