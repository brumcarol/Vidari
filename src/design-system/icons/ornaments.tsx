import type { SVGProps } from 'react'
import { cn } from '@/lib/cn'
import { LOCALE } from '@/config/locale'

/**
 * Ornamentos místicos do VIDARI, desenhados em SVG próprio.
 * Usam currentColor (padrão: cor de ornamento) e somem conforme a
 * preferência "Ornamentos" (nenhum / discretos / muitos).
 * level="rich" = só aparece quando o nível é "muitos".
 */
type OrnProps = SVGProps<SVGSVGElement> & { level?: 'subtle' | 'rich' }
const base = (level: OrnProps['level'], className?: string) =>
  cn('orn', level === 'rich' && 'orn-rich', className)

export function Pentagram({ level: _level, className, ...p }: OrnProps) {
  return (
    <svg viewBox="0 0 100 100" className={cn('text-ornament', className)} aria-hidden="true" {...p}>
      <circle cx="50" cy="50" r="45" fill="none" stroke="currentColor" strokeWidth="3" />
      <path d="M50 9 L74 82 L11 37 L89 37 L26 82 Z" fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
    </svg>
  )
}

export function StarGlyph({ level = 'subtle', className, ...p }: OrnProps) {
  return (
    <svg viewBox="0 0 20 20" className={base(level, cn('text-ornament', className))} aria-hidden="true" {...p}>
      <path d="M10 0 L11.6 8.4 L20 10 L11.6 11.6 L10 20 L8.4 11.6 L0 10 L8.4 8.4Z" fill="currentColor" />
    </svg>
  )
}

/** Desenha a Lua na fase indicada (0 = nova, 0.5 = cheia). */
export function MoonPhaseIcon({ phase, className, southern = LOCALE.southernHemisphere, ...p }: { phase: number; southern?: boolean } & SVGProps<SVGSVGElement>) {
  const r = 18
  const c = 20
  const rx = Math.abs(Math.cos(2 * Math.PI * phase)) * r
  const waxing = phase < 0.5
  // crescente/minguante finas (menos da metade iluminada) × gibosas
  const crescent = waxing ? phase < 0.25 : phase > 0.75
  const lit = waxing
    ? `M${c} ${c - r}A${r} ${r} 0 0 1 ${c} ${c + r}A${rx} ${r} 0 0 ${crescent ? 0 : 1} ${c} ${c - r}Z`
    : `M${c} ${c - r}A${r} ${r} 0 0 0 ${c} ${c + r}A${rx} ${r} 0 0 ${crescent ? 1 : 0} ${c} ${c - r}Z`
  return (
    <svg viewBox="0 0 40 40" className={cn('text-ornament', className)} aria-hidden="true" {...p}>
      <circle cx={c} cy={c} r={r} fill="var(--v-menu)" stroke="currentColor" strokeOpacity=".5" />
      {/* no hemisfério sul o lado iluminado é o oposto do hemisfério norte */}
      <path d={lit} fill="currentColor" transform={southern ? `translate(${2 * c} 0) scale(-1 1)` : undefined} />
    </svg>
  )
}

export function Sprig({ level = 'subtle', className, ...p }: OrnProps) {
  return (
    <svg viewBox="0 0 120 64" className={base(level, cn('text-ornament', className))} aria-hidden="true" {...p}>
      <path d="M6 58 C40 50 70 34 114 8" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <g fill="currentColor" opacity=".85">
        <ellipse cx="30" cy="48" rx="9" ry="3.6" transform="rotate(-50 30 48)" />
        <ellipse cx="34" cy="56" rx="9" ry="3.6" transform="rotate(20 34 56)" />
        <ellipse cx="55" cy="37" rx="10" ry="4" transform="rotate(-55 55 37)" />
        <ellipse cx="62" cy="45" rx="10" ry="4" transform="rotate(15 62 45)" />
        <ellipse cx="80" cy="24" rx="10" ry="4" transform="rotate(-60 80 24)" />
        <ellipse cx="88" cy="31" rx="10" ry="4" transform="rotate(10 88 31)" />
        <circle cx="112" cy="9" r="3" />
      </g>
    </svg>
  )
}

export function Divider({ className }: { className?: string }) {
  return (
    <div className={cn('orn flex items-center gap-3 text-ornament', className)} aria-hidden="true">
      <span className="h-px flex-1 bg-gradient-to-r from-transparent to-[color-mix(in_srgb,var(--v-ornament)_45%,transparent)]" />
      <svg viewBox="0 0 56 20" className="h-4 w-12">
        <path d="M0 10 H18 M38 10 H56" stroke="currentColor" strokeWidth="1" />
        <path d="M28 2 L30 8 L36 10 L30 12 L28 18 L26 12 L20 10 L26 8Z" fill="currentColor" />
        <circle cx="16" cy="10" r="1.6" fill="currentColor" />
        <circle cx="40" cy="10" r="1.6" fill="currentColor" />
      </svg>
      <span className="h-px flex-1 bg-gradient-to-l from-transparent to-[color-mix(in_srgb,var(--v-ornament)_45%,transparent)]" />
    </div>
  )
}

/** Cantos de grimório para molduras. */
export function Corners({ className }: { className?: string }) {
  const c = (style: React.CSSProperties) => (
    <svg viewBox="0 0 34 34" className="orn orn-rich pointer-events-none absolute h-8 w-8 text-ornament" style={style} aria-hidden="true">
      <path d="M2 32 V10 Q2 2 10 2 H32" fill="none" stroke="currentColor" strokeWidth="1.2" />
      <path d="M7 26 V13 Q7 7 13 7 H26" fill="none" stroke="currentColor" strokeWidth=".7" opacity=".6" />
      <circle cx="6" cy="6" r="1.8" fill="currentColor" />
    </svg>
  )
  return (
    <div className={className} aria-hidden="true">
      {c({ left: -6, top: -6 })}
      {c({ right: -6, top: -6, transform: 'scaleX(-1)' })}
      {c({ left: -6, bottom: -6, transform: 'scaleY(-1)' })}
      {c({ right: -6, bottom: -6, transform: 'scale(-1,-1)' })}
    </div>
  )
}

export function Crescent({ level = 'subtle', className, ...p }: OrnProps) {
  return (
    <svg viewBox="0 0 80 80" className={base(level, cn('text-ornament', className))} aria-hidden="true" {...p}>
      <path d="M44 8 A32 32 0 1 0 72 56 A26 26 0 1 1 44 8Z" fill="currentColor" opacity=".9" />
      <path transform="translate(54 18) scale(.6)" d="M10 0 L11.6 8.4 L20 10 L11.6 11.6 L10 20 L8.4 11.6 L0 10 L8.4 8.4Z" fill="currentColor" />
      <path transform="translate(64 36) scale(.35)" d="M10 0 L11.6 8.4 L20 10 L11.6 11.6 L10 20 L8.4 11.6 L0 10 L8.4 8.4Z" fill="currentColor" />
    </svg>
  )
}

export function TripleMoon({ level = 'subtle', className, ...p }: OrnProps) {
  return (
    <svg viewBox="0 0 120 50" className={base(level, cn('text-ornament', className))} aria-hidden="true" {...p}>
      <circle cx="60" cy="25" r="16" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path d="M40 9 A18 18 0 0 0 40 41 A14 16 0 0 1 40 9Z" fill="currentColor" />
      <path d="M80 9 A18 18 0 0 1 80 41 A14 16 0 0 0 80 9Z" fill="currentColor" />
      <circle cx="60" cy="25" r="3" fill="currentColor" />
    </svg>
  )
}

export function Crystal({ level = 'subtle', className, ...p }: OrnProps) {
  return (
    <svg viewBox="0 0 60 80" className={base(level, cn('text-ornament', className))} aria-hidden="true" {...p}>
      <g fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round">
        <path d="M30 4 L46 22 L40 74 H20 L14 22Z" />
        <path d="M14 22 H46 M30 4 L26 22 L22 74 M30 4 L34 22 L38 74" />
      </g>
    </svg>
  )
}

/** Céu estrelado com constelação, gerado de forma determinística a partir de uma semente. */
export function Constellation({ seed = 7, stars = 40, level = 'rich', className }: { seed?: number; stars?: number; level?: 'subtle' | 'rich'; className?: string }) {
  let s = seed
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647
  const dots = Array.from({ length: stars }, () => ({ x: rnd() * 400, y: rnd() * 160, r: rnd() * 1 + 0.4 }))
  const path = Array.from({ length: 5 }, (_, i) => [210 + i * 44, 30 + rnd() * 100] as const)
  // Esmaecido à esquerda: o céu fica do lado oposto aos títulos e nunca passa por trás do texto.
  const mask = 'linear-gradient(to right, transparent 0%, transparent 45%, black 80%)'
  return (
    <svg
      viewBox="0 0 400 160"
      className={base(level, cn('text-ornament', className))}
      aria-hidden="true"
      preserveAspectRatio="xMaxYMid slice"
      style={{ maskImage: mask, WebkitMaskImage: mask }}
    >
      {dots.map((d, i) => (
        <circle key={i} cx={d.x} cy={d.y} r={d.r} fill="currentColor" opacity=".4" />
      ))}
      <polyline points={path.map((p) => p.join(',')).join(' ')} fill="none" stroke="currentColor" strokeWidth=".8" opacity=".55" />
      {path.map(([x, y], i) => (
        <path key={i} transform={`translate(${x - 4} ${y - 4}) scale(.4)`} d="M10 0 L11.6 8.4 L20 10 L11.6 11.6 L10 20 L8.4 11.6 L0 10 L8.4 8.4Z" fill="currentColor" />
      ))}
    </svg>
  )
}

/** Ilustração do cabeçalho de Espiritualidade: rosa vermelha, taça, leque e saia. */
export function RoseIllustration({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 300 240" className={className} aria-hidden="true" preserveAspectRatio="xMidYMid meet">
      <path d="M150 232 C90 232 58 202 68 150 C120 172 180 172 232 150 C242 202 210 232 150 232Z" fill="var(--v-strong)" />
      <path d="M68 150 C110 186 190 186 232 150 M80 188 C120 208 180 208 220 188" fill="none" stroke="var(--v-ornament)" strokeWidth="1.2" opacity=".7" />
      <g transform="translate(206 38)" fill="none" stroke="var(--v-ornament)" strokeWidth="1.4">
        <path d="M-22 0 H22 Q22 40 0 48 Q-22 40 -22 0Z" fill="color-mix(in srgb, var(--v-ornament) 14%, transparent)" />
        <path d="M0 48 V76 M-16 78 H16" />
      </g>
      <g transform="translate(62 74) rotate(-18)" fill="none" stroke="var(--v-strong)" strokeWidth="1.2">
        <path d="M0 60 L-50 0 A70 70 0 0 1 50 0 Z" fill="color-mix(in srgb, var(--v-pillar-beleza) 14%, transparent)" />
        <path d="M0 60 L-25 -8 M0 60 L0 -12 M0 60 L25 -8" />
      </g>
      <g transform="translate(150 118)">
        <path d="M0 0 C-4 40 4 70 0 100" stroke="#3a6b4b" strokeWidth="3" fill="none" />
        <ellipse cx="-14" cy="56" rx="14" ry="5" fill="#3a6b4b" transform="rotate(-30 -14 56)" />
        <ellipse cx="14" cy="76" rx="13" ry="5" fill="#3a6b4b" transform="rotate(25 14 76)" />
        <circle r="30" fill="#a31730" />
        <path d="M-20 -6 C-10 -26 12 -26 20 -6 C10 6 -10 6 -20 -6Z" fill="#c8243b" />
        <path d="M-10 -4 C-4 -14 6 -14 10 -4 C4 2 -4 2 -10 -4Z" fill="#7a0f22" />
        <path d="M-28 6 C-20 22 20 22 28 6" fill="none" stroke="#7a0f22" strokeWidth="2" />
      </g>
    </svg>
  )
}

/* ---------------------------------------------------------------------
 * Coleção de ornamentos para estados vazios e detalhes (Dashboard v2).
 * Traço fino, currentColor, sem símbolos religiosos específicos.
 * ------------------------------------------------------------------- */

/** Ramo de samambaia. */
export function Fern({ level = 'subtle', className, ...p }: OrnProps) {
  const leaves = Array.from({ length: 7 }, (_, i) => i)
  return (
    <svg viewBox="0 0 120 64" className={base(level, cn('text-ornament', className))} aria-hidden="true" {...p}>
      <path d="M10 54 Q60 40 112 14" fill="none" stroke="currentColor" strokeWidth="1.4" />
      <g fill="none" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" opacity=".85">
        {leaves.map((i) => {
          const t = (i + 1) / 8
          const x = 10 + 102 * t
          const y = 54 - 40 * t - 6 * Math.sin(Math.PI * t)
          const s = 11 - i
          return <path key={i} d={`M${x} ${y} q${-s * 0.3} ${-s} ${-s * 0.9} ${-s * 1.1} M${x} ${y} q${s * 0.2} ${s * 0.9} ${s * 0.9} ${s * 0.9}`} />
        })}
      </g>
    </svg>
  )
}

/** Flor delicada com caule e duas folhas. */
export function Blossom({ level = 'subtle', className, ...p }: OrnProps) {
  return (
    <svg viewBox="0 0 80 72" className={base(level, cn('text-ornament', className))} aria-hidden="true" {...p}>
      <path d="M40 70 C40 54 42 44 40 32" fill="none" stroke="currentColor" strokeWidth="1.4" />
      <path d="M40 56 C30 54 24 48 22 42 C30 42 37 47 40 56Z M41 50 C50 48 55 43 57 37 C49 37 43 42 41 50Z" fill="currentColor" opacity=".7" />
      <g fill="none" stroke="currentColor" strokeWidth="1.3">
        {[0, 72, 144, 216, 288].map((a) => (
          <ellipse key={a} cx="40" cy="15" rx="5.5" ry="10" transform={`rotate(${a} 40 24)`} />
        ))}
      </g>
      <circle cx="40" cy="24" r="3.2" fill="currentColor" />
    </svg>
  )
}

/** Ramo de louros em arco. */
export function Laurel({ level = 'subtle', className, ...p }: OrnProps) {
  const side = (flip: boolean) => (
    <g transform={flip ? 'translate(120 0) scale(-1 1)' : undefined}>
      <path d="M58 58 Q24 52 14 20" fill="none" stroke="currentColor" strokeWidth="1.3" />
      {[0, 1, 2, 3, 4].map((i) => {
        const t = 0.15 + i * 0.18
        const x = 58 - 44 * t - 10 * Math.sin(Math.PI * t)
        const y = 58 - 38 * t * t - 6 * t
        return <ellipse key={i} cx={x} cy={y} rx="6.5" ry="2.6" transform={`rotate(${-30 - i * 14} ${x} ${y})`} fill="currentColor" opacity=".8" />
      })}
    </g>
  )
  return (
    <svg viewBox="0 0 120 64" className={base(level, cn('text-ornament', className))} aria-hidden="true" {...p}>
      {side(false)}
      {side(true)}
      <path transform="translate(55 4) scale(.5)" d="M10 0 L11.6 8.4 L20 10 L11.6 11.6 L10 20 L8.4 11.6 L0 10 L8.4 8.4Z" fill="currentColor" />
    </svg>
  )
}

/** Pequena constelação de cinco estrelas ligadas. */
export function StarCluster({ level = 'subtle', className, ...p }: OrnProps) {
  const pts: [number, number, number][] = [
    [14, 44, 1],
    [38, 26, 1.4],
    [62, 36, 1],
    [84, 14, 1.6],
    [106, 30, 1],
  ]
  const star = 'M10 0 L11.6 8.4 L20 10 L11.6 11.6 L10 20 L8.4 11.6 L0 10 L8.4 8.4Z'
  return (
    <svg viewBox="0 0 120 56" className={base(level, cn('text-ornament', className))} aria-hidden="true" {...p}>
      <polyline points={pts.map(([x, y]) => `${x},${y}`).join(' ')} fill="none" stroke="currentColor" strokeWidth=".8" strokeDasharray="2 3" opacity=".7" />
      {pts.map(([x, y, s], i) => (
        <path key={i} d={star} transform={`translate(${x - 5 * s} ${y - 5 * s}) scale(${0.5 * s})`} fill="currentColor" />
      ))}
      <circle cx="26" cy="12" r="1" fill="currentColor" opacity=".6" />
      <circle cx="96" cy="48" r="1" fill="currentColor" opacity=".6" />
    </svg>
  )
}

/** Grimório aberto. */
export function Grimoire({ level = 'subtle', className, ...p }: OrnProps) {
  return (
    <svg viewBox="0 0 100 64" className={base(level, cn('text-ornament', className))} aria-hidden="true" {...p}>
      <g fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round">
        <path d="M50 16 C40 10 24 10 10 14 V54 C24 50 40 50 50 56 C60 50 76 50 90 54 V14 C76 10 60 10 50 16Z" />
        <path d="M50 16 V56" />
        <path d="M18 24 C26 22 34 22 42 24 M18 32 C26 30 34 30 42 32 M18 40 C26 38 32 38 38 40" opacity=".55" />
      </g>
      <path transform="translate(63 26) scale(.7)" d="M10 0 L11.6 8.4 L20 10 L11.6 11.6 L10 20 L8.4 11.6 L0 10 L8.4 8.4Z" fill="currentColor" />
      <path d="M68 4 V18 L71 15 L74 18 V4" fill="currentColor" opacity=".8" />
    </svg>
  )
}

/** Chave antiga. */
export function OldKey({ level = 'subtle', className, ...p }: OrnProps) {
  return (
    <svg viewBox="0 0 120 48" className={base(level, cn('text-ornament', className))} aria-hidden="true" {...p}>
      <g fill="none" stroke="currentColor" strokeWidth="1.4">
        <circle cx="22" cy="24" r="12" />
        <circle cx="22" cy="24" r="5" />
        <path d="M34 24 H108 M92 24 V34 M100 24 V31 M108 24 V34" />
      </g>
      <circle cx="22" cy="10" r="1.6" fill="currentColor" />
      <circle cx="22" cy="38" r="1.6" fill="currentColor" />
    </svg>
  )
}

/** Losangos geométricos encadeados. */
export function Lattice({ level = 'subtle', className, ...p }: OrnProps) {
  return (
    <svg viewBox="0 0 120 40" className={base(level, cn('text-ornament', className))} aria-hidden="true" {...p}>
      <g fill="none" stroke="currentColor" strokeWidth="1.1">
        {[20, 40, 60, 80, 100].map((x, i) => (
          <path key={x} d={`M${x} ${i === 2 ? 4 : 10} L${x + (i === 2 ? 14 : 10)} 20 L${x} ${i === 2 ? 36 : 30} L${x - (i === 2 ? 14 : 10)} 20Z`} />
        ))}
        <path d="M2 20 H10 M110 20 H118" />
      </g>
      <circle cx="60" cy="20" r="2.4" fill="currentColor" />
    </svg>
  )
}

/** Crescente com pequenas estrelas, em versão horizontal. */
export function MoonStars({ level = 'subtle', className, ...p }: OrnProps) {
  const star = 'M10 0 L11.6 8.4 L20 10 L11.6 11.6 L10 20 L8.4 11.6 L0 10 L8.4 8.4Z'
  return (
    <svg viewBox="0 0 120 56" className={base(level, cn('text-ornament', className))} aria-hidden="true" {...p}>
      <path d="M64 6 A22 22 0 1 0 82 42 A18 18 0 1 1 64 6Z" fill="none" stroke="currentColor" strokeWidth="1.4" />
      <path d={star} transform="translate(22 14) scale(.45)" fill="currentColor" />
      <path d={star} transform="translate(92 10) scale(.6)" fill="currentColor" />
      <path d={star} transform="translate(100 36) scale(.35)" fill="currentColor" />
      <circle cx="34" cy="40" r="1.2" fill="currentColor" />
    </svg>
  )
}

export const ORNAMENTS = { sprig: Sprig, fern: Fern, blossom: Blossom, laurel: Laurel, stars: StarCluster, grimoire: Grimoire, key: OldKey, lattice: Lattice, moon: MoonStars, crystal: Crystal } as const
export type OrnamentName = keyof typeof ORNAMENTS
