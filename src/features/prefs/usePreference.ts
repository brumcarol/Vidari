import { useCallback, useRef } from 'react'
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
  // o último valor salvo daqui: duas gravações seguidas (ex.: sair do campo e tocar num botão) não se apagam
  // e a primeira gravação não cria duas preferências com a mesma chave
  const last = useRef<{ key: string; id: string | null; data: Record<string, unknown>; seen: unknown }>({ key, id: null, data: {}, seen: undefined })
  if (last.current.key !== key) last.current = { key, id: null, data: {}, seen: undefined }
  if (rec && last.current.seen !== rec.data) last.current = { key, id: rec.id, data: (rec.data ?? {}) as Record<string, unknown>, seen: rec.data }
  const save = useCallback(
    (patch: Partial<T>) => {
      const cur = last.current
      const data = { ...cur.data, ...patch } as Record<string, unknown>
      if (cur.id) update.mutate({ id: cur.id, patch: { data } })
      const id = cur.id ?? insert.mutate({ key, data })
      last.current = { key, id, data, seen: cur.seen }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key],
  )
  return { value, save, loading: q.isLoading }
}
