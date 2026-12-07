import { Star } from 'lucide-react'
import { cn } from '@/lib/cn'

/** A estrelinha de favorito, igual em todas as páginas (Filmes, Séries, Livros, Avaliações, Wishlist…). */
export function FavStar({ on, label, onChange, className }: { on: boolean; label: string; onChange: (v: boolean) => void; className?: string }) {
  return (
    <button type="button" className={cn('fav-star', on && 'is-on', className)} aria-pressed={on} aria-label={on ? `Tirar ${label} dos favoritos` : `Favoritar ${label}`} title={on ? 'Favorito' : 'Favoritar'} onClick={(e) => (e.stopPropagation(), onChange(!on))}>
      <Star fill={on ? 'currentColor' : 'none'} aria-hidden />
    </button>
  )
}
