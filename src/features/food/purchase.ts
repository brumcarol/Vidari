import type { ShopItem } from '@/domain/entities'
import { currentPack } from '@/domain/beauty'
import { fold } from '@/lib/search'
import { useCollection, useInsert, useUpdate } from '@/data/hooks'
import { sameProduct } from '@/domain/food'
import type { Food } from './useFood'

const EMPTY: never[] = []
/** Para onde a compra vai: 's:<id>' um produto do estoque, 'b:<id>' um produto de beleza, 's:novo' / 'b:novo' cadastra na hora, '' só registra a compra. */
export type BuyTarget = string
export type ReceiveData = { qty: number; paid: number | null; store: string | null; day: string; expenseId?: string | null; /** já começou a usar: termina a embalagem anterior */ start?: boolean }

/**
 * Tudo o que se compra é reconhecido (27/12): se já existe no estoque (da casa ou de comida) ou nos Produtos de beleza,
 * a compra atualiza aquele produto, em vez de criar outro.
 */
export function usePurchase(food: Food) {
  const products = useCollection('beauty_products').data ?? EMPTY
  const packs = useCollection('beauty_packs').data ?? EMPTY
  const insertPack = useInsert('beauty_packs')
  const updatePack = useUpdate('beauty_packs')
  const insertProduct = useInsert('beauty_products')
  const updateProduct = useUpdate('beauty_products')

  /** O produto que já existe com esse nome (igual ou bem parecido). */
  const targetOf = (s: Pick<ShopItem, 'name' | 'itemId' | 'origin' | 'originId' | 'category'>): BuyTarget => {
    if (s.origin === 'beleza' && s.originId) return `b:${s.originId}`
    if (s.itemId && food.byId.has(s.itemId)) return `s:${s.itemId}`
    const stock = food.items.filter((i) => i.kind === 'ingrediente' || i.kind === 'produto')
    const names = [...products.filter((p) => p.status !== 'descartado').map((p) => ({ k: `b:${p.id}`, n: p.name })), ...stock.map((i) => ({ k: `s:${i.id}`, n: i.name }))]
    const exact = names.find((x) => fold(x.n.trim()) === fold(s.name.trim()))
    if (exact) return exact.k
    const like = names.find((x) => sameProduct(x.n, s.name))
    if (like) return like.k
    return s.category && fold(s.category) === 'beleza' ? 'b:novo' : ''
  }

  /** Guarda a compra de um produto de beleza: uma embalagem nova, com o preço e o gasto ligados a ela. */
  const receiveBeauty = (target: string, s: Pick<ShopItem, 'name' | 'image' | 'url'>, d: ReceiveData): string => {
    let id = target.slice(2)
    if (id === 'novo') id = insertProduct.mutate({ name: s.name.slice(0, 200), photo: s.image ?? null, url: s.url ?? null, price: d.paid, store: d.store, status: 'em_uso', favorite: false, position: Date.now() })
    else {
      const p = products.find((x) => x.id === id)
      const prev = currentPack(packs.filter((k) => k.productId === id))
      if (d.start && prev) updatePack.mutate({ id: prev.id, patch: { finishedOn: d.day, openedOn: prev.openedOn ?? null } })
      updateProduct.mutate({ id, patch: { ...(p?.status !== 'em_uso' ? { status: 'em_uso' as const } : {}), ...(d.paid ? { price: d.paid } : {}), ...(d.store ? { store: d.store } : {}) } })
    }
    const n = Math.max(1, Math.min(20, Math.round(d.qty)))
    for (let i = 0; i < n; i++)
      insertPack.mutate({ productId: id, price: d.paid != null ? Math.round((d.paid / n) * 100) / 100 : null, boughtOn: d.day, store: d.store, openedOn: d.start && i === 0 ? d.day : null, expenseId: i === 0 ? (d.expenseId ?? null) : null })
    return id
  }
  const nameOf = (t: BuyTarget) => (t.startsWith('b:') ? products.find((p) => p.id === t.slice(2))?.name : food.byId.get(t.slice(2))?.name) ?? ''
  /** quantas embalagens de um produto de beleza estão guardadas, sem abrir */
  const spare = (id: string) => packs.filter((k) => k.productId === id && !k.finishedOn && !k.openedOn).length
  return { products, targetOf, receiveBeauty, nameOf, spare }
}
