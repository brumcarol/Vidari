import type { QueryClient } from '@tanstack/react-query'
import { getAdapter } from './index'
import { COLLECTION_TABLES, type CollectionName } from './collections'
import { collectionKey } from './hooks'

/**
 * Deixa os dados de todas as páginas prontos, aos poucos, quando o aparelho está parado.
 * Sem isso, a primeira vez que uma página abria ela aparecia vazia (“Nada aqui ainda”) e
 * logo depois “piscava” com os dados. Só lê (nada é gravado) e fica só na memória.
 */
export function warmCollections(qc: QueryClient, opts: { parallel?: number } = {}) {
  let stopped = false
  const queue = (Object.keys(COLLECTION_TABLES) as CollectionName[]).filter((c) => qc.getQueryData(collectionKey(c)) === undefined)
  const idle = (fn: () => void) => (typeof window.requestIdleCallback === 'function' ? window.requestIdleCallback(fn, { timeout: 1500 }) : setTimeout(fn, 200))
  const next = (): void => {
    if (stopped) return
    const c = queue.shift()
    if (!c) return
    if (qc.getQueryData(collectionKey(c)) !== undefined) return next()
    void qc
      .prefetchQuery({ queryKey: collectionKey(c), queryFn: () => getAdapter().list(c) })
      .catch(() => undefined)
      .finally(() => idle(next))
  }
  for (let i = 0; i < (opts.parallel ?? 3); i++) idle(next)
  return () => {
    stopped = true
  }
}
