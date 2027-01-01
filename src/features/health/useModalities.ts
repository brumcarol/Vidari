import { useEffect, useMemo } from 'react'
import { readFromServer } from '@/data/sync'
import { enqueue } from '@/data/write-queue'
import { useCollection, useInsert, useUpdate } from '@/data/hooks'
import { nowISO } from '@/lib/id'
import type { FitExercise, FitSession } from '@/domain/entities'
import { MUSCLE_NAMES, readyRecord } from '@/domain/exercises'
import { learnModalityColors, sameModality } from '@/domain/health'
import { BASE_MODALITIES, type Modality } from '@/domain/modalities'
import { fillFlows, flowOf } from '@/domain/movement/flows'
import { movementOf } from '@/domain/movement/library'
import { missingSets } from '@/domain/movement/ready-sets'
import { usePreference } from '../prefs/usePreference'
import type { HealthData } from './parts'

const NONE: Record<string, string[]> = {}

/** As modalidades dela (nome, cor, tipos e partes do corpo) e os tipos marcados em cada exercício ou treino. */
export function useModalities() {
  const pref = usePreference<{ lista: Modality[] }>('treinos-modalidades', { lista: [] })
  const old = usePreference<{ lista?: string[] }>('treinos-musculos', {})
  const picked = usePreference<{ de: Record<string, string[]> }>('treinos-tipos', { de: NONE })
  const saved = pref.value.lista
  const muscles = old.value.lista
  const list = useMemo(() => {
    // a escolha de músculos da musculação que ela já tinha feito continua valendo
    const out = saved.length ? saved : BASE_MODALITIES.map((m) => (m.id === 'Musculação' && muscles ? { ...m, parts: muscles.filter((x) => MUSCLE_NAMES.includes(x)) } : m))
    learnModalityColors(out)
    return out
  }, [saved, muscles])
  return { list, save: (lista: Modality[]) => pref.save({ lista }), chosen: picked.value.de, choose: (id: string, types: string[]) => picked.save({ de: { ...picked.value.de, [id]: types } }) }
}

/** Trocou o nome da modalidade: os exercícios, os treinos e o histórico dela acompanham. */
export function useRenameModality() {
  const logs = useUpdate('fit_logs'), exs = useUpdate('fit_exercises'), ses = useUpdate('fit_sessions')
  return (data: HealthData, from: string, to: string) => {
    for (const x of data.exercises) if (sameModality(x.modality, from)) exs.mutate({ id: x.id, patch: { modality: to } })
    for (const x of data.sessions) if (sameModality(x.modality, from)) ses.mutate({ id: x.id, patch: { modality: to } })
    for (const x of data.logs) if (sameModality(x.modality, from)) logs.mutate({ id: x.id, patch: { modality: to } })
  }
}

/** Os tipos de um treino: os que ela marcou, os do treino conhecido ou os que a maioria das posturas dele tem. */
export function sessionTypes(s: FitSession, exercises: FitExercise[], chosen: Record<string, string[]>): string[] {
  if (chosen[s.id]) return chosen[s.id]!
  const flow = flowOf(s)
  if (flow) return flow.types
  const each = s.items.map((it) => exercises.find((e) => e.id === it.exerciseId)).filter((e): e is FitExercise => !!e).map((e) => chosen[e.id] ?? movementOf(e)?.styles ?? [])
  return [...new Set(each.flat())].filter((t) => each.filter((x) => x.includes(t)).length * 2 > each.length)
}

/**
 * As posturas dos treinos de yoga que ela cadastrou só com o nome (31/12). Entra uma vez em cada treino vazio; se ela esvaziar depois, fica vazio.
 * Espera a leitura chegar do servidor, para não mexer num treino que outro aparelho já preencheu.
 */
export function useFillFlows() {
  const sessions = useCollection('fit_sessions'), exercises = useCollection('fit_exercises')
  const { list } = useModalities()
  const insert = useInsert('fit_exercises'), addSession = useInsert('fit_sessions')
  const sets = usePreference<{ feitos: Record<string, boolean> }>('treinos-postura-prontos', { feitos: {} })
  const done = usePreference<{ feitos: Record<string, boolean> }>('treinos-yoga-posturas', { feitos: {} })
  const ready = done.ready && (['fit_sessions', 'fit_exercises', 'preferences'] as const).every(readFromServer) && !sessions.isFetching && !exercises.isFetching && sessions.isSuccess && exercises.isSuccess
  useEffect(() => {
    if (!ready) return
    const live = (sessions.data ?? []).filter((s) => !s.deletedAt && !s.archived)
    const { keep, items } = fillFlows(live, (exercises.data ?? []).filter((e) => !e.deletedAt), done.value.feitos)
    if (!items.length) {
      // com o yoga em dia, entram os dois treinos de postura que ela pediu (01/01), uma vez só
      const r = missingSets(live, (exercises.data ?? []).filter((e) => !e.deletedAt), sets.value.feitos)
      if (!r.sets.length) return
      r.keep.forEach(({ id, m }, i) => insert.mutate({ ...readyRecord(m, list), id, position: Date.now() + i }))
      const modality = list.find((m) => m.id === 'Postura')?.name ?? 'Postura'
      r.sets.forEach((x, i) => addSession.mutate({ ...x.session, modality, position: Date.now() + i }))
      return sets.save({ feitos: { ...sets.value.feitos, ...Object.fromEntries(r.sets.map((x) => [x.key, true])) } })
    }
    keep.forEach(({ id, m }, i) => insert.mutate({ ...readyRecord(m, list), id, position: Date.now() + i }))
    for (const x of items) enqueue('fit_sessions', 'update', x.session.id, { items: x.items, updatedAt: nowISO() })
    done.save({ feitos: { ...done.value.feitos, ...Object.fromEntries(items.map((x) => [x.session.id, true])) } })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, sessions.data, exercises.data])
}
