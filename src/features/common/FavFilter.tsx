import { Heart } from 'lucide-react'
import { cn } from '@/lib/cn'

/** Filtro dos favoritos: só o coração (cheio quando ligado). Fica na linha dos filtros, antes da busca. */
export function FavFilter({ on, onChange, label = 'Só os favoritos' }: { on: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <button type="button" className={cn('fav-filter', on && 'is-on')} aria-pressed={on} aria-label={label} title={label} onClick={() => onChange(!on)}>
      <Heart aria-hidden fill={on ? 'currentColor' : 'none'} />
    </button>
  )
}
