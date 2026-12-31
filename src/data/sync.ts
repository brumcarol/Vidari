import type { QueryClient } from '@tanstack/react-query'
import { isNetworkError } from '@/lib/errors'
import { getAdapter } from './index'
import type { DataAdapter, Where } from './adapter'
import type { CollectionName, RecordOf } from './collections'
import { readCopy, writeCopy } from './local-copy'

/**
 * Busca só o que mudou (31/12). Antes, cada marcação baixava a lista inteira de novo: com anos de uso seriam dezenas de milhares de linhas.
 * Agora a lista inteira vem uma vez; depois, só as linhas mexidas desde a última conferência (com um dia de folga para relógios
 * diferentes). A cada três dias, ou quando o app muda de versão, a lista inteira é conferida de novo.
 */
type Row = Record<string, unknown> & { id: string; updatedAt?: string; deletedAt?: string | null }
const DAY = 86_400_000
const marks = new Map<CollectionName, { syncedAt: number; fullAt: number }>()
const running = new Map<CollectionName, Promise<Row[]>>()
let round = 0
export const resetSync = () => (round++, marks.clear(), running.clear())
const stamp = (r: Row | undefined) => Date.parse(String(r?.updatedAt ?? '')) || 0
const fits = (r: Row, where?: object) => Object.entries(where ?? {}).every(([k, v]) => r[k] === v)

/** Põe as linhas mexidas por cima da lista: a mais nova vale, e a excluída sai. Sem novidade, devolve a mesma lista. */
export function applyChanges(list: Row[], changes: Row[]): Row[] {
  if (!changes.length) return list
  const at = new Map(list.map((r, i) => [r.id, i]))
  let out: (Row | null)[] | null = null
  for (const r of changes) {
    const i = at.get(r.id)
    if (i === undefined) {
      if (!r.deletedAt) (out ??= [...list]).push(r)
    } else if (r.deletedAt) (out ??= [...list])[i] = null
    else if (stamp(r) > stamp(list[i])) (out ??= [...list])[i] = r
  }
  return out ? out.filter((r): r is Row => !!r) : list
}

async function loadAll(c: CollectionName, qc: QueryClient, db: DataAdapter): Promise<Row[]> {
  const mine = round, cached = () => qc.getQueryData<Row[]>([c])
  const owner = (await db.owner?.()) ?? null, key = `${owner}:${c}`
  let mark = marks.get(c), base = cached()
  if (!mark || !base) {
    const copy = owner ? await readCopy(key) : null
    const good = copy?.build === import.meta.url ? copy : null
    mark = good ? { syncedAt: good.syncedAt, fullAt: good.fullAt } : undefined
    if (good) base = good.rows as Row[]
  }
  const start = Date.now()
  let rows: Row[], next: { syncedAt: number; fullAt: number }
  try {
    if (mark && base && start - mark.fullAt < 3 * DAY) {
      const changes = (await db.changes!(c, new Date(mark.syncedAt - DAY).toISOString())) as unknown as Row[]
      rows = applyChanges(cached() ?? base, changes)
      next = { syncedAt: start, fullAt: mark.fullAt }
    } else {
      rows = (await db.list(c)) as unknown as Row[]
      next = { syncedAt: start, fullAt: start }
    }
  } catch (err) {
    // sem internet: mostra o que este aparelho já tinha
    if (base && isNetworkError(err)) return cached() ?? base
    throw err
  }
  if (mine !== round) return rows
  marks.set(c, next)
  if (owner) void writeCopy(key, { rows, ...next, build: import.meta.url })
  return rows
}

/** A leitura de todas as telas. Quem pede só uma parte (ex.: um dia) usa a lista inteira que já está no aparelho. */
export async function loadRows<C extends CollectionName>(c: C, qc: QueryClient, where?: Where<C>): Promise<RecordOf<C>[]> {
  const db = getAdapter(), part = !!where && Object.keys(where).length > 0
  if (!db.changes) return db.list(c, where)
  if (part && !marks.has(c) && navigator.onLine !== false) return db.list(c, where)
  let p = running.get(c)
  if (!p) {
    p = loadAll(c, qc, db).finally(() => running.get(c) === p && running.delete(c))
    running.set(c, p)
  }
  const rows = await p
  return (part ? rows.filter((r) => fits(r, where)) : rows) as unknown as RecordOf<C>[]
}

/** Esta coleção já foi lida do servidor desde que o app abriu? (Sem internet a tela mostra a cópia do aparelho, que pode estar velha.) */
export const readFromServer = (c: CollectionName) => !getAdapter().changes || marks.has(c)

/** O aviso “ao vivo” é de uma gravação que este aparelho acabou de fazer? Então já está na tela e não precisa buscar nada. */
export function alreadyHere(qc: QueryClient, c: CollectionName, seen: { id: string; updatedAt: string } | undefined) {
  if (!seen || !marks.has(c)) return false
  const row = qc.getQueryData<Row[]>([c])?.find((r) => r.id === seen.id)
  return !!row && stamp(row) >= (Date.parse(seen.updatedAt) || Infinity)
}
