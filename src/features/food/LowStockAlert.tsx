import { ShoppingBasket } from 'lucide-react'
import { Button } from '@/design-system/components'
import { fmtQty, restockQty, stockState } from '@/domain/food'
import { useFood } from './useFood'

/**
 * Estoque da casa acabando (23/12, integrações I4 e I5): limpeza, banheiro, lavanderia, produtos para casa e gatos
 * (ração e areia). Só avisa; pôr no Mercado é um toque dela (a quantidade é a que falta para o ideal ou o mínimo).
 */
export function LowStockAlert({ groups = ['limpeza', 'banheiro', 'lavanderia', 'casa', 'gatos'], title = 'Acabando em casa' }: { groups?: string[]; title?: string }) {
  const food = useFood()
  const low = food.items.filter((i) => (i.kind === 'ingrediente' || i.kind === 'produto') && i.marketCat && groups.includes(i.marketCat) && ['acabando', 'acabou'].includes(stockState(i)))
  if (!low.length) return null
  const cats = low.some((i) => i.marketCat === 'gatos')
  return (
    <div className="fd-alert is-red" role="status">
      <ShoppingBasket aria-hidden className="h-4 w-4" />
      <span>
        <b>{title}:</b> {low.map((i) => `${food.marketCatOf(i.marketCat)?.emoji ?? ''} ${i.name} (${fmtQty(i.stock, i.unit)})`).join(', ')}
        {cats ? ' · confira os gatos' : ''}
      </span>
      <Button
        size="sm"
        variant="secondary"
        className="ml-auto"
        onClick={() => food.addToMarket(low.map((i) => ({ itemId: i.id, unit: i.unit ?? null, need: 0, buy: restockQty(i) || 1, sources: [{ t: 'estoque', id: i.id, label: 'acabando em casa' }] })), null)}
      >
        Pôr no Mercado
      </Button>
    </div>
  )
}
