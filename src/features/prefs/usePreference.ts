import { useCallback, useEffect, useRef } from 'react'
import { useCollection, useInsert, useUpdate } from '@/data/hooks'

const EMPTY: never[] = []
/**
 * Uma preferência guardada por chave (tabela `preferences`): cores e etiquetas da Lua, perguntas próprias das
 * avaliações, jeito de escrever… `value` já vem com o padrão por baixo; `save` grava só o que mudou.
 */
export function usePreference<T extends Record<string, unknown>>(key: string, fallback: T) {
  const q = useCollection('preferences')
  const insert = useInsert('preferences')
  const update = useUpdate('preferences')
  // se dois aparelhos criaram a mesma preferência, a mais antiga é a que vale e o que só a outra tem aparece por baixo (31/12)
  const all = (q.data ?? EMPTY).filter((p) => p.key === key && !p.deletedAt)
  const rec = all.length > 1 ? [...all].sort((a, b) => (a.createdAt ?? '').localeCompare(b.createdAt ?? '') || a.id.localeCompare(b.id))[0] : all[0]
  const extra = all.length > 1 ? Object.assign({}, ...all.filter((p) => p !== rec).map((p) => p.data ?? {})) : null
  const value = { ...fallback, ...(extra as Partial<T> | null), ...((rec?.data ?? {}) as Partial<T>) } as T
  // o último valor salvo daqui: duas gravações seguidas (ex.: sair do campo e tocar num botão) não se apagam
  // e a primeira gravação não cria duas preferências com a mesma chave
  const last = useRef<{ key: string; id: string | null; data: Record<string, unknown>; seen: unknown }>({ key, id: null, data: {}, seen: undefined })
  if (last.current.key !== key) last.current = { key, id: null, data: {}, seen: undefined }
  if (rec && last.current.seen !== rec.data) last.current = { key, id: rec.id, data: { ...extra, ...(rec.data ?? {}) } as Record<string, unknown>, seen: rec.data }
  // mudou antes de os dados chegarem: espera por eles, para não criar uma segunda por cima da que já existe
  const ready = useRef(false), waiting = useRef<Partial<T> | null>(null)
  ready.current = q.data !== undefined
  const save = useCallback(
    (patch: Partial<T>) => {
      if (!ready.current) return void (waiting.current = { ...waiting.current, ...patch })
      const cur = last.current
      const data = { ...cur.data, ...patch } as Record<string, unknown>
      if (cur.id) update.mutate({ id: cur.id, patch: { data } })
      const id = cur.id ?? insert.mutate({ key, data })
      last.current = { key, id, data, seen: cur.seen }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key],
  )
  const loaded = q.data !== undefined
  useEffect(() => {
    if (!loaded || !waiting.current) return
    const w = waiting.current
    waiting.current = null
    save(w)
  }, [loaded, save])
  return { value, save, loading: q.isLoading, ready: loaded }
}
