import { Photo } from '../explore/PhotoField'
import { cn } from '@/lib/cn'

/** Um disco saindo da capa (23/12): a capa (foto ou a cor com um símbolo) e o vinil com o mesmo selo. */
export function Disc({ cover, color, glyph, spin, className }: { cover?: string | null; color: string; glyph?: React.ReactNode; spin?: boolean; className?: string }) {
  const art = <Photo src={cover ?? null} alt="" className="disc-photo" fallback={<span className="disc-glyph">{glyph}</span>} />
  return (
    <span className={cn('disc', spin && 'is-spin', className)} style={{ '--dc': color } as React.CSSProperties} aria-hidden>
      <span className="disc-lp">
        <span className="disc-label">{art}</span>
      </span>
      <span className="disc-cover">{art}</span>
    </span>
  )
}
