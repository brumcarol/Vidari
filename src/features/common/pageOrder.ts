import type { PageDef } from '@/config/navigation'
import { usePreference } from '@/features/prefs/usePreference'

/** A ordem que ela escolheu para as páginas de cada grupo do menu e para as subpáginas de cada página (06/12/2026). */
export type PageOrder = Record<string, string[]>

/** Ordena pela lista salva; as que não estão nela (páginas novas) vão para o fim, na ordem de sempre (as `first`, para o começo). */
export function sortPages(pages: PageDef[], saved: string[] | undefined): PageDef[] {
  if (!saved?.length) return pages
  const pos = new Map(saved.map((k, i) => [k, i]))
  const at = (p: PageDef) => pos.get(p.key) ?? (p.first ? -1 : 1e6 + pages.indexOf(p))
  return [...pages].sort((a, b) => at(a) - at(b))
}

/** Ordena chaves pela lista salva; as novas vão para o fim, na ordem de sempre. */
export function sortKeys(keys: string[], saved: string[] | undefined): string[] {
  if (!saved?.length) return [...keys]
  const pos = new Map(saved.map((k, i) => [k, i]))
  return [...keys].sort((a, b) => (pos.get(a) ?? 1e6 + keys.indexOf(a)) - (pos.get(b) ?? 1e6 + keys.indexOf(b)))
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
  /** Para listas de chaves (ex.: a ordem das partes do menu). */
  const sortedKeys = (scope: string, keys: string[]) => sortKeys(keys, order[scope])
  const moveKey = (scope: string, keys: string[], key: string, dir: -1 | 1) => {
    const list = sortKeys(keys, order[scope])
    const i = list.indexOf(key)
    const j = i + dir
    if (i < 0 || j < 0 || j >= list.length) return
    ;[list[i], list[j]] = [list[j]!, list[i]!]
    save({ order: { ...order, [scope]: list } })
  }
  const reset = () => save({ order: {} })
  return { sorted, move, sortedKeys, moveKey, reset, hasCustom: Object.keys(order).length > 0 }
}
