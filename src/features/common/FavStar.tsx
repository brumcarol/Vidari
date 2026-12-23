import { Heart } from 'lucide-react'
import { cn } from '@/lib/cn'

/** O coração de favorito (23/12: era uma estrela), igual em todas as páginas (Filmes, Séries, Livros, Avaliações, Wishlist…). */
export function FavStar({ on, label, onChange, className }: { on: boolean; label: string; onChange: (v: boolean) => void; className?: string }) {
  return (
    <button type="button" className={cn('fav-star', on && 'is-on', className)} aria-pressed={on} aria-label={on ? `Tirar ${label} dos favoritos` : `Favoritar ${label}`} title={on ? 'Favorito' : 'Favoritar'} onClick={(e) => (e.stopPropagation(), onChange(!on))}>
      <Heart fill={on ? 'currentColor' : 'none'} aria-hidden />
    </button>
  )
}
