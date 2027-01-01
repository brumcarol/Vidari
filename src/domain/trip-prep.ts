import type { EntityLink, Task, Trip } from './entities'
import { addDaysISO } from '@/lib/format'

/** O que falta antes de viajar (01/01): são pendências de verdade, ligadas à viagem. A da mala tem a relação “mala da viagem”. */
export const PREP = 'antes da viagem', PREP_BAG = 'mala da viagem'
export type Prep = { task: Task; bag: boolean }

export function prepOf(tripId: string, links: EntityLink[], tasks: Task[]): Prep[] {
  const byId = new Map(tasks.filter((t) => !t.deletedAt).map((t) => [t.id, t]))
  const out = new Map<string, Prep>()
  for (const l of links) {
    if (l.deletedAt) continue
    const id = l.fromType === 'tarefa' && l.toType === 'viagem' && l.toId === tripId ? l.fromId : l.fromType === 'viagem' && l.fromId === tripId && l.toType === 'tarefa' ? l.toId : null
    const task = id ? byId.get(id) : undefined
    if (task) out.set(task.id, { task, bag: l.relation === PREP_BAG || !!out.get(task.id)?.bag })
  }
  return [...out.values()].sort((a, b) => Number(a.task.status === 'concluido') - Number(b.task.status === 'concluido') || a.task.position - b.task.position)
}
/** O prazo que ela recebe: a véspera da viagem (nunca um dia que já passou). Sem data, fica sem prazo. */
export function prepDue(trip: Pick<Trip, 'startsOn'>, today: string): string | null {
  if (!trip.startsOn || trip.startsOn < today) return null
  const eve = addDaysISO(trip.startsOn, -1)
  return eve < today ? today : eve
}
/** A viagem mudou de data: as abertas que estavam na véspera vão para a véspera nova. */
export const movePrep = (preps: Prep[], before: Pick<Trip, 'startsOn'>, after: Pick<Trip, 'startsOn'>, today: string) => {
  if (before.startsOn === after.startsOn) return []
  const old = before.startsOn ? addDaysISO(before.startsOn, -1) : null
  return preps.filter(({ task }) => task.status !== 'concluido' && (task.dueDate ?? null) === old).map(({ task }) => ({ id: task.id, dueDate: prepDue(after, today) }))
}
