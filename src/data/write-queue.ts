import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import type { QueryClient, QueryKey } from '@tanstack/react-query'
import { isNetworkError, toUserMessage } from '@/lib/errors'
import { newId, nowISO } from '@/lib/id'
import { getAdapter } from './index'
import type { CollectionName } from './collections'
import { isMergeable, merge3 } from './merge'

/**
 * FILA DE GRAVAÇÃO — salvamento automático do VIDARI.
 *
 * Toda alteração (criar, editar, excluir, restaurar) entra nesta fila e
 * aparece na tela NA HORA. A fila envia ao servidor em ordem:
 *  - falha de conexão → guarda e tenta de novo sozinha (sem perder nada);
 *  - recusa do servidor → vai para "erros", visível no indicador, com "tentar de novo";
 *  - fica salva no aparelho, então fechar a aba ou recarregar não perde alterações pendentes.
 */
export type OpKind = 'insert' | 'update' | 'remove' | 'restore'
type Rec = Record<string, unknown> & { id: string }

export interface WriteOp {
  opId: string
  collection: CollectionName
  kind: OpKind
  recordId: string
  /** insert: registro completo · update: campos alterados · remove/restore: cópia do registro (para exibir/desfazer) */
  data: Rec | Record<string, unknown>
  createdAt: string
  attempts: number
  /** update: como as listas e os blocos estavam antes, para juntar com o que outro aparelho mudou (31/12) */
  base?: Record<string, unknown>
  error?: string
}

interface QueueState {
  queue: WriteOp[]
  failed: WriteOp[]
  inFlight: string | null
  offline: boolean
  lastSavedAt: number | null
  /** campos de texto aguardando o usuário parar de digitar */
  typing: number
}

const safeStorage = createJSONStorage(() => {
  try {
    return window.localStorage
  } catch {
    return { getItem: () => null, setItem: () => undefined, removeItem: () => undefined }
  }
})

export const useWriteQueue = create<QueueState>()(
  persist(
    () => ({ queue: [], failed: [], inFlight: null, offline: false, lastSavedAt: null, typing: 0 }) as QueueState,
    { name: 'vidari:fila', storage: safeStorage, partialize: (s) => ({ queue: s.queue, failed: s.failed }) },
  ),
)

let queryClient: QueryClient | null = null
let retryTimer: ReturnType<typeof setTimeout> | null = null
let flushing = false
const BACKOFF = [1000, 3000, 8000, 15000, 30000]

/** Liga a fila ao cache de dados e retoma envios pendentes de sessões anteriores. */
export function connectWriteQueue(qc: QueryClient) {
  queryClient = qc
  useWriteQueue.setState({ inFlight: null })
  window.addEventListener('online', () => {
    useWriteQueue.setState({ offline: false })
    void flush().then(() => qc.invalidateQueries())
  })
  window.addEventListener('offline', () => useWriteQueue.setState({ offline: true }))
  window.addEventListener('beforeunload', (e) => {
    if (hasUnsavedChanges()) {
      e.preventDefault()
      e.returnValue = ''
    }
  })
  void flush()
}

export const hasUnsavedChanges = () => {
  const s = useWriteQueue.getState()
  return s.queue.length > 0 || s.typing > 0
}

/** Adiciona uma operação, juntando edições do mesmo item que ainda não foram enviadas. */
export function enqueue(collection: CollectionName, kind: OpKind, recordId: string, data: Record<string, unknown>) {
  useWriteQueue.setState((s) => {
    const queue = [...s.queue]
    const waiting = (o: WriteOp) => o.collection === collection && o.recordId === recordId && o.opId !== s.inFlight
    const last = [...queue].reverse().find(waiting)
    if (kind === 'update' && last && (last.kind === 'insert' || last.kind === 'update')) {
      last.data = { ...last.data, ...data }
      if (last.kind === 'update') last.base = { ...baseOf(collection, recordId, data), ...last.base }
      return { queue: queue.map((o) => (o.opId === last.opId ? { ...last } : o)) }
    }
    if (kind === 'restore' && last?.kind === 'remove') {
      // desfazer antes de enviar a exclusão: simplesmente cancela
      return { queue: queue.filter((o) => o.opId !== last.opId) }
    }
    queue.push({ opId: newId(), collection, kind, recordId, data, createdAt: nowISO(), attempts: 0, ...(kind === 'update' ? { base: baseOf(collection, recordId, data) } : {}) })
    return { queue }
  })
  void flush()
}

/** O que este aparelho via antes da mudança, só das listas e dos blocos. */
function baseOf(c: CollectionName, id: string, data: Record<string, unknown>): Record<string, unknown> | undefined {
  const keys = Object.keys(data).filter((k) => isMergeable(data[k]))
  // o que já está na fila também conta: sem isso, desfazer logo em seguida parecia mudança de outro aparelho
  const seen = keys.length ? queryClient?.getQueryData<Rec[]>([c])?.find((r) => r.id === id) : undefined
  const row = seen && applyOps([seen], useWriteQueue.getState().queue.filter((o) => o.collection === c && o.recordId === id && o.kind === 'update'))[0]
  return row ? Object.fromEntries(keys.map((k) => [k, row[k] ?? null])) : undefined
}
/** Junta com o que está guardado agora: o celular e o computador não apagam mais as mudanças um do outro. */
async function merged(op: WriteOp) {
  if (!op.base || !Object.keys(op.base).length) return op.data
  const now = (await getAdapter().get(op.collection, op.recordId)) as unknown as Rec | null
  if (!now) return op.data
  return { ...op.data, ...Object.fromEntries(Object.keys(op.base).map((k) => [k, merge3(op.base![k], (op.data as Rec)[k], now[k])])) }
}

async function run(op: WriteOp): Promise<Rec | null> {
  const db = getAdapter()
  switch (op.kind) {
    case 'insert':
      return (await db.insert(op.collection, op.data as never)) as unknown as Rec
    case 'update':
      return (await db.update(op.collection, op.recordId, (await merged(op)) as never)) as unknown as Rec
    case 'remove':
      await db.remove(op.collection, op.recordId)
      return null
    case 'restore':
      return (await db.restore(op.collection, op.recordId)) as unknown as Rec
  }
}

const serverBroke = (err: unknown) => /^5\d\d$/.test(String((err as { cause?: { code?: unknown } }).cause?.code ?? ''))

/** Envia a fila em ordem. Só um envio por vez, para manter a ordem das alterações. */
export async function flush(): Promise<void> {
  if (flushing) return
  flushing = true
  if (retryTimer) clearTimeout(retryTimer)
  try {
    for (;;) {
      const op = useWriteQueue.getState().queue[0]
      if (!op) break
      useWriteQueue.setState({ inFlight: op.opId })
      try {
        const saved = await run(op)
        applySaved(op, saved)
        // a marcação já existia com outro id (feita no outro aparelho): o que vier depois vai para ela
        const to = saved && saved.id !== op.recordId ? saved.id : op.recordId
        useWriteQueue.setState((s) => ({ queue: s.queue.filter((o) => o.opId !== op.opId).map((o) => (to !== op.recordId && o.recordId === op.recordId ? { ...o, recordId: to } : o)), inFlight: null, offline: false, lastSavedAt: Date.now() }))
      } catch (err) {
        const attempts = op.attempts + 1
        // o servidor respondeu com defeito muitas vezes neste item: ele espera em “erros” e não segura os outros (31/12)
        if (isNetworkError(err) && !(attempts > 6 && serverBroke(err))) {
          useWriteQueue.setState((s) => ({ inFlight: null, offline: true, queue: s.queue.map((o) => (o.opId === op.opId ? { ...o, attempts } : o)) }))
          retryTimer = setTimeout(() => void flush(), BACKOFF[Math.min(attempts - 1, BACKOFF.length - 1)])
          break
        }
        useWriteQueue.setState((s) => ({
          inFlight: null,
          queue: s.queue.filter((o) => o.opId !== op.opId),
          failed: [...s.failed, { ...op, error: toUserMessage(err) }],
        }))
        void queryClient?.invalidateQueries({ queryKey: [op.collection] })
      }
    }
  } finally {
    flushing = false
  }
}

/** Reenvia as alterações que deram erro. */
export function retryFailed() {
  useWriteQueue.setState((s) => ({ queue: [...s.queue, ...s.failed.map((o) => ({ ...o, error: undefined, attempts: 0 }))], failed: [] }))
  void flush()
}

/** Descarta as alterações com erro (a tela volta a mostrar o que está no servidor). */
export function discardFailed() {
  const cols = new Set(useWriteQueue.getState().failed.map((o) => o.collection))
  useWriteQueue.setState({ failed: [] })
  cols.forEach((c) => void queryClient?.invalidateQueries({ queryKey: [c] }))
}

/** Grava no cache o que o servidor confirmou, antes de tirar a operação da fila (evita "piscar"). */
function applySaved(op: WriteOp, saved: Rec | null) {
  if (!queryClient) return
  for (const [key, list] of queryClient.getQueriesData<Rec[]>({ queryKey: [op.collection] })) {
    if (!list) continue
    queryClient.setQueryData<Rec[]>(key, applyOps(list, [op.kind === 'remove' || !saved ? op : { ...op, kind: 'insert', recordId: saved.id, data: saved }], whereOf(key)))
  }
  void queryClient.invalidateQueries({ queryKey: [op.collection], refetchType: 'none' })
}

const whereOf = (key: QueryKey) => (key[1] && typeof key[1] === 'object' ? (key[1] as Record<string, unknown>) : undefined)

/**
 * Aplica operações pendentes sobre uma lista do servidor.
 * É assim que a tela mostra as alterações imediatamente, mesmo antes de o servidor confirmar.
 */
export function applyOps<T extends { id: string }>(list: T[], ops: Pick<WriteOp, 'kind' | 'recordId' | 'data'>[], where?: Record<string, unknown>): T[] {
  let out = [...list]
  for (const op of ops) {
    const i = out.findIndex((r) => r.id === op.recordId)
    if (op.kind === 'insert' || op.kind === 'restore') {
      const rec = { ...(i >= 0 ? out[i] : {}), ...op.data, id: op.recordId, deletedAt: null } as unknown as T
      if (i >= 0) out[i] = rec
      else out.push(rec)
    } else if (op.kind === 'update' && i >= 0) {
      out[i] = { ...out[i]!, ...op.data }
    } else if (op.kind === 'remove' && i >= 0) {
      out.splice(i, 1)
    }
  }
  if (where) out = out.filter((r) => Object.entries(where).every(([k, v]) => (r as Record<string, unknown>)[k] === v))
  return out
}

/** Limpa a fila (ex.: ao sair da conta). */
export function resetWriteQueue() {
  if (retryTimer) clearTimeout(retryTimer)
  flushing = false
  useWriteQueue.setState({ queue: [], failed: [], inFlight: null, offline: false, typing: 0 })
}
