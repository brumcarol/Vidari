import { wishOpen, type Hobby, type WishlistItem } from './entities'

/**
 * Wishlist: um item só, em várias páginas. A área diz de onde ele é:
 * "casa" (a Casa, com cômodo), "h:<id do hobby>" (um hobby), "c:<id>" (uma categoria criada por ela) ou vazio (Outros).
 */
export type WishGroup = { key: string; kind: 'casa' | 'hobby' | 'cat' | 'outro'; label: string; hobbyId?: string; catId?: string }

/** Categoria da Wishlist. Casa, Hobbies e Outros já vêm prontas (dá para mudar o nome e a cor, não excluir). */
export type WishCat = { id: string; name: string; color: string }
export const BUILTIN_WISH_CATS = ['casa', 'hobby', 'espiritualidade', 'outro'] as const
export const DEFAULT_WISH_CATS: WishCat[] = [
  { id: 'casa', name: 'Casa', color: '#8a6248' },
  { id: 'hobby', name: 'Hobbies', color: '#4e8a6a' },
  { id: 'espiritualidade', name: 'Espiritualidade', color: '#6b4c9a' },
  { id: 'outro', name: 'Outros', color: '#8b6bb8' },
]
/** A categoria dela que já é de coisas espirituais ou de bruxaria (se houver, a pronta não entra em dobro). */
const isSpirit = (c: WishCat) => c.id === 'espiritualidade' || /espirit|brux|magi[ac]|pombagira|esoter/i.test(c.name.normalize('NFD').replace(/[\u0300-\u036f]/g, ''))
export const spiritWishCats = (cats: WishCat[]) => cats.filter(isSpirit)
export const isBuiltinWishCat = (id: string) => (BUILTIN_WISH_CATS as readonly string[]).includes(id)
/** As categorias salvas, sempre com as 3 prontas (se alguma sumiu, volta). */
export function wishCats(saved: WishCat[] | undefined): WishCat[] {
  const list = (saved ?? []).filter((c) => c && c.id && c.name)
  for (const d of DEFAULT_WISH_CATS) if (!list.some((c) => c.id === d.id || (d.id === 'espiritualidade' && isSpirit(c)))) list.push(d)
  return list
}
/** A categoria (filtro de cima) de um grupo: casa, hobby, o id da categoria criada ou outro. */
export const wishCatIdOf = (g: WishGroup) => (g.kind === 'cat' ? g.catId! : g.kind)
/** A área guardada no item para uma categoria (Hobbies não tem área sozinha: é sempre de um hobby). */
export const wishAreaOfCat = (catId: string) => (catId === 'casa' ? 'casa' : catId === 'outro' || catId === 'hobby' ? null : `c:${catId}`)

export function wishGroupOf(area: string | null | undefined, hobbies: Pick<Hobby, 'id' | 'name'>[], cats: WishCat[] = DEFAULT_WISH_CATS): WishGroup {
  const outro = { key: 'outro', kind: 'outro' as const, label: cats.find((c) => c.id === 'outro')?.name ?? 'Outros' }
  if (area === 'casa') return { key: 'casa', kind: 'casa', label: cats.find((c) => c.id === 'casa')?.name ?? 'Casa' }
  if (area?.startsWith('h:')) {
    const id = area.slice(2)
    const h = hobbies.find((x) => x.id === id)
    return h ? { key: area, kind: 'hobby', label: h.name, hobbyId: id } : outro
  }
  if (area?.startsWith('c:')) {
    const c = cats.find((x) => x.id === area.slice(2))
    return c ? { key: area, kind: 'cat', label: c.name, catId: c.id } : outro
  }
  return outro
}

/** Os grupos na ordem das categorias (Casa, cada hobby pelo nome, as criadas, Outros…); só os que têm itens. */
export function wishGroups(items: WishlistItem[], hobbies: Pick<Hobby, 'id' | 'name'>[], cats: WishCat[] = DEFAULT_WISH_CATS): (WishGroup & { items: WishlistItem[]; toBuy: number })[] {
  const map = new Map<string, WishGroup & { items: WishlistItem[]; toBuy: number }>()
  for (const w of [...items].sort((a, b) => a.position - b.position)) {
    const g = wishGroupOf(w.area, hobbies, cats)
    if (!map.has(g.key)) map.set(g.key, { ...g, items: [], toBuy: 0 })
    const x = map.get(g.key)!
    x.items.push(w)
    if (wishOpen(w)) x.toBuy += w.price ?? 0
  }
  // na ordem das categorias (a dos hobbies entra no lugar de Hobbies); dentro de Hobbies, pelo nome
  const rank = (g: WishGroup) => cats.findIndex((c) => c.id === wishCatIdOf(g))
  return [...map.values()].sort((a, b) => rank(a) - rank(b) || a.label.localeCompare(b.label, 'pt-BR'))
}
