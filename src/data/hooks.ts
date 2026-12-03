import { useEffect } from 'react'
import { useMutation, useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query'
import { getAdapter } from './index'
import type { Where } from './adapter'
import type { CollectionName, NewRecord, Patch, RecordOf } from './collections'

/**
 * Hooks genéricos de coleção. TODAS as telas usam estes hooks, então o cache
 * é único: alterar um item no Dashboard atualiza instantaneamente a mesma
 * informação em qualquer outra página aberta.
 */
export const collectionKey = (c: CollectionName, where?: object): QueryKey =>
  where && Object.keys(where).length ? [c, where] : [c]

export function useCollection<C extends CollectionName>(c: C, where?: Where<C>) {
  const qc = useQueryClient()
  useEffect(() => getAdapter().subscribe(c, () => void qc.invalidateQueries({ queryKey: [c] })), [c, qc])
  return useQuery({
    queryKey: collectionKey(c, where),
    queryFn: () => getAdapter().list(c, where),
  })
}

type Snapshot = [QueryKey, unknown][]

export function useInsert<C extends CollectionName>(c: C) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: NewRecord<C>) => getAdapter().insert(c, data),
    onSettled: () => qc.invalidateQueries({ queryKey: [c] }),
  })
}

/** Atualização otimista: a tela muda na hora e volta atrás se o servidor recusar. */
export function useUpdate<C extends CollectionName>(c: C) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Patch<C> }) => getAdapter().update(c, id, patch),
    onMutate: async ({ id, patch }) => {
      await qc.cancelQueries({ queryKey: [c] })
      const snapshot: Snapshot = qc.getQueriesData({ queryKey: [c] })
      qc.setQueriesData<RecordOf<C>[]>({ queryKey: [c] }, (old) =>
        old?.map((r) => ((r as { id: string }).id === id ? { ...r, ...patch } : r)),
      )
      return { snapshot }
    },
    onError: (_e, _v, ctx) => ctx?.snapshot.forEach(([k, d]) => qc.setQueryData(k, d)),
    onSettled: () => qc.invalidateQueries({ queryKey: [c] }),
  })
}

export function useRemove<C extends CollectionName>(c: C) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => getAdapter().remove(c, id),
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: [c] })
      const snapshot: Snapshot = qc.getQueriesData({ queryKey: [c] })
      qc.setQueriesData<RecordOf<C>[]>({ queryKey: [c] }, (old) =>
        old?.filter((r) => (r as { id: string }).id !== id),
      )
      return { snapshot }
    },
    onError: (_e, _v, ctx) => ctx?.snapshot.forEach(([k, d]) => qc.setQueryData(k, d)),
    onSettled: () => qc.invalidateQueries({ queryKey: [c] }),
  })
}
