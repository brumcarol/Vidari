import { useInsert } from '@/data/hooks'
import type { FitExercise } from '@/domain/entities'
import { readyRecord } from '@/domain/exercises'
import type { Movement } from '@/domain/movement/library'
import { nowISO } from '@/lib/id'

/** Guarda um exercício pronto no catálogo dela e devolve ele já como dela. */
export function useKeepReady() {
  const insert = useInsert('fit_exercises')
  return (m: Movement): FitExercise => {
    const rec = readyRecord(m)
    const now = nowISO()
    return { ...rec, id: insert.mutate(rec), createdAt: now, updatedAt: now } as FitExercise
  }
}
