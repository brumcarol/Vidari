import { useState } from 'react'
import { X } from 'lucide-react'
import { Button, Dialog } from '@/design-system/components'
import type { MarketCat } from '@/domain/food'
import { newId } from '@/lib/id'
import type { Food } from './useFood'

type Row = { key: string; label: string; emoji: string; general: boolean; market?: MarketCat }

const whereFrom = (r: Row) => (r.market?.group === 'alimentacao' ? 'do cardápio, das receitas e do estoque' : r.market ? 'à mão e do estoque da casa' : r.label === 'Beleza' ? 'dos produtos de Beleza e à mão' : r.label === 'Roupas' ? 'da Wishlist, do Guarda-roupa e à mão' : 'da Wishlist e à mão')

/** Editar categorias (prévia de 27/12): ela decide o que é do Mercado e o que é das Compras gerais. */
export function BuyCatsDialog({ food, onClose }: { food: Food; onClose: () => void }) {
  const [rows, setRows] = useState<Row[]>(() => [
    ...food.marketCats.map((c) => ({ key: c.id, label: c.label, emoji: c.emoji, general: !!c.gerais, market: c })),
    ...food.ownShopCats.filter((l) => !food.marketCats.some((c) => c.gerais && c.label === l)).map((l) => ({ key: `g:${l}`, label: l, emoji: food.shopCatEmoji(l), general: true })),
  ])
  const upd = (key: string, p: Partial<Row>) => setRows((l) => l.map((r) => (r.key === key ? { ...r, ...p } : r)))
  const save = () => {
    const ok = rows.map((r) => ({ ...r, label: r.label.trim() })).filter((r) => r.label)
    const market = ok.filter((r) => r.market || !r.general).map((r): MarketCat => ({ ...(r.market ?? { id: newId().slice(0, 8), group: 'casa' as const }), label: r.label, emoji: r.emoji, gerais: r.general || undefined }))
    const general = ok.filter((r) => r.general && !r.market)
    food.saveBuyCats(market, general.map((r) => r.label), Object.fromEntries(general.map((r) => [r.label, r.emoji])))
    onClose()
  }
  return (
    <Dialog accent="#2f7a55" side open onOpenChange={(o) => !o && onClose()} title="Editar categorias" eyebrow="Compras">
      <p className="m-0 mb-3 text-sm text-muted">O que já está para comprar muda de lugar junto. O que vem da Wishlist e de Beleza aparece sempre nas Compras gerais.</p>
      <ul className="bcats">
        {rows.map((r) => (
          <li key={r.key}>
            <input className="is-emoji" aria-label={`Desenho de ${r.label}`} value={r.emoji} maxLength={8} onChange={(e) => upd(r.key, { emoji: e.target.value })} />
            <span>
              <input aria-label={`Nome da categoria ${r.label}`} value={r.label} maxLength={60} placeholder="Nome da categoria" onChange={(e) => upd(r.key, { label: e.target.value })} />
              <small>{whereFrom(r)}</small>
            </span>
            <span className="bcats-to" role="group" aria-label={`Para onde vai ${r.label}`}>
              <button type="button" aria-pressed={!r.general} onClick={() => upd(r.key, { general: false })}>
                Mercado
              </button>
              <button type="button" aria-pressed={r.general} onClick={() => upd(r.key, { general: true })}>
                Compras gerais
              </button>
            </span>
            <button type="button" className="icon-btn icon-btn-sm" aria-label={`Tirar ${r.label}`} title="Tirar" onClick={() => setRows((l) => l.filter((x) => x.key !== r.key))}>
              <X aria-hidden className="h-3.5 w-3.5" />
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button type="button" className="chip" onClick={() => setRows((l) => [...l, { key: newId(), label: '', emoji: '🛍️', general: true }])}>
          + Nova categoria
        </button>
        <span className="ml-auto flex gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button onClick={save}>Salvar</Button>
        </span>
      </div>
    </Dialog>
  )
}
