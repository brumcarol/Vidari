/**
 * Uma cópia dos dados guardada neste aparelho (31/12), para o app abrir com tudo no lugar, até sem internet, e só buscar o que mudou.
 * Fica separada por conta e some ao sair dela. O Cofre continua cifrado aqui também.
 */
const DB = 'vidari-copia', STORE = 'dados'
export interface LocalCopy {
  rows: unknown[]
  /** quando este aparelho conferiu as mudanças pela última vez */
  syncedAt: number
  /** quando a lista inteira foi baixada */
  fullAt: number
  build: string
}
let opening: Promise<IDBDatabase | null> | null = null
function open(): Promise<IDBDatabase | null> {
  opening ??= new Promise((done) => {
    try {
      const r = indexedDB.open(DB, 1)
      r.onupgradeneeded = () => r.result.createObjectStore(STORE)
      r.onsuccess = () => done(r.result)
      r.onerror = r.onblocked = () => done(null)
    } catch {
      done(null)
    }
  })
  return opening
}
async function ask<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest): Promise<T | null> {
  const db = await open()
  if (!db) return null
  return new Promise((done) => {
    try {
      const r = fn(db.transaction(STORE, mode).objectStore(STORE))
      r.onsuccess = () => done((r.result ?? null) as T | null)
      r.onerror = () => done(null)
    } catch {
      done(null)
    }
  })
}
export const readCopy = (key: string) => ask<LocalCopy>('readonly', (s) => s.get(key))
export const writeCopy = (key: string, v: LocalCopy) => ask('readwrite', (s) => s.put(v, key))
export const clearCopies = () => ask('readwrite', (s) => s.clear())
