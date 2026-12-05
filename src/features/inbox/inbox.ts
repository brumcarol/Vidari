import { useMemo } from 'react'
import { useCollection } from '@/data/hooks'
import type { Task, TaskArea } from '@/domain/entities'
import { isOpen } from '@/domain/hooks'
import type { PillarKey } from '@/domain/pillars'
import { addDaysISO, toISODateInTZ, weekdayOfISO } from '@/lib/format'

/** Itens da Caixa de entrada = tarefas abertas com área "inbox". */
export const isInboxItem = (t: Task) => t.area === 'inbox' && isOpen(t)

export type InboxFilter = 'todos' | 'hoje' | 'semana' | 'parados'
export const INBOX_FILTERS: { value: InboxFilter; label: string }[] = [
  { value: 'todos', label: 'Todas' },
  { value: 'hoje', label: 'Hoje' },
  { value: 'semana', label: 'Esta semana' },
  { value: 'parados', label: 'Parados há mais de 7 dias' },
]
/** Dias sem organizar a partir dos quais o item é considerado "parado". */
export const STALE_DAYS = 7

/** Data (no fuso da usuária) em que o item foi registrado. */
/** Preferência que guarda as tarefas que saíram da Caixa de entrada: id da tarefa → dia em que foi organizada. */
export const ORIGIN_KEY = 'origem-tarefas'

export const capturedOn = (t: Pick<Task, 'createdAt'>) => toISODateInTZ(new Date(t.createdAt))

export const isStale = (t: Pick<Task, 'createdAt'>, today: string) => capturedOn(t) < addDaysISO(today, -STALE_DAYS)

/** Remove acentos e caixa para a busca. */
const fold = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

export function filterInbox(items: Task[], filter: InboxFilter, search: string, today: string): Task[] {
  const weekStart = addDaysISO(today, -weekdayOfISO(today))
  const q = fold(search.trim())
  return items
    .filter((t) => {
      const day = capturedOn(t)
      if (filter === 'hoje' && day !== today) return false
      if (filter === 'semana' && day < weekStart) return false
      if (filter === 'parados' && !isStale(t, today)) return false
      if (q && !fold(`${t.title}\n${t.notes ?? ''}`).includes(q)) return false
      return true
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

/** Destinos de um item organizado como tarefa. */
export type TaskDestination = Exclude<TaskArea, 'inbox'>
export const DESTINATIONS: { value: TaskDestination; label: string; pillar?: PillarKey }[] = [
  { value: 'pendencias', label: 'Pendências' },
  { value: 'casa', label: 'Casa' },
  { value: 'beleza', label: 'Beleza', pillar: 'beleza' },
  { value: 'saude', label: 'Saúde', pillar: 'saude' },
  { value: 'estudos', label: 'Estudos', pillar: 'estudos' },
  { value: 'financas', label: 'Finanças', pillar: 'financas' },
  { value: 'espiritualidade', label: 'Espiritualidade', pillar: 'espiritualidade' },
  { value: 'projetos', label: 'Um projeto (Metas e projetos)' },
]
export const destinationLabel = (d: TaskDestination) => (d === 'projetos' ? 'Metas e projetos' : DESTINATIONS.find((x) => x.value === d)!.label)

export interface OrganizeAsTask {
  destination: TaskDestination
  title: string
  notes: string | null
  pillar: PillarKey | null
  dueDate: string | null
  dueTime: string | null
  projectId: string | null
}

/** Alteração aplicada ao item quando ele vira tarefa de uma página. */
export function taskPatch(o: OrganizeAsTask) {
  return {
    area: o.destination,
    title: o.title,
    notes: o.notes,
    // páginas de pilar já definem o pilar
    pillar: DESTINATIONS.find((d) => d.value === o.destination)?.pillar ?? o.pillar,
    dueDate: o.dueDate,
    dueTime: o.dueDate ? o.dueTime : null,
    projectId: o.destination === 'projetos' ? o.projectId : null,
  }
}

/** Quantidade de itens esperando na Caixa de entrada (usada no menu). */
export function useInboxCount() {
  const data = useCollection('tasks').data
  return useMemo(() => (data ?? []).filter(isInboxItem).length, [data])
}
