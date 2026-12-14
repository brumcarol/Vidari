import type { CSSProperties } from 'react'
import { ExternalLink, Sparkles } from 'lucide-react'
import { useCollection, useInsert, useUpdate } from '@/data/hooks'
import { Checkbox } from '@/design-system/components'
import type { BeautyProduct } from '@/domain/entities'
import { todayISO } from '@/lib/format'
import { matchesItem } from '@/lib/search'
import { priceLabel } from '../house/WishDialog'
import { Photo } from '../explore/PhotoField'
import { EditPencil } from '../common/EditPencil'
import { useEditItem, useOpenItem } from '../item/useOpenItem'

const EMPTY: never[] = []

/**
 * Os produtos de beleza com status "Quero comprar" (14/12): aparecem na Wishlist sem virar outro registro.
 * Tocar abre o produto; "Comprei" passa para Em uso e guarda a embalagem comprada hoje.
 */
export function BeautyWishSection({ search, onlyFav }: { search: string; onlyFav: boolean }) {
  const products = (useCollection('beauty_products').data ?? EMPTY).filter((p) => p.status === 'quero' && (!onlyFav || p.favorite) && matchesItem(p, search)).sort((a, b) => a.position - b.position)
  const update = useUpdate('beauty_products')
  const insertPack = useInsert('beauty_packs')
  const openItem = useOpenItem()
  const editItem = useEditItem()
  if (!products.length) return null
  const toBuy = products.reduce((s, p) => s + (p.price ?? 0), 0)
  const bought = (p: BeautyProduct) => {
    update.mutate({ id: p.id, patch: { status: 'em_uso' } })
    insertPack.mutate({ productId: p.id, price: p.price ?? null, boughtOn: todayISO(), store: p.store ?? null, size: p.size ?? null, openedOn: null, finishedOn: null, notes: null })
  }
  return (
    <section className="wish-section" style={{ '--c': 'var(--v-pillar-beleza)' } as CSSProperties} aria-label="Beleza">
      <div className="wish-section-head">
        <i className="cat-dot" aria-hidden />
        <h2>Beleza</h2>
        <span className="text-xs text-muted">
          {products.length} {products.length === 1 ? 'produto' : 'produtos'}
          {toBuy > 0 ? ` · ${priceLabel(toBuy)}` : ''} · vêm de Produtos (Beleza)
        </span>
      </div>
      <ul className="wish-cards">
        {products.map((p) => (
          <li key={p.id} className="wish-card">
            <button type="button" className="wish-card-photo" onClick={() => openItem('produto', p.id)} aria-label={`Abrir ${p.name}`}>
              {p.photo ? <Photo src={p.photo} alt="" /> : <Sparkles aria-hidden />}
            </button>
            <div className="wish-card-body">
              <div className="flex items-start gap-2">
                <Checkbox checked={false} onChange={(v) => v && bought(p)} label={`Comprei ${p.name}`} />
                <button type="button" className="wish-row-title flex-1 text-left" onClick={() => openItem('produto', p.id)}>
                  {p.name}
                </button>
                <EditPencil title={p.name} onClick={() => editItem('produto', p.id)} />
              </div>
              <div className="wish-card-meta">
                {p.price != null && <b className="wish-price">{priceLabel(p.price)}</b>}
                {p.brand && <span>{p.brand}</span>}
                {p.store && <span>{p.store}</span>}
                {p.url && (
                  <a className="wish-link" href={p.url} target="_blank" rel="noopener noreferrer" aria-label={`Abrir o link de ${p.name}`}>
                    <ExternalLink aria-hidden />
                  </a>
                )}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
