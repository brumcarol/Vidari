import { useLayoutEffect, useRef, useState } from 'react'
import type { Book } from '@/domain/entities'
import { packShelves, shelfUnits } from '@/domain/books'
import { ShelfBook, ShelfStack, useSpineFonts } from './Spine'

/** Uma estante só com as tábuas e os livros de verdade (28/12): na inicial da Espiritualidade e nas bibliotecas dela. */
export function MiniShelf({ books, scale, label, onOpen }: { books: Book[]; scale: number; label: string; onOpen: (b: Book) => void }) {
  useSpineFonts()
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = () => setWidth(el.clientWidth)
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const rowH = 29 * scale
  const rows = width ? packShelves(shelfUnits(books), [], width - 24, scale, rowH - 4, 1) : []
  return (
    <div ref={ref} className="mini-shelf" role="group" aria-label={label}>
      {rows.map((row, i) => (
        <div key={i} className="mini-shelf-row" role="list" aria-label={`Prateleira ${i + 1}`}>
          {row.map((u) =>
            u.type === 'ornament' ? null : (
              <div key={u.type === 'book' ? u.book.id : u.books[0]!.id} role="listitem" className="contents">
                {u.type === 'book' ? <ShelfBook book={u.book} lean={u.lean} scale={scale} maxH={rowH - 4} onOpen={onOpen} /> : <ShelfStack books={u.books} scale={scale} maxH={rowH - 4} onOpen={onOpen} />}
              </div>
            ),
          )}
        </div>
      ))}
    </div>
  )
}
