import { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import type { HouseTask } from '@/domain/entities'
import { useCollection } from '@/data/hooks'
import { useBeautyUses } from '@/domain/beauty-ask'
import { matchesQuery } from '@/lib/search'
import { useFood } from '../food/useFood'

type Use = NonNullable<HouseTask['stockUses']>[number]
const fmt = (n: number) => String(n).replace('.', ',')

/** Produtos do Estoque que a tarefa gasta (90): cada vez que ela marca a tarefa, a quantidade sai do Estoque. */
export function StockUsesField({ value, onChange }: { value: Use[]; onChange: (v: Use[]) => void }) {
  const food = useFood()
  const [q, setQ] = useState('')
  const free = food.items.filter((i) => (i.kind === 'produto' || i.kind === 'ingrediente') && !value.some((u) => u.id === i.id))
  const home = (i: (typeof free)[number]) => food.stockCatOf(i)?.group === 'casa'
  const found = (q.trim() ? free.filter((i) => matchesQuery(`${i.name} ${i.brand ?? ''}`, q)) : free.filter(home)).slice(0, 10)
  return (
    <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
      <legend className="field-label mb-1">Produtos do Estoque</legend>
      {value.length > 0 && (
        <ul className="m-0 flex list-none flex-col gap-2 p-0" aria-label="Produtos do Estoque desta tarefa">
          {value.map((u) => {
            const it = food.byId.get(u.id)
            if (!it) return null
            return (
              <li key={u.id} className="su-row">
                <span>
                  <b>{it.name}</b>
                  <small>{it.stock == null ? 'sem quantidade no Estoque: não desconta' : `tem ${fmt(it.stock)} ${it.unit ?? ''}`}</small>
                </span>
                <label>
                  gasta
                  <input
                    className="input"
                    inputMode="decimal"
                    aria-label={`Quanto gasta de ${it.name} por vez`}
                    defaultValue={fmt(u.qty)}
                    onChange={(e) => {
                      const n = Number(e.target.value.replace(',', '.'))
                      if (Number.isFinite(n) && n >= 0) onChange(value.map((x) => (x.id === u.id ? { ...x, qty: n } : x)))
                    }}
                  />
                  {it.unit ?? 'un'}
                </label>
                <button type="button" className="icon-btn" aria-label={`Tirar ${it.name}`} onClick={() => onChange(value.filter((x) => x.id !== u.id))}>
                  <X className="h-4 w-4" />
                </button>
              </li>
            )
          })}
        </ul>
      )}
      <input className="input" aria-label="Buscar no Estoque" placeholder="Buscar no Estoque" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()} />
      {found.length > 0 && (
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Escolher do Estoque">
          {found.map((i) => (
            <button key={i.id} type="button" className="chip" onClick={() => (onChange([...value, { id: i.id, qty: 1 }]), setQ(''))}>
              + {i.name}
            </button>
          ))}
        </div>
      )}
      <p className="m-0 text-xs text-muted">{found.length || value.length ? 'Cada vez que você marca a tarefa, essa quantidade sai do Estoque. Desmarcar devolve.' : q ? 'Nada no Estoque com esse nome.' : 'Cadastre os produtos de limpeza no Estoque para escolher aqui.'}</p>
    </fieldset>
  )
}

/** Desconta do Estoque quando uma tarefa da casa é marcada e devolve quando é desmarcada. Não mostra nada. */
export function HouseAutoUses() {
  const next = useBeautyUses((s) => s.queue.find((e) => e.houseTaskId))
  const take = useBeautyUses((s) => s.take)
  const tasksQ = useCollection('house_tasks')
  const food = useFood()
  const ready = !food.loading && !tasksQ.isLoading
  useEffect(() => {
    if (!ready || !next) return
    const task = tasksQ.data?.find((t) => t.id === next.houseTaskId)
    for (const u of task?.stockUses ?? []) {
      const it = food.byId.get(u.id)
      if (!it || it.stock == null || !u.qty) continue
      const ref = `tarefa:${next.blockId}`
      if (next.delta > 0) food.moveStock(it, -Math.min(it.stock, u.qty * next.delta), 'uso', { ref, note: task!.title, day: next.date })
      else {
        // devolve só o que saiu de verdade neste dia
        const out = -food.moves.filter((m) => !m.deletedAt && m.itemId === it.id && m.ref === ref && m.day === next.date).reduce((n, m) => n + m.delta, 0)
        food.moveStock(it, Math.max(0, Math.min(out, u.qty * -next.delta)), 'uso', { ref, note: `${task!.title} (desmarcada)`, day: next.date })
      }
    }
    take(next.key)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, next?.key])
  return null
}
