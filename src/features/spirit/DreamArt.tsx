import { useId, type ReactNode } from 'react'
import { DRAW } from '@/domain/dreams'

const ART: Record<string, (c: string) => ReactNode> = {
  estrelas: () => [[40, 40], [96, 24], [150, 60], [214, 28], [258, 92], [366, 130], [60, 120]].map(([x, y], i) => <circle key={i} className="dream-star" cx={x} cy={y} r={1.6 + (i % 3)} fill="#fff" />),
  lua: () => <path d="M326 34a34 34 0 1 0 18 56 31 31 0 0 1-18-56z" fill="#f6ecd8" />,
  sol: () => (
    <>
      <circle cx="88" cy="74" r="52" fill="#fff" opacity=".12" />
      <circle cx="88" cy="74" r="32" fill="#f3b48a" />
    </>
  ),
  montanha: () => <path d="M0 226l84-116 52 62 46-52 92 106z" fill="#4a3a78" />,
  pássaro: () => <path className="dream-bird" d="M70 80q14-15 25 0 12-15 26 0M136 52q11-12 20 0 10-12 21 0" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" />,
  árvore: () => [36, 74, 340].map((x, i) => <path key={x} d={`M${x} ${150 + i * 6}l26 44h-15l21 34H${x - 32}l21-34h-15z`} fill={i % 2 ? '#3f6f62' : '#4f8270'} />),
  casa: () => (
    <>
      <path d="M118 214v-72l52-42 52 42v72z" fill="#5a4680" />
      <path d="M106 146l64-54 64 54-9 9-55-45-55 45z" fill="#2c1f4c" />
      <path d="M156 214v-37h28v37zM130 156h18v18h-18zM192 156h18v18h-18z" fill="#f4c8a6" />
    </>
  ),
  porta: () => [60, 250, 316].map((x) => (
    <g key={x}>
      <path d={`M${x} 224v-96a28 28 0 0 1 56 0v96z`} fill="#7a62ad" />
      <circle cx={x + 44} cy="180" r="4" fill="#f2ddd0" />
    </g>
  )),
  água: (c) => (
    <>
      <path className="dream-wave" d="M-40 214q50-22 100-4t100-4 100 5 100-7 80 0v96H-40z" fill={c} />
      <path className="dream-wave is-2" d="M-40 244q55-16 110-2t120-2 170 0 80 0v60H-40z" fill="#fff" opacity=".16" />
    </>
  ),
  pessoa: () => (
    <>
      <path d="M258 226c0-44 6-62 24-62s24 18 24 62z" fill="#e9ddfa" />
      <circle cx="282" cy="150" r="13" fill="#e9ddfa" />
    </>
  ),
  gato: () => <path d="M196 236c-2-26 4-38 14-42l-2-16 9 7h10l9-7-2 17c12 8 16 22 15 41 10-2 14-10 12-22 8 14 2 30-14 30h-44c-5 0-7-3-7-8z" fill="#241a3c" />,
  fogo: () => <path className="dream-fire" d="M226 238c-22-4-28-26-14-42 2 8 6 10 9 10-3-18 6-28 16-36-1 14 14 22 14 40 0 16-10 28-25 28z" fill="#ef8a4e" />,
  chave: () => (
    <g fill="none" stroke="#f2ddd0" strokeWidth="7" strokeLinecap="round">
      <circle cx="330" cy="156" r="16" />
      <path d="M330 172v46M330 202h14M330 214h11" />
    </g>
  ),
  flores: () => [40, 74, 352, 374].map((x, i) => (
    <g key={x}>
      <path d={`M${x} 262v-36`} stroke="#7fae86" strokeWidth="4" />
      <circle cx={x} cy="220" r="11" fill={i % 2 ? '#e2a3c0' : '#c9aef0'} />
      <circle cx={x} cy="220" r="4" fill="#fff" />
    </g>
  )),
}

/** O desenho do sonho, montado com os elementos escolhidos (ou achados no texto). */
export function DreamArt({ items, color }: { items: string[]; color: string }) {
  const id = `ceu-${useId().replace(/:/g, '')}`
  const day = items.includes('sol')
  return (
    <svg className="dream-art" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" role="img" aria-label={`Desenho do sonho${items.length ? `: ${items.join(', ')}` : ''}`}>
      <defs>
        <linearGradient id={id} x2="0" y2="1">
          <stop stopColor={day ? '#6a7fb8' : '#2b2250'} />
          <stop offset="1" stopColor={day ? '#d9a9b8' : '#7b64a6'} />
        </linearGradient>
      </defs>
      <rect width="400" height="300" fill={`url(#${id})`} />
      <path d="M0 206q90-46 190-14t210-16v124H0z" fill="#3b2d66" />
      {DRAW.filter((d) => items.includes(d.id)).map((d) => (
        <g key={d.id}>{ART[d.id]?.(color)}</g>
      ))}
    </svg>
  )
}
