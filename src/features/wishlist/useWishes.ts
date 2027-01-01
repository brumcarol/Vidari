import { useMemo } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useCollection, useInsert, useRemove, useUpdate } from '@/data/hooks'
import { toast } from '@/design-system/components/Toaster'
import { wishOpen, type TaskPriority, type WishStatus, type WishlistItem } from '@/domain/entities'
import { catsOf } from '@/domain/finance'
import type { LinkType } from '@/domain/links'
import { allOptions, defaultStatus, itemTitle, WISH_STATUS } from '@/domain/wardrobe'
import { wishCatIdOf, wishGroupOf } from '@/domain/wishlist'
import { fold } from '@/lib/search'
import { todayISO } from '@/lib/format'
import { useFinSettings } from '../finance/useFinance'
import { usePreference } from '../prefs/usePreference'
import { useEditItem, useOpenItem } from '../item/useOpenItem'
import { useWishStock } from './useWishStock'
import { useWishCats } from './useWishCats'

const EMPTY: never[] = []
export type WishPrio = 'agora' | 'esperar' | 'umdia'
export const WISH_PRIOS: { value: WishPrio; label: string }[] = [
  { value: 'agora', label: 'Comprar agora' },
  { value: 'esperar', label: 'Pode esperar' },
  { value: 'umdia', label: 'Um dia, quem sabe' },
]
const prioOf = (p: TaskPriority | null | undefined): WishPrio => (p === 'alta' ? 'agora' : p === 'baixa' ? 'umdia' : 'esperar')

/** Um desejo de qualquer página: o da Wishlist, o produto de beleza ou a peça do guarda-roupa em “Quero comprar” (o mesmo registro, sem copiar). */
export interface Wish {
  key: string
  src: 'desejo' | 'produto' | 'peca'
  id: string
  title: string
  image: string | null
  price: number | null
  store: string | null
  url: string | null
  notes: string | null
  favorite: boolean
  status: WishStatus
  prio: WishPrio
  /** a caminho: quando comprou e até quando chega */
  boughtOn: string | null
  arrivesOn: string | null
  plannedFor: string | null
  cat: { id: string; key: string; label: string; color: string }
  origin: { label: string; go: () => void }
  open: () => void
  edit: () => void
  fav: () => void
  wish?: WishlistItem
}
export interface WishBuy {
  price: number | null
  store: string | null
  day: string
  /** ainda vai chegar; `arrives` é até quando (pode ficar vazio) */
  coming: boolean
  arrives: string | null
  /** a categoria da despesa; vazio não anota em Finanças */
  expenseCat: string | null
  /** só nos da casa: entra no Estoque quando estiver com ela */
  stock: boolean
}
type Coming = { items: Record<string, { on: string; by: string | null; price: number | null; store: string | null; noStock?: boolean }> } & Record<string, unknown>

/** Tudo o que ela quer, de todas as páginas, com o “Comprei” e o “Chegou” de cada um. */
export function useWishes() {
  const q = useCollection('wishlist_items')
  const hobbies = useCollection('hobbies').data ?? EMPTY
  const products = useCollection('beauty_products').data ?? EMPTY
  const clothes = useCollection('wardrobe_items').data ?? EMPTY
  const optRows = useCollection('wardrobe_options').data ?? EMPTY
  const opts = useMemo(() => allOptions(optRows.filter((r) => !r.deletedAt)), [optRows])
  const { cats } = useWishCats()
  const { value: way, save: saveWay } = usePreference<Coming>('a-caminho', { items: {} })
  const { settings } = useFinSettings()
  const updateWish = useUpdate('wishlist_items')
  const removeWish = useRemove('wishlist_items')
  const updateProduct = useUpdate('beauty_products')
  const insertPack = useInsert('beauty_packs')
  const updatePiece = useUpdate('wardrobe_items')
  const insertExpense = useInsert('fin_expenses')
  const insertLink = useInsert('entity_links')
  const toStock = useWishStock()
  const openItem = useOpenItem()
  const editItem = useEditItem()
  const navigate = useNavigate()
  const go = (to: string, search?: object) => void navigate({ to, search: search ?? {} } as never)

  const list: Wish[] = []
  for (const w of q.data ?? EMPTY) {
    if (w.deletedAt) continue
    const g = wishGroupOf(w.area, hobbies, cats)
    const id = wishCatIdOf(g)
    const inside = g.kind === 'casa' ? { label: g.label, go: () => go('/casa') } : g.hobbyId ? { label: g.label, go: () => go('/hobbies', { h: g.hobbyId }) } : { label: 'Wishlist', go: () => openItem('desejo', w.id) }
    list.push({
      key: `desejo:${w.id}`, src: 'desejo', id: w.id, title: w.title, image: w.image ?? null, price: w.price ?? null, store: w.store ?? null, url: w.url ?? null, notes: w.notes ?? null, favorite: !!w.favorite, status: w.status, prio: prioOf(w.priority),
      boughtOn: way.items[`desejo:${w.id}`]?.on ?? null, arrivesOn: w.arrivesOn ?? null, plannedFor: w.plannedFor ?? null,
      cat: { id, key: g.key, label: g.kind === 'hobby' ? `Hobby: ${g.label}` : g.label, color: cats.find((c) => c.id === id)?.color ?? 'var(--v-brand)' },
      origin: inside, open: () => openItem('desejo', w.id), edit: () => editItem('desejo', w.id), fav: () => updateWish.mutate({ id: w.id, patch: { favorite: !w.favorite } }), wish: w,
    })
  }
  for (const p of products) {
    if (p.deletedAt || p.status !== 'quero') continue
    const c = way.items[`produto:${p.id}`]
    list.push({
      key: `produto:${p.id}`, src: 'produto', id: p.id, title: p.name, image: p.photo ?? null, price: p.price ?? null, store: p.store ?? null, url: p.url ?? null, notes: p.notes ?? null, favorite: !!p.favorite, status: c ? 'caminho' : 'quero', prio: 'esperar',
      boughtOn: c?.on ?? null, arrivesOn: c?.by ?? null, plannedFor: null, cat: { id: 'beleza', key: 'beleza', label: 'Beleza', color: 'var(--v-pillar-beleza)' }, origin: { label: 'Beleza', go: () => go('/pilares/beleza/produtos') },
      open: () => openItem('produto', p.id), edit: () => editItem('produto', p.id), fav: () => updateProduct.mutate({ id: p.id, patch: { favorite: !p.favorite } }),
    })
  }
  for (const i of clothes) {
    if (i.deletedAt || i.status !== WISH_STATUS) continue
    const c = way.items[`peca:${i.id}`]
    const open = () => go('/pilares/beleza/guarda-roupa', { parte: 'acervo', id: i.id })
    list.push({
      key: `peca:${i.id}`, src: 'peca', id: i.id, title: itemTitle(i, opts), image: i.photos[0] ?? null, price: i.price ?? null, store: i.store ?? null, url: null, notes: null, favorite: !!i.favorite, status: c ? 'caminho' : 'quero', prio: 'esperar',
      boughtOn: c?.on ?? null, arrivesOn: c?.by ?? null, plannedFor: null, cat: { id: 'roupas', key: 'roupas', label: 'Guarda-roupa', color: 'var(--v-pillar-beleza)' }, origin: { label: 'Guarda-roupa', go: open },
      open, edit: open, fav: () => updatePiece.mutate({ id: i.id, patch: { favorite: !i.favorite } }),
    })
  }

  const setWay = (key: string, v: Coming['items'][string] | null) => {
    const items = { ...way.items }
    if (v) items[key] = v
    else delete items[key]
    saveWay({ items })
  }
  /** Está com ela: cada registro muda na página dele. */
  const settle = (w: Wish, b: { price: number | null; store: string | null; day: string; stock: boolean }) => {
    const stocked = !!w.wish && b.stock && toStock({ ...w.wish, price: b.price ?? w.price, store: b.store ?? w.store }, b.day, true)
    if (w.src === 'desejo') updateWish.mutate({ id: w.id, patch: { status: 'comprado', arrivesOn: null, price: b.price ?? w.price, store: b.store ?? w.store } })
    if (w.src === 'produto') {
      updateProduct.mutate({ id: w.id, patch: { status: 'em_uso' } })
      insertPack.mutate({ productId: w.id, price: b.price, boughtOn: b.day, store: b.store, size: products.find((p) => p.id === w.id)?.size ?? null, openedOn: null, finishedOn: null, notes: null })
    }
    if (w.src === 'peca') updatePiece.mutate({ id: w.id, patch: { status: defaultStatus(opts), acquiredOn: b.day } })
    if (way.items[w.key]) setWay(w.key, null)
    return stocked
  }
  const buy = (w: Wish, b: WishBuy) => {
    if (b.expenseCat && b.price) {
      const id = insertExpense.mutate({ description: w.title.slice(0, 200), amount: b.price, date: b.day, category: b.expenseCat, notes: [b.store, 'Wishlist'].filter(Boolean).join(' · ') })
      insertLink.mutate({ fromType: w.src as LinkType, fromId: w.id, toType: 'gasto', toId: id, relation: 'comprei', note: null })
    }
    let stocked = false
    if (b.coming) {
      if (w.src === 'desejo') updateWish.mutate({ id: w.id, patch: { status: 'caminho', arrivesOn: b.arrives, price: b.price ?? w.price, store: b.store ?? w.store } })
      setWay(w.key, { on: b.day, by: b.arrives, price: b.price, store: b.store, ...(b.stock ? {} : { noStock: true }) })
    } else stocked = settle(w, b)
    toast({ message: `${w.title}: ${b.coming ? 'a caminho' : 'comprado'}${b.expenseCat && b.price ? ', anotado em Despesas variáveis' : ''}${stocked ? ' e já está no Estoque' : ''}.` })
  }
  const arrived = (w: Wish) => {
    const c = way.items[w.key]
    const stocked = settle(w, { price: c?.price ?? w.price, store: c?.store ?? w.store, day: c?.on ?? todayISO(), stock: !c?.noStock })
    toast({ message: `${w.title} chegou${stocked ? ' e já está no Estoque' : ''}.` })
  }
  const undo = (w: Wish) => {
    if (w.src === 'desejo') updateWish.mutate({ id: w.id, patch: { status: 'quero', arrivesOn: null } })
    if (way.items[w.key]) setWay(w.key, null)
  }
  /** a categoria de despesa que combina com de onde veio */
  const expenseCats = catsOf(settings, 'variavel')
  const expenseCatOf = (w: Wish) => {
    const want = w.src === 'peca' ? ['vestuario', 'roupa', 'moda'] : w.src === 'produto' ? ['beleza'] : ['compra']
    return (expenseCats.find((c) => want.some((x) => fold(c.name).startsWith(x))) ?? expenseCats[0])?.id ?? null
  }
  return { list, loading: q.isLoading, cats, buy, arrived, undo, remove: (w: Wish) => w.wish && removeWish.mutate(w.wish, 'Desejo excluído'), expenseCats, expenseCatOf, open: list.filter(wishOpen) }
}
export type Wishes = ReturnType<typeof useWishes>
