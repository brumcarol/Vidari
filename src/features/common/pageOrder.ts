import type { PageDef } from '@/config/navigation'
import { usePreference } from '@/features/prefs/usePreference'

/** A ordem que ela escolheu para as páginas de cada grupo do menu e para as subpáginas de cada página (06/12/2026). */
export type PageOrder = Record<string, string[]>

/** Ordena pela lista salva; as que não estão nela (páginas novas) vão para o fim, na ordem de sempre. */
export function sortPages(pages: PageDef[], saved: string[] | undefined): PageDef[] {
  if (!saved?.length) return pages
  const pos = new Map(saved.map((k, i) => [k, i]))
  return [...pages].sort((a, b) => (pos.get(a.key) ?? 1e6 + pages.indexOf(a)) - (pos.get(b.key) ?? 1e6 + pages.indexOf(b)))
}

/** Move uma página uma casa para cima (-1) ou para baixo (+1) dentro da lista já ordenada. */
export function movePage(list: PageDef[], key: string, dir: -1 | 1): string[] | null {
  const keys = list.map((p) => p.key)
  const i = keys.indexOf(key)
  const j = i + dir
  if (i < 0 || j < 0 || j >= keys.length) return null
  ;[keys[i], keys[j]] = [keys[j]!, keys[i]!]
  return keys
}

/**
 * A mesma ordem vale no menu e nos cartões das subpáginas.
 * `scope` é o grupo do menu (organizacao, interesses…) ou a página-mãe (casa, assistir…).
 */
export function usePageOrder() {
  const { value, save } = usePreference<{ order: PageOrder }>('page-order', { order: {} })
  const order = value.order ?? {}
  const sorted = (scope: string, pages: PageDef[]) => sortPages(pages, order[scope])
  const move = (scope: string, pages: PageDef[], key: string, dir: -1 | 1) => {
    const next = movePage(sortPages(pages, order[scope]), key, dir)
    if (next) save({ order: { ...order, [scope]: next } })
  }
  const reset = () => save({ order: {} })
  return { sorted, move, reset, hasCustom: Object.keys(order).length > 0 }
}
