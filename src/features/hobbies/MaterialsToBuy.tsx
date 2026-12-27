import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { ShoppingCart } from 'lucide-react'
import { Button } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import type { Hobby } from '@/domain/entities'
import { materialsOf } from '@/domain/hobbies'
import { useFood } from '../food/useFood'

/** Materiais do hobby › Compras (28/12): escolhe quais e em qual lista. O gasto vai para Finanças quando ela marca como comprado, como tudo nas Compras. */
export function MaterialsToBuy({ hobby }: { hobby: Hobby }) {
  const food = useFood()
  const all = materialsOf(hobby.materials)
  const [open, setOpen] = useState(false)
  const [picked, setPicked] = useState<string[]>([])
  const [listId, setListId] = useState('')
  const from = `hobby:${hobby.id}`
  const mine = food.shop.filter((s) => s.originId === from && s.status !== 'cancelado')
  const waiting = (n: string) => mine.some((s) => s.name === n && s.status !== 'comprado')
  const bought = (n: string) => mine.some((s) => s.name === n && s.status === 'comprado')
  const lists = food.lists.filter((l) => l.status === 'aberta')
  if (!all.length) return null
  const send = () => {
    for (const [i, name] of picked.entries()) food.insertShop.mutate({ kind: 'geral', listId: listId || null, name, category: 'Hobbies', qty: 1, unit: null, origin: 'avulso', originId: from, sources: [{ t: 'avulso', id: hobby.id, label: hobby.name.slice(0, 120) }], status: 'pendente', position: Date.now() + i } as never)
    toast({ message: `${picked.length} ${picked.length === 1 ? 'material foi' : 'materiais foram'} para ${listId ? `a lista “${lists.find((l) => l.id === listId)?.name}”` : 'as Compras gerais'}.` })
    setOpen(false)
    setPicked([])
  }
  return (
    <div className="flex flex-col gap-2">
      {mine.length > 0 && (
        <small className="text-muted">
          {mine.filter((s) => s.status !== 'comprado').length} para comprar · {mine.filter((s) => s.status === 'comprado').length} comprados ·{' '}
          <Link to={'/pilares/financas/compras' as never} className="link-btn">
            ver nas Compras
          </Link>
        </small>
      )}
      {!open ? (
        <Button size="sm" variant="secondary" className="self-start" onClick={() => (setPicked(all.filter((n) => !waiting(n) && !bought(n))), setOpen(true))}>
          <ShoppingCart aria-hidden /> Pôr em lista de compras
        </Button>
      ) : (
        <>
          <ul className="pick-list" aria-label="Materiais para comprar">
            {all.map((n) => (
              <li key={n}>
                <label>
                  <input type="checkbox" checked={picked.includes(n)} disabled={waiting(n)} onChange={() => setPicked((l) => (l.includes(n) ? l.filter((x) => x !== n) : [...l, n]))} />
                  <span className="min-w-0 flex-1 truncate">{n}</span>
                  {(waiting(n) || bought(n)) && <small className="text-muted">{waiting(n) ? 'já está nas Compras' : 'comprado antes'}</small>}
                </label>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center gap-2">
            <select className="select-sm" aria-label="Em qual lista" value={listId} onChange={(e) => setListId(e.target.value)}>
              <option value="">Compras gerais</option>
              {lists.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
            <span className="ml-auto flex gap-2">
              <Button size="sm" variant="secondary" onClick={() => setOpen(false)}>
                Cancelar
              </Button>
              <Button size="sm" disabled={!picked.length} onClick={send}>
                Pôr na lista
              </Button>
            </span>
          </div>
        </>
      )}
    </div>
  )
}
