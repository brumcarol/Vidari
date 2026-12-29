import { useState } from 'react'
import { Plus } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { Button, Card } from '@/design-system/components'
import { useCollection } from '@/data/hooks'
import { wishOpen, type WishlistItem } from '@/domain/entities'
import { spiritWishCats, wishAreaOfCat } from '@/domain/wishlist'
import { formatCurrency } from '@/lib/format'
import { useDragScroll } from '@/lib/useDragScroll'
import { Photo } from '../explore/PhotoField'
import { WitchPic } from '../food/WitchVessels'
import { WishDialog } from '../house/WishDialog'
import { useWishCats } from '../wishlist/useWishCats'
import { WishItemDialog } from '../wishlist/WishItemDialog'

/** O que falta comprar para as práticas (29/12): os itens da Wishlist na categoria de Espiritualidade. */
export function ToBuy({ wide }: { wide?: boolean }) {
  const cats = spiritWishCats(useWishCats().cats)
  const all = (useCollection('wishlist_items').data ?? []) as WishlistItem[]
  const areas = new Set(cats.map((c) => wishAreaOfCat(c.id)))
  const list = all.filter((w) => w.area && areas.has(w.area) && wishOpen(w)).sort((a, b) => a.position - b.position)
  const row = useDragScroll<HTMLUListElement>()
  const [open, setOpen] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  return (
    <Card className={wide ? 'is-two is-full' : undefined} icon="shopping-bag" label="Para comprar" title={<>Para comprar {list.length > 0 && <span className="card-count">{list.length}</span>}</>} headExtra={<Button size="sm" variant="secondary" onClick={() => setAdding(true)}><Plus aria-hidden /> Item</Button>} action={{ label: 'Ver tudo', to: pageByKey('wishlist')!.path }}>
      {list.length ? (
        <ul ref={row} className="tobuy">
          {list.map((w) => (
            <li key={w.id}>
              <button type="button" onClick={() => setOpen(w.id)}>
                <span className="tobuy-pic">
                  <Photo src={w.image} alt="" fallback={<WitchPic name={w.title} />} />
                </span>
                <b>{w.title}</b>
                {w.price != null && <small>{formatCurrency(w.price)}</small>}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="m-0 text-sm text-muted">O que você puser na Wishlist em {cats[0]?.name ?? 'Espiritualidade'} aparece aqui.</p>
      )}
      <WishDialog item={null} creating={adding} area={wishAreaOfCat(cats[0]?.id ?? 'espiritualidade')} onOpenChange={(o) => !o && setAdding(false)} />
      <WishItemDialog itemId={open} onClose={() => setOpen(null)} />
    </Card>
  )
}
