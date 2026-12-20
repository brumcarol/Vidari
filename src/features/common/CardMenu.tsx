import { useEffect, useRef, useState, type ReactNode } from 'react'
import { MoreHorizontal } from 'lucide-react'

/** O menu ⋯ de um quadro: as opções menos usadas (como “Mostrar no Calendário”) ficam aqui, fora do rodapé. */
export function CardMenu({ label, children }: { label: string; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', close)
    }
  }, [open])
  return (
    <div className="card-menu" ref={ref}>
      <button type="button" className="icon-btn icon-btn-sm" aria-label={label} aria-expanded={open} onClick={() => setOpen(!open)}>
        <MoreHorizontal className="h-4 w-4" aria-hidden />
      </button>
      {open && (
        <div className="card-menu-pop" role="group" aria-label={label}>
          {children}
        </div>
      )}
    </div>
  )
}
