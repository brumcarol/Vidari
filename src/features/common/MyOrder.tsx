import { createContext, useContext, type ReactNode } from 'react'
import { usePreference } from '../prefs/usePreference'
import { DragHandle, useDragReorder } from './Reorder'
import { cn } from '@/lib/cn'

/**
 * “Minha ordem” (pedido de 08/12, noite): a ordem que ela arrasta pelo ⋮⋮ numa página fica guardada (preferência
 * `ordem:<página>`) e vale em todas as visualizações dela. Coisas novas entram no começo; as escondidas por um filtro
 * guardam o lugar delas.
 */
export function reorderKeys(saved: string[], visible: string[], id: string, toIndex: number): string[] {
  const from = visible.indexOf(id)
  if (from < 0) return saved
  const to = Math.max(0, Math.min(visible.length - 1, toIndex))
  const next = [...visible]
  const [it] = next.splice(from, 1)
  next.splice(to, 0, it!)
  const seen = new Set(saved)
  // a base: as que ainda não estavam guardadas entram no começo, como aparecem
  const base = [...visible.filter((k) => !seen.has(k)), ...saved]
  const vis = new Set(visible)
  let i = 0
  return base.map((k) => (vis.has(k) ? next[i++]! : k))
}

export function applyOrder<T>(items: T[], keyOf: (x: T) => string, saved: string[]): T[] {
  if (!saved.length) return items
  const at = new Map(saved.map((k, i) => [k, i]))
  return items
    .map((x, i) => ({ x, i, o: at.get(keyOf(x)) }))
    .sort((a, b) => (a.o == null && b.o == null ? a.i - b.i : a.o == null ? -1 : b.o == null ? 1 : a.o - b.o))
    .map((r) => r.x)
}

export type MyOrder = { scope: string; on: boolean; keys: string[]; apply: <T>(items: T[], keyOf: (x: T) => string) => T[]; move: (visible: string[], id: string, to: number) => void; reset: () => void }

export function useMyOrder(scope: string): MyOrder {
  const { value, save } = usePreference<{ keys: string[] }>(`ordem:${scope}`, { keys: [] })
  const keys = Array.isArray(value.keys) ? value.keys : []
  return {
    scope,
    on: keys.length > 0,
    keys,
    apply: (items, keyOf) => applyOrder(items, keyOf, keys),
    move: (visible, id, to) => save({ keys: reorderKeys(keys, visible, id, to).slice(0, 2000) }),
    reset: () => save({ keys: [] }),
  }
}

const Ctx = createContext<MyOrder | null>(null)

/** Liga o ⋮⋮ nas visualizações de dentro (listas, cartões, pôsteres…). */
export function MyOrderScope({ order, children }: { order: MyOrder; children: ReactNode }) {
  return <Ctx.Provider value={order}>{children}</Ctx.Provider>
}

/**
 * Para uma visualização: devolve o arrastar da lista mostrada (na ordem em que aparece) ou `null` quando a página
 * não tem “Minha ordem” (ou quando outra ordem manda, ex.: Classificar da tabela).
 */
export function useOrderDrag(keys: string[], off?: boolean) {
  const order = useContext(Ctx)
  const list = keys.map((id, position) => ({ id, position }))
  const d = useDragReorder(null, list, { onMove: (id, to) => order?.move(keys, id, to) })
  return order && !off ? d : null
}

/**
 * Uma grade (ou lista) própria de uma página com o ⋮⋮ em cada item: cartões ganham o ⋮⋮ no canto,
 * listas (`inline`) ganham o ⋮⋮ no começo da linha.
 */
export function OwnGrid<T extends { id: string }>({ items, name, children, className, label, itemClass, inline, tail }: { items: T[]; name: (x: T) => string; children: (x: T) => ReactNode; className: string; label: string; itemClass?: string; inline?: boolean; /** um último item fixo (ex.: “+ livro”), fora do arrastar */ tail?: ReactNode }) {
  const d = useOrderDrag(items.map((x) => x.id))
  return (
    <ul className={className} aria-label={label} {...(d ? (inline ? d.listProps : d.gridProps) : {})}>
      {items.map((x) => (
        <li key={x.id} data-reorder-id={d ? x.id : undefined} className={cn(itemClass, !inline && 'relative', d?.rowProps(x.id).className) || undefined}>
          {d && <DragHandle {...d.handleProps(x.id, name(x))} className={inline ? 'drag-handle-auto' : 'drag-handle-over'} />}
          {children(x)}
        </li>
      ))}
      {tail && <li>{tail}</li>}
    </ul>
  )
}
