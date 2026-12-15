import { useMemo, type CSSProperties } from 'react'
import { offerExpense } from '../links/ExpenseButton'
import { useNavigate } from '@tanstack/react-router'
import { Shirt } from 'lucide-react'
import { useCollection, useUpdate } from '@/data/hooks'
import { Checkbox } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import type { WardrobeItem } from '@/domain/entities'
import { allOptions, defaultStatus, itemTitle, WISH_STATUS } from '@/domain/wardrobe'
import { todayISO } from '@/lib/format'
import { matchesQuery } from '@/lib/search'
import { priceLabel } from '../house/WishDialog'
import { Photo } from '../explore/PhotoField'

const EMPTY: never[] = []

/**
 * As peças do Guarda-roupa no estado “Quero comprar” (16/12): aparecem na Wishlist sem virar outro registro.
 * Tocar abre a peça; “Comprei” passa para o estado padrão (Em uso) com a data de hoje.
 */
export function WardrobeWishSection({ search, onlyFav }: { search: string; onlyFav: boolean }) {
  const rows = useCollection('wardrobe_options').data ?? EMPTY
  const o = useMemo(() => allOptions(rows.filter((r) => !r.deletedAt)), [rows])
  const items = (useCollection('wardrobe_items').data ?? EMPTY).filter((i) => !i.deletedAt && i.status === WISH_STATUS && (!onlyFav || i.favorite) && (!search.trim() || matchesQuery(`${itemTitle(i, o)} ${i.brand ?? ''} ${i.store ?? ''}`, search)))
  const update = useUpdate('wardrobe_items')
  const navigate = useNavigate()
  if (!items.length) return null
  const toBuy = items.reduce((s, i) => s + (i.price ?? 0), 0)
  const open = (i: WardrobeItem) => void navigate({ to: '/pilares/beleza/guarda-roupa', search: { parte: 'acervo', id: i.id } } as never)
  const bought = (i: WardrobeItem) => {
    update.mutate({ id: i.id, patch: { status: defaultStatus(o), acquiredOn: i.acquiredOn ?? todayISO() } })
    if (i.price) offerExpense(`${itemTitle(i, o)} entrou no acervo.`, { description: [itemTitle(i, o), i.store].filter(Boolean).join(' · '), amount: i.price, kind: 'roupa', from: { type: 'peca', id: i.id } })
    else toast({ message: `${itemTitle(i, o)} entrou no acervo.`, action: { label: 'Abrir', onClick: () => open(i) } })
  }
  return (
    <section className="wish-section" style={{ '--c': 'var(--v-pillar-beleza)' } as CSSProperties} aria-label="Guarda-roupa">
      <div className="wish-section-head">
        <i className="cat-dot" aria-hidden />
        <h2>Guarda-roupa</h2>
        <span className="text-xs text-muted">
          {items.length} {items.length === 1 ? 'peça' : 'peças'}
          {toBuy > 0 ? ` · ${priceLabel(toBuy)}` : ''} · vêm do Guarda-roupa (estado “Quero comprar”)
        </span>
      </div>
      <ul className="wish-cards">
        {items.map((i) => (
          <li key={i.id} className="wish-card">
            <button type="button" className="wish-card-photo" onClick={() => open(i)} aria-label={`Abrir ${itemTitle(i, o)}`}>
              {i.photos[0] ? <Photo src={i.photos[0]} alt="" /> : <Shirt aria-hidden />}
            </button>
            <div className="wish-card-body">
              <div className="flex items-start gap-2">
                <Checkbox checked={false} onChange={(v) => v && bought(i)} label={`Comprei ${itemTitle(i, o)}`} />
                <button type="button" className="wish-row-title flex-1 text-left" onClick={() => open(i)}>
                  {itemTitle(i, o)}
                </button>
              </div>
              <div className="wish-card-meta">
                {i.price != null && <b className="wish-price">{priceLabel(i.price)}</b>}
                {i.brand && <span>{i.brand}</span>}
                {i.store && <span>{i.store}</span>}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
