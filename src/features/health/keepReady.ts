import { useInsert } from '@/data/hooks'
import type { FitExercise } from '@/domain/entities'
import { readyRecord } from '@/domain/exercises'
import type { Movement } from '@/domain/movement/library'
import { useModalities } from './useModalities'
import { nowISO } from '@/lib/id'

/** Guarda um exercício pronto no catálogo dela e devolve ele já como dela. */
export function useKeepReady() {
  const insert = useInsert('fit_exercises')
  const { list } = useModalities()
  return (m: Movement): FitExercise => {
    const rec = readyRecord(m, list)
    const now = nowISO()
    return { ...rec, id: insert.mutate(rec), createdAt: now, updatedAt: now } as FitExercise
  }
}
