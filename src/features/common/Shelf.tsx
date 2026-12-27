import { useId, type ReactNode } from 'react'
import { ChevronRight, X } from 'lucide-react'
import { cn } from '@/lib/cn'
import { Photo } from '../explore/PhotoField'

/** As prateleiras do Estoque da casa e dos Produtos de beleza: as mesmas peças nas duas páginas (27/12, prévia aprovada). */
export type VesselShape = 'bomba' | 'pote' | 'bisnaga' | 'esmalte' | 'frasco' | 'caixa' | 'rolo' | 'saco'
type Cap = { cap: [number, number, number, number] } | { line: string } | { roll: true } | null
/** contorno, tampa e a altura em que a embalagem começa a encher */
const VESSELS: Record<VesselShape, [string, Cap, number]> = {
  bomba: ['M14 26Q14 21 20 21H34Q40 21 40 26V68Q40 72 36 72H18Q14 72 14 68Z', { line: 'M27 21V12M16 11H31' }, 21],
  pote: ['M9 40H45V66Q45 72 39 72H15Q9 72 9 66Z', { cap: [7, 30, 40, 11] }, 40],
  bisnaga: ['M12 14H42L37 62H17Z', { cap: [18, 62, 18, 10] }, 14],
  esmalte: ['M14 46Q14 42 18 42H36Q40 42 40 46V68Q40 72 36 72H18Q14 72 14 68Z', { cap: [21, 12, 12, 30] }, 42],
  frasco: ['M13 32Q13 25 21 24H33Q41 25 41 32V68Q41 72 37 72H17Q13 72 13 68Z', { cap: [20, 12, 14, 13] }, 24],
  caixa: ['M12 22H42V72H12Z', null, 22],
  rolo: ['M10 34H44V72H10Z', { roll: true }, 34],
  saco: ['M13 20Q27 26 41 20L44 68Q44 72 40 72H14Q10 72 10 68Z', null, 20],
}

/** A embalagem cheia até onde ainda tem (`level` de 0 a 100). */
export function Vessel({ shape, color, level }: { shape: VesselShape; color: string; level: number }) {
  const id = useId()
  const [d, cap, top] = VESSELS[shape]
  return (
    <svg viewBox="0 0 54 76" className="vessel" aria-hidden opacity={level <= 0 ? 0.55 : 1}>
      <clipPath id={id}>
        <path d={d} />
      </clipPath>
      <path d={d} fill={`color-mix(in srgb, ${color} 17%, #fff)`} />
      <g clipPath={`url(#${id})`}>
        <rect y={72 - ((72 - top) * Math.min(100, level)) / 100} width="54" height="80" fill={color} opacity=".62" />
        <rect x="16" width="5" height="80" fill="#fff" opacity=".38" />
      </g>
      <path d={d} fill="none" stroke={color} strokeWidth="1.5" />
      {cap && 'cap' in cap && <rect x={cap.cap[0]} y={cap.cap[1]} width={cap.cap[2]} height={cap.cap[3]} rx="3.5" fill={color} />}
      {cap && 'line' in cap && <path d={cap.line} stroke={color} strokeWidth="5" strokeLinecap="round" fill="none" />}
      {cap && 'roll' in cap && (
        <>
          <ellipse cx="27" cy="34" rx="17" ry="6" fill="#fff" stroke={color} strokeWidth="1.5" />
          <ellipse cx="27" cy="34" rx="5" ry="2" fill={color} />
        </>
      )}
    </svg>
  )
}

export const LevelBar = ({ level, color, low }: { level: number | null; color: string; low?: boolean }) => (
  <span className="shf-lvl" aria-hidden>
    <u style={{ width: `${level == null ? 0 : Math.max(4, Math.min(100, level))}%`, background: low ? '#b8324e' : color }} />
  </span>
)

/** Uma prateleira. À direita do nome, “abrir” mostra só ela. */
export function Shelf({ title, count, open, onOpen, children }: { title: string; count: number; open: boolean; onOpen: () => void; children: ReactNode }) {
  return (
    <section className={cn('shf', open && 'is-open')} aria-label={title}>
      <header>
        <h2>{title}</h2>
        <small>{count}</small>
        <button type="button" onClick={onOpen} aria-label={open ? 'Ver todas as prateleiras' : `Abrir ${title}`}>
          {open ? (
            <>
              ver todas <X aria-hidden />
            </>
          ) : (
            <>
              abrir <ChevronRight aria-hidden />
            </>
          )}
        </button>
      </header>
      <ul>{children}</ul>
    </section>
  )
}

export function ShelfItem({ name, photo, pic, level, color, sub, low, onOpen, children }: { name: string; photo?: string | null; pic: ReactNode; level: number | null; color: string; sub: string; low?: boolean; onOpen: () => void; children?: ReactNode }) {
  return (
    <li>
      <button type="button" className="shf-it" onClick={onOpen} aria-label={name}>
        <span className="shf-pic">{photo ? <Photo src={photo} alt="" className="shf-photo" fallback={pic} /> : pic}</span>
        <b>{name}</b>
      </button>
      <LevelBar level={level} color={color} low={low} />
      <small className={cn(low && 'is-low')}>{sub}</small>
      {children}
    </li>
  )
}

/** A mesma coisa em lista: figura pequena, nome, nível e o que resta. */
export function ShelfRow({ name, photo, pic, level, color, sub, place, low, onOpen, children }: Parameters<typeof ShelfItem>[0] & { place?: string | null }) {
  return (
    <li className="shf-row">
      <span className="shf-pic">{photo ? <Photo src={photo} alt="" className="shf-photo" fallback={pic} /> : pic}</span>
      <button type="button" className="shf-it" onClick={onOpen} aria-label={name}>
        <b>{name}</b>
        {place && <small>{place}</small>}
      </button>
      <LevelBar level={level} color={color} low={low} />
      <small className={cn(low && 'is-low')}>{sub}</small>
      {children}
    </li>
  )
}
