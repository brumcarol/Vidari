import { useCallback } from 'react'
import { useCollection, useInsert, useUpdate } from '@/data/hooks'

/**
 * Uma preferência guardada por chave (tabela `preferences`): cores e etiquetas da Lua, perguntas próprias das
 * avaliações, jeito de escrever… `value` já vem com o padrão por baixo; `save` grava só o que mudou.
 */
export function usePreference<T extends Record<string, unknown>>(key: string, fallback: T) {
  const q = useCollection('preferences')
  const insert = useInsert('preferences')
  const update = useUpdate('preferences')
  const rec = (q.data ?? []).find((p) => p.key === key && !p.deletedAt)
  const value = { ...fallback, ...((rec?.data ?? {}) as Partial<T>) } as T
  const save = useCallback(
    (patch: Partial<T>) => {
      if (rec) update.mutate({ id: rec.id, patch: { data: { ...(rec.data ?? {}), ...patch } } })
      else insert.mutate({ key, data: patch as Record<string, unknown> })
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rec?.id, rec?.data, key],
  )
  return { value, save, loading: q.isLoading }
}
