import { memo, useId, useMemo } from 'react'
import { useMediaQuery } from '@/lib/useMediaQuery'
import type { SkyKind } from '@/domain/weather'
import { LOCALE } from '@/config/locale'
import { moonPlace, sceneColors, sunPlace } from './sky-colors'

const STARS = Array.from({ length: 64 }, (_, i) => ({ x: (i * 173 + 31) % 1100, y: 6 + ((i * 61) % 118), r: 0.6 + (i % 4) * 0.35, d: (i * 0.37) % 5 }))
const DROPS = Array.from({ length: 110 }, (_, i) => ({ x: (i * 97) % 1160, d: ((i * 0.173) % 1).toFixed(2), l: 11 + (i % 4) * 4 }))
const FLAKES = Array.from({ length: 46 }, (_, i) => ({ x: (i * 131) % 1100, d: ((i * 0.61) % 8).toFixed(2), r: 1.4 + (i % 3) * 0.8 }))
const FIREFLIES = [[430, 196], [505, 182], [575, 205], [690, 190], [760, 203], [850, 188], [350, 205], [625, 178]] as const
const FLOWERS = [[402, 224, 0], [438, 218, 1], [470, 227, 2], [512, 221, 0], [548, 228, 1], [722, 226, 2], [752, 219, 0], [790, 227, 1], [836, 221, 2], [900, 226, 0], [300, 225, 1], [210, 222, 2]] as const
const PETALS = ['#f4b6cf', '#fff', '#c9a7ee']

const CLOUD = 'M20 44a19 19 0 0 1 3-37 32 32 0 0 1 60-4 24 24 0 0 1 14 41z'

/** A Lua com a fase de hoje: o disco escuro, a parte iluminada e as manchinhas. */
function Moon({ phase, pale, clip }: { phase: number; pale: boolean; clip: string }) {
  const r = 27
  const rx = Math.abs(Math.cos(2 * Math.PI * phase)) * r
  const waxing = phase < 0.5
  const crescent = waxing ? phase < 0.25 : phase > 0.75
  const lit = waxing ? `M0 ${-r}A${r} ${r} 0 0 1 0 ${r}A${rx} ${r} 0 0 ${crescent ? 0 : 1} 0 ${-r}Z` : `M0 ${-r}A${r} ${r} 0 0 0 0 ${r}A${rx} ${r} 0 0 ${crescent ? 1 : 0} 0 ${-r}Z`
  const glow = (1 - Math.cos(2 * Math.PI * phase)) / 2
  return (
    <g opacity={pale ? 0.5 : 1} transform={pale ? 'scale(.62)' : undefined} data-moon={phase.toFixed(2)}>
      {!pale && <circle r={62} fill="#fff6e0" className="sc-glow" style={{ opacity: 0.05 + glow * 0.16 }} />}
      {!pale && <circle r={42} fill="#fff6e0" style={{ opacity: 0.05 + glow * 0.16 }} />}
      <circle r={r} fill={pale ? '#fff' : '#3b3566'} opacity={pale ? 0.18 : 0.9} />
      <g transform={LOCALE.southernHemisphere ? 'scale(-1 1)' : undefined}>
        <clipPath id={clip}><path d={lit} /></clipPath>
        <path d={lit} fill="#fdf3dc" />
        <g clipPath={`url(#${clip})`} fill="#dccfae" opacity={pale ? 0.3 : 0.65}>
          <circle cx="-9" cy="-8" r="5.5" /><circle cx="8" cy="-13" r="3" /><circle cx="10" cy="5" r="6" /><circle cx="-7" cy="11" r="4" /><circle cx="-17" cy="4" r="2.5" /><circle cx="2" cy="18" r="2.6" />
        </g>
      </g>
    </g>
  )
}

/**
 * A paisagem viva da página principal (28/12): o céu, o sol, a Lua, os morros, o lago e a casinha mudam sozinhos
 * com a hora (o sol anda, as janelas acendem), com o tempo lá fora e com a fase da Lua. Tudo se mexe devagar;
 * com “reduzir movimento” ligado no aparelho, fica parado.
 */
export const SkyScene = memo(function SkyScene({ hour, kind, phase }: { /** hora com os minutos (14,5 = 14h30) */ hour: number; kind: SkyKind | null; phase: number }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const narrow = useMediaQuery('(max-width: 40rem)')
  const c = useMemo(() => sceneColors(hour, kind), [hour, kind])
  // no celular o sol e a Lua ficam à direita, longe do texto
  const [mid, span] = narrow ? [640, 90] : [550, 880]
  const sun = sunPlace(hour, span, mid)
  const moon = moonPlace(hour, span, mid)
  const wet = kind === 'chuva' || kind === 'temporal'
  const cover = wet || kind === 'nublado' || kind === 'neblina' || kind === 'neve'
  const clear = !cover
  const few = kind == null || kind === 'sol'
  const light = sun ? { x: sun.x, color: hour < 7.5 || hour > 16.5 ? '#ffd9a0' : '#fff' } : { x: moon.x, color: '#fdf3dc' }
  const clouds = few ? [[120, 34, 0.7, 0], [620, 58, 0.5, 40]] : kind === 'nuvens' ? [[60, 26, 1, 0], [420, 52, 0.75, 25], [780, 20, 1.05, 60], [980, 66, 0.6, 90]] : [[-40, 6, 1.7, 0], [180, 30, 1.5, 20], [400, 0, 1.9, 50], [610, 34, 1.4, 10], [800, 4, 1.8, 70], [990, 28, 1.5, 35]]
  return (
    <svg className={`sc${kind === 'temporal' ? ' is-windy' : ''}`} viewBox="0 0 1100 240" preserveAspectRatio="xMidYMax slice" aria-hidden="true" data-night={c.night ? '' : undefined} data-sky={kind ?? 'sol'}>
      <defs>
        <linearGradient id={`${uid}s`} x2="0" y2="1"><stop stopColor={c.top} /><stop offset=".55" stopColor={c.mid} /><stop offset=".86" stopColor={c.low} /></linearGradient>
        <linearGradient id={`${uid}w`} x2="0" y2="1"><stop stopColor={c.low} /><stop offset="1" stopColor={c.mid} /></linearGradient>
        <radialGradient id={`${uid}g`}><stop stopColor={light.color} stopOpacity=".75" /><stop offset="1" stopColor={light.color} stopOpacity="0" /></radialGradient>
        <linearGradient id={`${uid}f`} x2="0" y2="1"><stop stopColor="#fff" stopOpacity="0" /><stop offset=".5" stopColor="#fff" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
      </defs>
      <rect width="1100" height="240" fill={`url(#${uid}s)`} />
      {c.stars > 0 && clear && (
        <g fill="#fff" style={{ opacity: c.stars * (kind === 'nuvens' ? 0.6 : 1) }}>
          {STARS.map((s, i) => <circle key={i} cx={s.x} cy={s.y} r={s.r} className="sc-star" style={{ animationDelay: `-${s.d}s` }} />)}
          <path className="sc-shoot" d="M0 0l-46 -14" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" />
        </g>
      )}
      {sun && (
        <g transform={`translate(${sun.x} ${sun.y})`} opacity={wet ? 0.12 : cover ? 0.4 : 1} data-sun="">
          <circle r="120" fill={`url(#${uid}g)`} className="sc-glow" />
          {clear && <g className="sc-rays" stroke={light.color} strokeWidth="2.4" strokeLinecap="round" opacity=".45">{Array.from({ length: 12 }, (_, i) => <path key={i} d="M0 -37v-9" transform={`rotate(${i * 30})`} />)}</g>}
          <circle r="25" fill={hour < 7 || hour > 17 ? '#ffc58a' : '#fff0c4'} />
        </g>
      )}
      <g transform={`translate(${moon.x} ${moon.y})`} opacity={cover ? 0.45 : 1}><Moon phase={phase} pale={!!sun} clip={`${uid}m`} /></g>
      {clear && !c.night && (
        <g className="sc-birds" fill="none" stroke={c.near} strokeWidth="1.7" strokeLinecap="round" opacity=".6">
          <path d="M0 0q5 -6 9 0q5 -6 9 0" /><path d="M26 11q4 -5 7 0q4 -5 7 0" /><path d="M30 -9q4 -5 7 0q4 -5 7 0" />
        </g>
      )}
      <g fill={c.cloud} opacity={c.cloudOpacity}>
        {clouds.map(([x, y, s, d], i) => (
          <g key={i} transform={`translate(${x} ${y})`}><path d={CLOUD} transform={`scale(${s})`} className="sc-cloud" style={{ animationDelay: `-${d}s`, animationDuration: `${46 + i * 13}s` }} /></g>
        ))}
      </g>
      {kind === 'temporal' && <g className="sc-bolt"><rect width="1100" height="240" fill="#fff" opacity=".28" /><path d="M742 44l-20 40h15l-13 38 36-50h-17l14-28z" fill="#fff3c0" /></g>}
      <path d="M0 160q90-58 190-34t170-22q80-40 170 6t190-12q90-46 190-2t190-12v156H0z" fill={c.far} />
      <path d="M0 184q140-44 290-20t270-10q150-28 280 6t260-14v94H0z" fill={c.hill} />
      <g>
        <path d="M280 190q130-16 270-10t290 6q40 10-30 18-150 12-310 8t-240-10q-24-6 20-12z" fill={`url(#${uid}w)`} />
        <g stroke={light.color} strokeWidth="2" strokeLinecap="round" className="sc-water" opacity={cover ? 0.25 : sun ? 0.7 : 0.25 + ((1 - Math.cos(2 * Math.PI * phase)) / 2) * 0.5}>
          {[[0, 187, 26], [8, 192, 40], [-6, 197, 30], [4, 202, 18]].map(([dx, y, w], i) => <path key={i} d={`M${Math.max(330, Math.min(770, light.x)) + dx! - w! / 2} ${y}h${w}`} style={{ animationDelay: `-${i * 0.7}s` }} />)}
        </g>
      </g>
      <path d="M0 214q170-26 360-6t330-2 410-6v40H0z" fill={c.near} />
      <g transform={narrow ? 'translate(-108 -4)' : undefined}>
        <g className="sc-tree" style={{ transformOrigin: '716px 212px' }}>
          <path d="M713 214q2-24 0-40h6q-1 18 2 40z" fill={c.trunk} />
          <circle cx="716" cy="160" r="21" fill={c.leaf} /><circle cx="700" cy="172" r="14" fill={c.leaf} /><circle cx="733" cy="172" r="15" fill={c.leaf} /><circle cx="711" cy="153" r="10" fill="#fff" opacity=".1" />
        </g>
        <g className="sc-tree is-2 sc-wide" style={{ transformOrigin: '566px 212px' }}><path d="M563 214v-16h5v16z" fill={c.trunk} /><path d="M565.5 150l17 30h-7l10 20h-40l10-20h-7z" fill={c.leaf} /></g>
        <g className="sc-tree" style={{ transformOrigin: '886px 208px' }}><path d="M883 210v-16h5v16z" fill={c.trunk} /><path d="M885.5 146l17 30h-7l10 20h-40l10-20h-7z" fill={c.leaf} /></g>
        <g>
          <g fill="#fff" opacity=".4">{[0, 1, 2].map((i) => <circle key={i} cx="661" cy="166" r="4" className="sc-smoke" style={{ animationDelay: `-${i * 1.6}s` }} />)}</g>
          <path d="M656 186v-18h9v20z" fill={c.trunk} />
          <path d="M614 214v-26h56v26z" fill={c.wall} />
          <path d="M606 190l36-25 36 25z" fill={c.roof} />
          <path d="M637 214v-15a5 5 0 0 1 10 0v15z" fill={c.trunk} />
          <g fill={c.lit ? '#ffd27a' : '#dbe8f2'} className={c.lit ? 'sc-window' : undefined}><rect x="620" y="195" width="11" height="10" rx="1.5" /><rect x="653" y="195" width="11" height="10" rx="1.5" /></g>
          {c.lit && <ellipse cx="642" cy="215" rx="46" ry="6" fill="#ffd27a" opacity=".22" />}
        </g>
      </g>
      <g className="sc-flowers">
        {FLOWERS.map(([x, y, k], i) => (
          <g key={i} style={{ transformOrigin: `${x}px ${y + 12}px`, animationDelay: `-${i * 0.4}s` }} opacity={c.night ? 0.55 : 1}>
            <path d={`M${x} ${y + 14}v-12`} stroke={c.leaf} strokeWidth="1.6" /><circle cx={x} cy={y} r="3.4" fill={PETALS[k]} /><circle cx={x} cy={y} r="1.3" fill="#e9b44c" />
          </g>
        ))}
      </g>
      {c.night && clear && <g fill="#ffe9a0">{FIREFLIES.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="1.9" className="sc-fly" style={{ animationDelay: `-${i * 1.3}s` }} />)}</g>}
      {wet && <g stroke="#dfe9f7" strokeWidth="1.5" strokeLinecap="round" opacity=".55">{DROPS.map((d, i) => <path key={i} d={`M${d.x} -20l-4 ${d.l}`} className="sc-drop" style={{ animationDelay: `-${d.d}s` }} />)}</g>}
      {kind === 'neve' && <g fill="#fff" opacity=".9">{FLAKES.map((f, i) => <circle key={i} cx={f.x} cy="-6" r={f.r} className="sc-flake" style={{ animationDelay: `-${f.d}s` }} />)}</g>}
      {kind === 'neblina' && <g fill="#fff">{[118, 152, 186].map((y, i) => <rect key={y} x="-200" y={y - 22} width="1500" height="64" fill={`url(#${uid}f)`} className="sc-fog" style={{ animationDelay: `-${i * 5}s` }} />)}</g>}
    </svg>
  )
})
