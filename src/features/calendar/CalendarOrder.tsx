import type { ReactNode } from 'react'
import { usePreference } from '../prefs/usePreference'
import { DragHandle, useDragReorder } from '../common/Reorder'
import { reorderKeys } from '../common/MyOrder'
import type { CalendarItem } from '@/domain/calendar'

/**
 * Ordem que ela arrasta pelo ⋮⋮ dentro de um dia, no Calendário (Mensal, Semanal) e na mini página do dia (13/12).
 * Fica na preferência `ordem:calendario-<visão>` (em todos os aparelhos), uma lista de chaves dos itens ("e:id", "t:id"…):
 * um item que se repete fica no mesmo lugar em todos os dias. Cada visão tem a sua ordem.
 */
export type CalendarOrderScope = 'mes' | 'semana' | 'dia-detalhe'

/**
 * Põe na ordem guardada só os itens que ela já arrastou, nos lugares que eles ocupam na lista;
 * os outros continuam onde estavam (pelo horário).
 */
export function keepOrder<T>(items: T[], keyOf: (x: T) => string, saved: string[]): T[] {
  if (!saved.length) return items
  const at = new Map(saved.map((k, i) => [k, i]))
  const listed = items.filter((x) => at.has(keyOf(x))).sort((a, b) => at.get(keyOf(a))! - at.get(keyOf(b))!)
  let i = 0
  return items.map((x) => (at.has(keyOf(x)) ? listed[i++]! : x))
}

export function useCalendarOrder(scope: CalendarOrderScope) {
  const { value, save } = usePreference<{ keys: string[] }>(`ordem:calendario-${scope}`, { keys: [] })
  const keys = Array.isArray(value.keys) ? value.keys : []
  return {
    sort: (items: CalendarItem[]) => keepOrder(items, (x) => x.key, keys),
    // guarda a ordem de todos os itens mostrados naquele dia (assim os que não foram arrastados também ficam no lugar)
    move: (visible: string[], key: string, to: number) => {
      const seen = new Set(keys)
      const base = [...keys, ...visible.filter((k) => !seen.has(k))]
      save({ keys: reorderKeys(base, visible, key, to).slice(-3000) })
    },
  }
}
export type CalendarOrder = ReturnType<typeof useCalendarOrder>

/**
 * Os itens de um dia com o ⋮⋮ de arrastar. `row` desenha cada item e recebe o ⋮⋮ e as props da linha
 * (para pôr no elemento de fora do item).
 */
export function OrderedItems({ items, order, className, row }: { items: CalendarItem[]; order: CalendarOrder; className?: string; row: (it: CalendarItem, handle: ReactNode, rowProps: { 'data-reorder-id': string; className: string }) => ReactNode }) {
  const keys = items.map((i) => i.key)
  const d = useDragReorder(
    null,
    keys.map((id, position) => ({ id, position })),
    { onMove: (id, to) => order.move(keys, id, to) },
  )
  return (
    <div className={className} {...d.listProps}>
      {items.map((it) => {
        const rp = d.rowProps(it.key)
        return row(it, items.length > 1 ? <DragHandle {...d.handleProps(it.key, it.title)} className="cal-drag" /> : null, { 'data-reorder-id': rp['data-reorder-id'], className: rp.className || '' })
      })}
    </div>
  )
}
