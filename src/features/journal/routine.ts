import { useEffect } from 'react'
import { useCollection, useInsert, useRemove, useUpdate } from '@/data/hooks'
import type { RoutineBlock } from '@/domain/entities'
import { usePreference } from '../prefs/usePreference'

/**
 * Os Diários na Rotina (22/12): “Preencher Diário” e “Preencher Diário terapêutico”, todo dia.
 * São atividades comuns da Rotina (check, histórico e recorrência de sempre). Os ids ficam na preferência
 * `diario-rotinas`; ligar de novo não cria outra: se já existe uma atividade com o mesmo nome, ela é usada.
 * O horário fica para ela escolher (sem horário até lá).
 */
export type JournalRoutine = 'diario' | 'terapeutico'
export const JOURNAL_ROUTINE_TITLE: Record<JournalRoutine, string> = { diario: 'Preencher Diário', terapeutico: 'Preencher Diário terapêutico' }
/** Para onde o “Abrir” da Rotina leva. */
export const JOURNAL_ROUTINE_PATH: Record<JournalRoutine, string> = { diario: '/palavras/meu-diario/dia', terapeutico: '/palavras/diario' }

type Prefs = { blocks: Partial<Record<JournalRoutine, string>>; /** já entraram sozinhos uma vez: se ela tirar, não voltam */ auto?: boolean }

const plus = (hhmm: string, min: number) => {
  const t = Math.min(23 * 60 + 59, Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3)) + min)
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`
}

export function useJournalRoutine() {
  const pref = usePreference<Prefs>('diario-rotinas', { blocks: {} })
  const blocksQ = useCollection('routine_blocks')
  const blocks = blocksQ.data ?? []
  const insert = useInsert('routine_blocks')
  const update = useUpdate('routine_blocks')
  const remove = useRemove('routine_blocks')
  const ids = pref.value.blocks ?? {}
  const live = (id?: string) => (id ? (blocks.find((b) => b.id === id && !b.deletedAt) ?? null) : null)
  const blockOf = (k: JournalRoutine): RoutineBlock | null => live(ids[k])
  const create = (k: JournalRoutine) => insert.mutate({ title: JOURNAL_ROUTINE_TITLE[k], startTime: null, endTime: null, frequency: 'diario', weekdays: [], monthDays: [], target: null, exdates: [], spiritual: false, pillar: null, position: Date.now() } as never)
  const setOn = (k: JournalRoutine, on: boolean) => {
    const cur = blockOf(k)
    if (on && !cur) {
      const same = blocks.find((b) => !b.deletedAt && !b.onlyDate && b.title.trim().toLowerCase() === JOURNAL_ROUTINE_TITLE[k].toLowerCase())
      const id = same?.id ?? create(k)
      pref.save({ blocks: { ...ids, [k]: id } })
    } else if (!on && cur) {
      remove.mutate(cur, 'Atividade tirada da rotina')
      const next = { ...ids }
      delete next[k]
      pref.save({ blocks: next })
    }
  }
  const setTime = (k: JournalRoutine, time: string | null) => {
    const b = blockOf(k)
    if (b) update.mutate({ id: b.id, patch: { startTime: time, endTime: time ? plus(time, 20) : null } })
  }
  // os dois entram na Rotina sozinhos, uma vez (23/12)
  const ready = !pref.loading && !!blocksQ.data && !blocksQ.isLoading
  const auto = !!pref.value.auto
  useEffect(() => {
    if (!ready || auto) return
    const next = { ...ids }
    for (const k of ['diario', 'terapeutico'] as const) {
      if (live(next[k])) continue
      const same = blocks.find((b) => !b.deletedAt && !b.onlyDate && b.title.trim().toLowerCase() === JOURNAL_ROUTINE_TITLE[k].toLowerCase())
      next[k] = same?.id ?? create(k)
    }
    pref.save({ blocks: next, auto: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, auto])
  return { blockOf, setOn, setTime }
}

/** Atividade da Rotina que é de um dos Diários: para onde o “Abrir” leva (ou null). */
export function useJournalRoutineLink() {
  const pref = usePreference<Prefs>('diario-rotinas', { blocks: {} })
  const ids = pref.value.blocks ?? {}
  return (blockId: string | undefined | null): string | null => {
    if (!blockId) return null
    if (ids.diario === blockId) return JOURNAL_ROUTINE_PATH.diario
    if (ids.terapeutico === blockId) return JOURNAL_ROUTINE_PATH.terapeutico
    return null
  }
}
