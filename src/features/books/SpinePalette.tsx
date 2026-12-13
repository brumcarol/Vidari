import * as Popover from '@radix-ui/react-popover'
import type { Book } from '@/domain/entities'
import { SPINE_COLORS, spineLook } from '@/domain/books'
import { cn } from '@/lib/cn'

/**
 * A cor da lombada de um livro, escolhida numa paleta (13/12): as cores de livro de sempre, uma cor livre e “Da capa”.
 * A cor fica guardada no próprio livro (`spine.color`), então não muda quando a estante é rearrumada.
 */
export function SpinePalette({ book, onChange, compact }: { book: Book; onChange: (spine: Book['spine']) => void; compact?: boolean }) {
  const look = spineLook(book)
  const chosen = book.spine.color ?? null
  const set = (color: string | undefined) => onChange({ ...book.spine, color, ink: color ? undefined : book.spine.ink })
  const grid = (
    <div className="spine-pal" role="group" aria-label={`Cor da lombada de ${book.title}`}>
      <button type="button" className={cn('spine-pal-auto', !chosen && 'is-on')} aria-pressed={!chosen} onClick={() => set(undefined)}>
        Da capa
      </button>
      {SPINE_COLORS.map(([c]) => (
        <button key={c} type="button" className={cn('spine-pal-sw', chosen === c && 'is-on')} style={{ background: c }} aria-pressed={chosen === c} aria-label={`Lombada ${c}`} title={c} onClick={() => set(c)} />
      ))}
      <label className="spine-pal-free" title="Outra cor">
        <span className="sr-only">Outra cor da lombada</span>
        <input type="color" value={chosen ?? look.color} onChange={(e) => set(e.target.value)} />
      </label>
    </div>
  )
  if (!compact) return grid
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button type="button" className="spine-pal-trigger" aria-label={`Cor da lombada: ${book.title}`} title="Cor da lombada">
          <i style={{ background: chosen ?? look.color }} />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content className="popover" align="end" sideOffset={6} collisionPadding={12}>
          {grid}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
