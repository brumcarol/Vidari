import { useEffect, useMemo } from 'react'
import { useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query'
import { newId, nowISO } from '@/lib/id'
import { getAdapter } from './index'
import type { Where } from './adapter'
import type { CollectionName, NewRecord, Patch, RecordOf } from './collections'
import { applyOps, enqueue, useWriteQueue } from './write-queue'
import { toast } from '@/design-system/components/Toaster'

/**
 * Hooks de dados usados por TODAS as telas.
 * - Leitura: um único cache compartilhado + alterações pendentes da fila por cima.
 * - Escrita: sempre pela fila de gravação (salvamento automático, sem botão).
 * - Mudanças de outros aparelhos chegam em tempo real.
 */
export const collectionKey = (c: CollectionName, where?: object): QueryKey =>
  where && Object.keys(where).length ? [c, where] : [c]

export function useCollection<C extends CollectionName>(c: C, where?: Where<C>) {
  const qc = useQueryClient()
  useEffect(() => getAdapter().subscribe(c, () => void qc.invalidateQueries({ queryKey: [c] })), [c, qc])
  const q = useQuery({ queryKey: collectionKey(c, where), queryFn: () => getAdapter().list(c, where) })
  const queue = useWriteQueue((s) => s.queue)
  const whereKey = JSON.stringify(where ?? {})
  const data = useMemo(() => {
    if (!q.data) return q.data
    const ops = queue.filter((o) => o.collection === c)
    if (!ops.length) return q.data
    return applyOps(q.data as unknown as { id: string }[], ops, where && Object.keys(where).length ? (where as Record<string, unknown>) : undefined) as unknown as RecordOf<C>[]
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q.data, queue, c, whereKey])
  return { ...q, data }
}

/** Criar: aparece na hora e é salvo automaticamente. Retorna o id do novo item. */
export function useInsert<C extends CollectionName>(c: C) {
  return {
    mutate: (data: NewRecord<C>) => {
      const id = data.id ?? newId()
      const now = nowISO()
      enqueue(c, 'insert', id, { ...data, id, createdAt: now, updatedAt: now })
      return id
    },
  }
}

/** Editar: aparece na hora; várias edições seguidas do mesmo item viram um único envio. */
export function useUpdate<C extends CollectionName>(c: C) {
  return {
    mutate: ({ id, patch }: { id: string; patch: Patch<C> }) => enqueue(c, 'update', id, { ...patch, updatedAt: nowISO() }),
  }
}

/**
 * Excluir: vai para a Lixeira (recuperável por 30 dias) e mostra "Desfazer".
 * `label` aparece na mensagem, ex.: "Tarefa excluída".
 */
export function useRemove<C extends CollectionName>(c: C) {
  return {
    mutate: (record: RecordOf<C>, label = 'Item excluído') => {
      const rec = record as unknown as { id: string }
      enqueue(c, 'remove', rec.id, { ...(record as object) })
      toast({ message: `${label}. Ele fica na Lixeira por 30 dias.`, action: { label: 'Desfazer', onClick: () => enqueue(c, 'restore', rec.id, { ...(record as object) }) } })
    },
  }
}

/** Restaurar da Lixeira. */
export function useRestore<C extends CollectionName>(c: C) {
  return { mutate: (record: RecordOf<C>) => enqueue(c, 'restore', (record as unknown as { id: string }).id, { ...(record as object) }) }
}
