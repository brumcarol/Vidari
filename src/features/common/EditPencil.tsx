import { Pencil } from 'lucide-react'
import { cn } from '@/lib/cn'

/** O lapisinho de editar de cada coisa nas visualizações: abre direto a janela de editar (tocar no nome abre a paginazinha). */
export function EditPencil({ title, onClick, className }: { title: string; onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      className={cn('icon-btn pencil-btn edit-pencil', className)}
      aria-label={`Editar: ${title}`}
      title="Editar"
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation()
        e.preventDefault()
        onClick()
      }}
    >
      <Pencil aria-hidden />
    </button>
  )
}
