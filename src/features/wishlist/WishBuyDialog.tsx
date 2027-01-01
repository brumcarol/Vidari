import { useState } from 'react'
import { Button, Dialog, Segmented, SelectField, TextField } from '@/design-system/components'
import { todayISO } from '@/lib/format'
import { parsePrice } from '../house/WishDialog'
import type { Wish, Wishes } from './useWishes'

/** “Comprei”: quanto pagou, se já está com ela ou se está a caminho, e a despesa em Finanças (ela confere antes). */
export function WishBuyDialog({ wish, wishes, onClose }: { wish: Wish | null; wishes: Wishes; onClose: () => void }) {
  return (
    <Dialog side open={!!wish} onOpenChange={(o) => !o && onClose()} title={wish ? `Comprei: ${wish.title}` : ''} eyebrow="Wishlist">
      {wish && <Form key={wish.key} w={wish} wishes={wishes} onClose={onClose} />}
    </Dialog>
  )
}

function Form({ w, wishes, onClose }: { w: Wish; wishes: Wishes; onClose: () => void }) {
  const [price, setPrice] = useState(w.price != null ? String(w.price).replace('.', ',') : '')
  const [store, setStore] = useState(w.store ?? '')
  const [day, setDay] = useState(todayISO())
  const [where, setWhere] = useState<'comigo' | 'caminho'>('comigo')
  const [arrives, setArrives] = useState('')
  const house = w.wish?.area === 'casa'
  const [stock, setStock] = useState(true)
  const [launch, setLaunch] = useState(true)
  const [cat, setCat] = useState(wishes.expenseCatOf(w) ?? '')
  const p = parsePrice(price)
  const save = (e: React.FormEvent) => {
    e.preventDefault()
    if (p === 'erro') return
    wishes.buy(w, { price: p, store: store.trim() || null, day: day || todayISO(), coming: where === 'caminho', arrives: where === 'caminho' && arrives ? arrives : null, expenseCat: launch && p ? cat || null : null, stock: house && stock })
    onClose()
  }
  return (
    <form className="flex flex-col gap-4" onSubmit={save}>
      <div className="grid gap-3 tablet:grid-cols-2">
        <TextField label="Quanto pagou (R$)" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} autoFocus hint={p === 'erro' ? 'Escreva um número, ex.: 59,90' : undefined} />
        <TextField label="Loja" value={store} onChange={(e) => setStore(e.target.value)} maxLength={120} />
        <TextField label="Comprei em" type="date" value={day} onChange={(e) => setDay(e.target.value)} />
      </div>
      <Segmented label="Onde está" value={where} onChange={setWhere} options={[{ value: 'comigo', label: 'Já está comigo' }, { value: 'caminho', label: 'Está a caminho' }]} />
      {where === 'caminho' && <TextField label="Chega até" type="date" value={arrives} onChange={(e) => setArrives(e.target.value)} hint="Opcional" />}
      {house && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={stock} onChange={(e) => setStock(e.target.checked)} /> Pôr no Estoque da casa{where === 'caminho' ? ' quando chegar' : ''}
        </label>
      )}
      <div className="flex flex-col gap-2">
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={launch} onChange={(e) => setLaunch(e.target.checked)} /> Anotar em Despesas variáveis
        </label>
        {launch && <SelectField label="Categoria da despesa" value={cat} onChange={(e) => setCat(e.target.value)} options={wishes.expenseCats.map((c) => ({ value: c.id, label: c.name }))} />}
        {launch && !p && <p className="m-0 text-xs text-muted">Sem o valor, nada é anotado em Finanças.</p>}
      </div>
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>
          Cancelar
        </Button>
        <Button type="submit" disabled={p === 'erro'}>
          Marcar comprado
        </Button>
      </div>
    </form>
  )
}
