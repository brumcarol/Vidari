import { useNavigate } from '@tanstack/react-router'
import { ShoppingBasket } from 'lucide-react'
import { useCollection } from '@/data/hooks'
import { Button } from '@/design-system/components'
import { tripListId } from '@/domain/calendar'
import { fmtMoney } from '@/domain/food'
import { usePeek } from '../item/peek'

const EMPTY: never[] = []

/** Na ida ao mercado (28/12): a lista ligada, com os itens, o que falta pegar, o previsto e “Abrir a lista”. */
export function TripListBox({ eventId }: { eventId: string }) {
  const navigate = useNavigate()
  const close = usePeek((s) => s.close)
  const id = tripListId(useCollection('entity_links').data, eventId)
  const list = (useCollection('shop_lists').data ?? EMPTY).find((l) => l.id === id && !l.deletedAt)
  const rows = (useCollection('shop_items').data ?? EMPTY).filter((s) => s.listId === id && !s.deletedAt && s.status !== 'cancelado')
  if (!list) return null
  const got = rows.filter((r) => r.status === 'comprado' || (r.status === 'selecionado' && r.boughtQty != null)).length
  const est = rows.reduce((t, r) => t + (r.priceEst ?? 0), 0)
  const go = () => {
    close()
    void navigate({ to: '/pilares/financas/compras/listas', search: { lista: list.id } } as never)
  }
  return (
    <section className="item-panel item-steps trip-box" aria-label={`Lista ${list.name}`}>
      <header>
        <ShoppingBasket aria-hidden />
        <b>{list.name}</b>
        <small>{[rows.length ? `${got} de ${rows.length} no carrinho` : 'ainda sem itens', est ? `previsto ${fmtMoney(est)}` : null].filter(Boolean).join(' · ')}</small>
      </header>
      {rows.length > 0 && (
        <ul>
          {rows.slice(0, 10).map((r) => (
            <li key={r.id}>{r.name}</li>
          ))}
          {rows.length > 10 && <li>e mais {rows.length - 10}</li>}
        </ul>
      )}
      <Button size="sm" onClick={go}>
        Abrir a lista
      </Button>
    </section>
  )
}
