import { useState } from 'react'
import { Check, Heart, ShoppingBag, Sparkles } from 'lucide-react'
import { useCollection } from '@/data/hooks'
import { wishOpen, type BeautyProduct, type FoodItem, type ShopItem, type WishlistItem } from '@/domain/entities'
import { fmtMoney, fmtQty, isProduct, restockQty } from '@/domain/food'
import { fold } from '@/lib/search'
import { useBeauty } from '../beauty/useBeauty'
import { CountChips } from '../common/Toolbar'
import { SearchBox } from '../common/SearchBox'
import { ShopPic } from './Market'
import type { Food } from './useFood'

/** Um item escolhido: do estoque (ou só pelo nome) ou o registro de outra página, sem copiar. */
export type Picked = { name: string; qty: number; unit?: string; image?: string | null; wish?: WishlistItem; beauty?: BeautyProduct; geral?: ShopItem }
export const pickKey = (x: Picked) => x.wish?.id ?? x.beauty?.id ?? x.geral?.id ?? fold(x.name)
export const pickFrom = (x: Picked) => (x.wish ? 'da Wishlist' : x.beauty ? 'de Beleza' : x.geral ? 'de Compras gerais' : null)
/** A foto do item; sem foto, o desenho do que é do estoque ou o ícone de onde veio. */
export function PickPic({ food, x, itemId }: { food: Food; x: Picked; itemId?: string }) {
  const Icon = x.wish ? Heart : x.beauty ? Sparkles : x.geral ? ShoppingBag : null
  return Icon && !x.image ? <span className="mk-pic" aria-hidden><Icon /></span> : <ShopPic food={food} s={{ name: x.name, itemId, category: null, image: x.image ?? null }} />
}
export const stockByName = (food: Food, name: string) => food.items.find((x) => isProduct(x) && fold(x.name) === fold(name))

/** Põe os escolhidos na lista: do estoque vão com o cadastro; Wishlist, Beleza e Compras gerais continuam ligados ao original. */
export function putPicks(food: Food, picks: Picked[], listId: string | null) {
  picks.forEach((x, i) => {
    const { name, qty, unit } = x
    if (x.geral) return void food.updateShop.mutate({ id: x.geral.id, patch: { status: 'pendente', listId, qty } })
    const src = x.wish ? { origin: 'wishlist', originId: x.wish.id } : x.beauty ? { origin: 'beleza', originId: x.beauty.id } : null
    if (src) {
      const old = food.shop.find((s) => s.origin === src.origin && s.originId === src.originId && s.status !== 'comprado')
      if (old) return void food.updateShop.mutate({ id: old.id, patch: { status: 'pendente', listId, qty } })
      const p = x.wish?.priority
      const o = x.wish ?? x.beauty!
      return void food.insertShop.mutate({ kind: 'geral', listId, name: name.slice(0, 200), category: x.beauty ? 'Beleza' : null, image: x.image ?? null, qty, unit: unit ?? null, priceEst: o.price ?? null, url: o.url ?? null, store: o.store ?? null, priority: p === 'alta' || p === 'baixa' ? p : p ? 'media' : null, ...src, sources: [], status: 'pendente', position: Date.now() + i } as never)
    }
    const it = stockByName(food, name)
    if (it) food.addToMarket([{ itemId: it.id, unit: unit ?? it.unit ?? null, need: 0, buy: qty, sources: [{ t: 'avulso', id: null, label: 'escolhido' }] }], listId)
    else food.insertShop.mutate({ kind: 'mercado', listId, itemId: null, name: name.slice(0, 200), category: null, qty, unit: unit ?? null, priceEst: null, origin: 'avulso', sources: [], status: 'pendente', position: Date.now() + i } as never)
  })
}

const NONE: WishlistItem[] = []
type Row = Picked & { sub: string | null; cat: string; itemId?: string }

/** De onde vem o item: cada estoque dela, a Wishlist e as Compras gerais, com busca e categorias. */
export function SourcePicker({ food, picks, onToggle, only }: { food: Food; picks: Picked[]; onToggle: (x: Picked) => void; /** só os estoques, ou só o de Alimentação */ only?: 'estoques' | 'alimentacao' }) {
  const beauty = useBeauty()
  const wishes = useCollection('wishlist_items').data ?? NONE
  const [from, setFrom] = useState('')
  const [cat, setCat] = useState('')
  const [q, setQ] = useState('')
  const stock = (group: string): Row[] =>
    food.items
      .filter((x) => isProduct(x) && (food.stockCatOf(x)?.group ?? 'alimentacao') === group)
      .map((x: FoodItem) => ({ name: x.name, qty: restockQty(x) || 1, image: x.photo, itemId: x.id, cat: food.stockCatOf(x)?.label ?? 'Outros', sub: x.stock == null ? null : `tem ${fmtQty(x.stock, x.unit)}` }))
  const all: { id: string; label: string; rows: Row[] }[] = [
    { id: 'alimentacao', label: 'Alimentação', rows: stock('alimentacao') },
    ...(only === 'alimentacao'
      ? []
      : [
          { id: 'casa', label: 'Casa', rows: stock('casa') },
          { id: 'bruxaria', label: 'Espiritualidade', rows: stock('bruxaria') },
        ]),
    ...(only
      ? []
      : [
          { id: 'beleza', label: 'Beleza', rows: beauty.products.filter((p) => p.status !== 'descartado').map((p) => ({ name: p.name, qty: 1, image: p.photo, beauty: p, cat: p.category ?? 'Outros', sub: p.price != null ? fmtMoney(p.price) : (p.brand ?? null) })) },
          { id: 'wishlist', label: 'Wishlist', rows: wishes.filter(wishOpen).map((w) => ({ name: w.title, qty: 1, image: w.image, wish: w, cat: w.area ?? 'Outros', sub: w.price != null ? fmtMoney(w.price) : (w.store ?? null) })) },
          { id: 'gerais', label: 'Compras gerais', rows: food.shop.filter((s) => s.kind === 'geral' && !s.originId && s.status !== 'comprado' && s.status !== 'cancelado').map((s) => ({ name: s.name, qty: s.qty || 1, unit: s.unit ?? undefined, image: s.image, geral: s, cat: s.category ?? 'Outros', sub: s.priceEst != null ? fmtMoney(s.priceEst) : null })) },
        ]),
  ]
  const src = all.find((s) => s.id === from) ?? all.find((s) => s.rows.length) ?? all[0]!
  const cats = [...new Set(src.rows.map((r) => r.cat))]
  const on = cats.includes(cat) ? cat : ''
  const rows = src.rows.filter((r) => (!on || r.cat === on) && fold(r.name).includes(fold(q))).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
  return (
    <div className="mk-from">
      {all.length > 1 && <CountChips label="De onde" value={src.id} onChange={(v) => (setFrom(v), setCat(''))} options={all.map((s) => ({ value: s.id, label: s.label, n: s.rows.length }))} />}
      <div className="flex flex-wrap items-center gap-2">
        <SearchBox className="tb-search" label={`Buscar em ${src.label}`} value={q} onChange={setQ} />
        {cats.length > 1 && (
          <select className="fd-sel" aria-label={`Categoria em ${src.label}`} value={on} onChange={(e) => setCat(e.target.value)}>
            <option value="">Todas as categorias</option>
            {cats.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        )}
      </div>
      <ul aria-label={`Itens de ${src.label}`}>
        {rows.map(({ sub, cat: _c, itemId, ...x }) => {
          const has = picks.some((p) => pickKey(p) === pickKey(x))
          return (
            <li key={itemId ?? pickKey(x)}>
              <button type="button" aria-pressed={has} onClick={() => onToggle(x)}>
                <PickPic food={food} x={x} itemId={itemId} />
                <span>
                  <b>{x.name}</b>
                  {sub && <small>{sub}</small>}
                </span>
                {has && <Check aria-hidden />}
              </button>
            </li>
          )
        })}
      </ul>
      {!rows.length && <p className="m-0 text-sm text-muted">{q ? 'Nada com esse nome.' : `Nada em ${src.label} ainda.`}</p>}
    </div>
  )
}
