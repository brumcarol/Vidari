import { useCollection, useInsert, useRemove, useUpdate } from '@/data/hooks'
import { toast } from '@/design-system/components/Toaster'
import type { FoodItem, WishlistItem } from '@/domain/entities'
import { homeCatOf } from '@/domain/food'
import { todayISO } from '@/lib/format'
import { fold } from '@/lib/search'

/** Desejo da casa comprado entra no Estoque (01/01): soma no produto de mesmo nome ou cria um. Cada desejo entra uma vez só. */
export function useWishStock() {
  const items = useCollection('food_items').data ?? []
  const moves = useCollection('stock_moves').data ?? []
  const insertItem = useInsert('food_items')
  const updateItem = useUpdate('food_items')
  const removeItem = useRemove('food_items')
  const insertMove = useInsert('stock_moves')
  /** `quiet`: quem chamou já avisa (o “Comprei”). Devolve se entrou. */
  const add = (w: Pick<WishlistItem, 'id' | 'title' | 'area' | 'price' | 'store'>, day = todayISO(), quiet = false) => {
    const ref = `desejo:${w.id}`
    const alive = items.filter((i) => !i.deletedAt)
    // já entrou (e não foi desfeito)? não soma de novo
    const before = moves.filter((m) => !m.deletedAt && m.ref === ref && alive.some((i) => i.id === m.itemId)).reduce((n, m) => n + m.delta, 0)
    if (w.area !== 'casa' || before > 0) return false
    const same = alive.find((i) => (i.kind === 'produto' || i.kind === 'ingrediente') && fold(i.name.trim()) === fold(w.title.trim()))
    const data = { kind: 'produto' as const, name: w.title.trim(), marketCat: homeCatOf(w.title) ?? 'casa', unit: null, stock: 1, priceEst: w.price ?? null, ingredients: [], parts: [], steps: [], servings: 2, links: [], uses: [], favorite: false, position: Date.now() }
    const id = same?.id ?? insertItem.mutate(data)
    if (same) updateItem.mutate({ id, patch: { stock: (same.stock ?? 0) + 1 } })
    const move = (delta: number, note: string) => insertMove.mutate({ itemId: id, day, delta, reason: delta > 0 ? 'compra' : 'ajuste', price: delta > 0 ? (w.price ?? null) : null, store: w.store ?? null, note, ref })
    move(1, 'Da Wishlist da casa')
    const undo = () => {
      if (!same) return removeItem.mutate({ ...data, id } as unknown as FoodItem, `${w.title} saiu do Estoque`)
      updateItem.mutate({ id, patch: { stock: same.stock ?? null } })
      move(-1, 'Tirado do Estoque')
    }
    if (!quiet) toast({ message: `${w.title} entrou no Estoque.`, action: { label: 'Tirar', onClick: undo } })
    return true
  }
  return add
}
