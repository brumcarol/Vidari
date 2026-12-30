import { useEffect, useMemo } from 'react'
import { useQuery, useQueryClient, type QueryClient, type QueryKey } from '@tanstack/react-query'
import { useShallow } from 'zustand/react/shallow'
import { newId, nowISO } from '@/lib/id'
import { getAdapter } from './index'
import { alreadyHere, loadRows } from './sync'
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

/**
 * Uma escuta "ao vivo" só por coleção, dividida entre todas as partes da tela que leem a coleção.
 * Antes, cada leitura abria a sua própria conexão com o banco (centenas numa página cheia) e cada
 * mudança recarregava a coleção várias vezes: era isso que deixava o app travando.
 * As mudanças que chegam juntas viram um recarregamento só; a escuta fecha um pouco depois
 * que ninguém mais usa (trocar de página não abre e fecha a conexão à toa).
 */
type Watch = { users: number; stop: () => void; timer?: ReturnType<typeof setTimeout>; closing?: ReturnType<typeof setTimeout> }
const live = new Map<CollectionName, Watch>()
function watchCollection(c: CollectionName, qc: QueryClient) {
  let w = live.get(c)
  if (!w) {
    const entry: Watch = { users: 0, stop: () => undefined }, waiting: (() => void)[] = []
    // só busca quando a mudança veio de outro lugar; a gravação daqui já está na tela
    let news = false
    entry.stop = getAdapter().subscribe(c, (seen) => {
      const check = () => (news ||= !alreadyHere(qc, c, seen))
      if (!seen) news = true
      if (entry.timer) clearTimeout(entry.timer)
      entry.timer = setTimeout(() => {
        for (const f of waiting.splice(0)) f()
        if (news) void qc.invalidateQueries({ queryKey: [c] })
        news = false
      }, 300)
      waiting.push(check)
    })
    live.set(c, entry)
    w = entry
  }
  const entry = w
  entry.users++
  if (entry.closing) clearTimeout(entry.closing)
  return () => {
    entry.users--
    if (entry.users > 0) return
    entry.closing = setTimeout(() => {
      if (entry.users > 0 || live.get(c) !== entry) return
      if (entry.timer) clearTimeout(entry.timer)
      entry.stop()
      live.delete(c)
    }, 5000)
  }
}

/** Fecha todas as escutas (ao sair da conta ou trocar o banco). */
export function stopWatchingAll() {
  for (const w of live.values()) {
    if (w.timer) clearTimeout(w.timer)
    if (w.closing) clearTimeout(w.closing)
    w.stop()
  }
  live.clear()
}

export function useCollection<C extends CollectionName>(c: C, where?: Where<C>) {
  const qc = useQueryClient()
  useEffect(() => watchCollection(c, qc), [c, qc])
  const q = useQuery({ queryKey: collectionKey(c, where), queryFn: () => loadRows(c, qc, where) })
  // só as alterações desta coleção: mexer numa tarefa não redesenha as partes que leem outras coisas
  const queue = useWriteQueue(useShallow((s) => s.queue.filter((o) => o.collection === c)))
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
