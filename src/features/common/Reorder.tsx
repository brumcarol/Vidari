import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { GripVertical } from 'lucide-react'
import type { CollectionName } from '@/data/collections'
import { enqueue } from '@/data/write-queue'
import { moveItem } from '@/domain/reorder'
import { nowISO } from '@/lib/id'
import { cn } from '@/lib/cn'
import { toast } from '@/design-system/components/Toaster'

type Sortable = { id: string; position: number }

/**
 * Segurar e arrastar pelo ⋮⋮ para mudar a ordem (mouse e dedo); no teclado, as setas ↑ ↓ no ⋮⋮.
 * A ordem vai para o campo `position`, o mesmo da página da coisa e do bloco da página principal.
 * Cada linha recebe `rowProps(id)`; o ⋮⋮ é o `<DragHandle {...handleProps(id, nome)} />`.
 */
export function useDragReorder<T extends Sortable>(collection: CollectionName, list: T[], opts: { groupOf?: (x: T) => string; outside?: string; onMove?: (id: string, toIndex: number) => void } = {}) {
  const [drag, setDrag] = useState<{ id: string; over: number; mark: { id: string; side: 'before' | 'after' } | null } | null>(null)
  const rows = useRef<HTMLElement | null>(null)

  const commit = (id: string, toIndex: number) => {
    if (opts.onMove) return opts.onMove(id, toIndex)
    // quando a ordem da lista segue outra coisa antes (ex.: o prazo), só dá para trocar dentro do mesmo grupo
    if (opts.groupOf) {
      const moved = list.find((x) => x.id === id)!
      const rest = list.filter((x) => x.id !== id)
      const near = [rest[toIndex - 1], rest[toIndex]].filter(Boolean) as T[]
      if (near.length && !near.some((x) => opts.groupOf!(x) === opts.groupOf!(moved))) {
        if (opts.outside) toast({ message: opts.outside })
        return
      }
    }
    const now = nowISO()
    for (const c of moveItem(list, id, toIndex)) enqueue(collection, 'update', c.id, { position: c.position, updatedAt: now })
  }
  const rowEls = () => (rows.current ? Array.from(rows.current.querySelectorAll<HTMLElement>(':scope [data-reorder-id]')) : [])
  /** Onde o item cai, como índice em `list` (a lista mostrada pode ser só um pedaço dela, ex.: um grupo), e em qual linha mostrar a marca. */
  const dropAt = (y: number): { over: number; mark: { id: string; side: 'before' | 'after' } | null } => {
    const els = rowEls()
    if (!els.length) return { over: 0, mark: null }
    const el = els.find((x) => {
      const r = x.getBoundingClientRect()
      return y < r.top + r.height / 2
    })
    const target = el ?? els[els.length - 1]!
    const id = target.dataset.reorderId!
    const i = list.findIndex((x) => x.id === id)
    return el ? { over: i, mark: { id, side: 'before' } } : { over: i + 1, mark: { id, side: 'after' } }
  }

  const handleProps = (id: string, name: string) => ({
    label: `Mudar a ordem: ${name}`,
    onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
      if (e.button !== 0) return
      e.preventDefault()
      rows.current = e.currentTarget.closest<HTMLElement>('[data-reorder-list]')
      e.currentTarget.setPointerCapture(e.pointerId)
      setDrag({ id, over: list.findIndex((x) => x.id === id), mark: null })
    },
    onPointerMove: (e: PointerEvent<HTMLButtonElement>) => {
      if (!drag || drag.id !== id) return
      const at = dropAt(e.clientY)
      if (at.over !== drag.over || at.mark?.id !== drag.mark?.id || at.mark?.side !== drag.mark?.side) setDrag({ id, ...at })
    },
    onPointerUp: () => {
      if (!drag || drag.id !== id) return
      const from = list.findIndex((x) => x.id === id)
      const to = drag.over > from ? drag.over - 1 : drag.over
      setDrag(null)
      commit(id, to)
    },
    onPointerCancel: () => setDrag(null),
    onKeyDown: (e: KeyboardEvent<HTMLButtonElement>) => {
      if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return
      e.preventDefault()
      const from = list.findIndex((x) => x.id === id)
      commit(id, from + (e.key === 'ArrowUp' ? -1 : 1))
      // o ⋮⋮ continua com o foco depois de mudar de lugar
      const btn = e.currentTarget
      requestAnimationFrame(() => btn.focus())
    },
  })

  const from = drag ? list.findIndex((x) => x.id === drag.id) : -1
  const moves = !!drag && drag.over !== from && drag.over !== from + 1
  const rowProps = (id: string) => ({
    'data-reorder-id': id,
    className: cn(drag?.id === id && 'is-dragging', moves && drag?.mark?.id === id && (drag.mark.side === 'before' ? 'drop-before' : 'drop-after')),
  })
  return { handleProps, rowProps, listProps: { 'data-reorder-list': '' }, dragging: !!drag }
}

/** O ⋮⋮ de segurar e arrastar. */
export function DragHandle({ label, className, ...rest }: ReturnType<ReturnType<typeof useDragReorder>['handleProps']> & { className?: string }) {
  return (
    <button type="button" className={cn('drag-handle', className)} aria-label={label} title="Segure e arraste para mudar a ordem (ou use as setas ↑ ↓)" {...rest}>
      <GripVertical aria-hidden />
    </button>
  )
}
