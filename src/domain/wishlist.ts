import type { Hobby, WishlistItem } from './entities'

/**
 * Wishlist: um item só, em várias páginas. A área diz de onde ele é:
 * "casa" (a Casa, com cômodo), "h:<id do hobby>" (um hobby) ou vazio (Outros).
 */
export type WishGroup = { key: string; kind: 'casa' | 'hobby' | 'outro'; label: string; hobbyId?: string }

export function wishGroupOf(area: string | null | undefined, hobbies: Pick<Hobby, 'id' | 'name'>[]): WishGroup {
  if (area === 'casa') return { key: 'casa', kind: 'casa', label: 'Casa' }
  if (area?.startsWith('h:')) {
    const id = area.slice(2)
    const h = hobbies.find((x) => x.id === id)
    return h ? { key: area, kind: 'hobby', label: h.name, hobbyId: id } : { key: 'outro', kind: 'outro', label: 'Outros' }
  }
  return { key: 'outro', kind: 'outro', label: 'Outros' }
}

/** Os grupos na ordem: Casa, cada hobby (pelo nome) e Outros; só os que têm itens. */
export function wishGroups(items: WishlistItem[], hobbies: Pick<Hobby, 'id' | 'name'>[]): (WishGroup & { items: WishlistItem[]; toBuy: number })[] {
  const map = new Map<string, WishGroup & { items: WishlistItem[]; toBuy: number }>()
  for (const w of [...items].sort((a, b) => a.position - b.position)) {
    const g = wishGroupOf(w.area, hobbies)
    if (!map.has(g.key)) map.set(g.key, { ...g, items: [], toBuy: 0 })
    const x = map.get(g.key)!
    x.items.push(w)
    if (w.status !== 'comprado') x.toBuy += w.price ?? 0
  }
  const rank = (g: WishGroup) => (g.kind === 'casa' ? 0 : g.kind === 'hobby' ? 1 : 2)
  return [...map.values()].sort((a, b) => rank(a) - rank(b) || a.label.localeCompare(b.label, 'pt-BR'))
}
