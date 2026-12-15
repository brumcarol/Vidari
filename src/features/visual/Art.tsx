import { useId, type ReactNode } from 'react'
import type { Art as ArtSpec, TextureKey } from './content/art'

/**
 * As ilustrações da Identidade Visual, desenhadas aqui mesmo (SVG): paletas, formas, texturas,
 * silhuetas, ambientes, acessórios, luz, rosto, cabelo e palavras. Sempre com texto alternativo.
 */
export function Art({ art, label, className }: { art: ArtSpec; label: string; className?: string }) {
  const uid = useId().replace(/:/g, '')
  return (
    <svg viewBox="0 0 160 120" className={className ?? 'vi-art'} role="img" aria-label={label} preserveAspectRatio="xMidYMid slice">
      {draw(art, uid)}
    </svg>
  )
}

const BG = '#f6f1ea'

function draw(a: ArtSpec, uid: string): ReactNode {
  switch (a.k) {
    case 'pal': {
      const w = 160 / a.c.length
      return a.c.map((c, i) => <rect key={i} x={i * w} y={0} width={w + 0.5} height={120} fill={c} />)
    }
    case 'tex':
      return <TextureFill t={a.t} c={a.c} uid={uid} />
    case 'shape':
      return <Shapes s={a.s} c={a.c ?? ['#b5838d', '#6a4c93', '#e0c9a6']} />
    case 'sil':
      return <Silhouette s={a.s} c={a.c ?? ['#6a4c93', '#e8dff2']} />
    case 'room':
      return <Room s={a.s} />
    case 'acc':
      return <Accessory s={a.s} />
    case 'light':
      return <Light s={a.s} uid={uid} />
    case 'face':
      return <Face s={a.s} />
    case 'hair':
      return <Hair s={a.s} />
    case 'word': {
      const [bg, fg] = a.c ?? ['#f3eefa', '#4e3570']
      const font = a.f === 'script' ? "'Great Vibes', 'Tangerine', cursive" : a.f === 'sans' ? "'Josefin Sans', 'Montserrat', sans-serif" : "'Cormorant Garamond', Georgia, serif"
      return (
        <>
          <rect width="160" height="120" fill={bg} />
          <text x="80" y="68" textAnchor="middle" fontFamily={font} fontSize={a.f === 'script' ? 30 : 22} fill={fg} letterSpacing={a.f === 'sans' ? 3 : 0}>
            {a.f === 'sans' ? a.w.toUpperCase() : a.w}
          </text>
        </>
      )
    }
  }
}

/* ---------- Texturas (também usadas no Laboratório e nos Painéis) ---------- */
export function TextureFill({ t, c, uid, w = 160, h = 120 }: { t: TextureKey; c?: [string, string]; uid: string; w?: number; h?: number }) {
  const [bg, fg] = c ?? TEX_COLORS[t]
  const id = `tx-${uid}-${t}`
  return (
    <>
      <defs>
        <pattern id={id} width={TEX_SIZE[t] ?? 20} height={TEX_SIZE[t] ?? 20} patternUnits="userSpaceOnUse">
          {texturePattern(t, bg, fg)}
        </pattern>
      </defs>
      <rect width={w} height={h} fill={`url(#${id})`} />
    </>
  )
}
export const TEX_COLORS: Record<TextureKey, [string, string]> = {
  liso: ['#d9c2a5', '#d9c2a5'], listras: ['#f5f0e6', '#1f3a5f'], poa: ['#7b1e2b', '#f5f0e6'], floral: ['#f6efe6', '#c76b7e'], xadrez: ['#efe3d0', '#7b1e2b'], geometrica: ['#f1e3c8', '#2a9d8f'], abstrata: ['#f5f0e6', '#e07a5f'], animal: ['#d8b47a', '#3a2a22'],
  tricot: ['#e9dcc8', '#c9b494'], renda: ['#2a2238', '#f5f0e6'], brilho: ['#b9a2d8', '#ffffff'], linho: ['#e5dccb', '#cdbfa6'], veludo: ['#4b2c5e', '#6b4a80'], couro: ['#5b3a29', '#3a2a22'], palha: ['#e8cf96', '#c9a65f'], marmore: ['#f2efe9', '#b9b2a6'],
}
const TEX_SIZE: Partial<Record<TextureKey, number>> = { listras: 16, poa: 18, floral: 40, xadrez: 24, geometrica: 28, abstrata: 80, animal: 44, tricot: 12, renda: 22, brilho: 30, linho: 6, veludo: 60, couro: 30, palha: 14, marmore: 120 }
function texturePattern(t: TextureKey, bg: string, fg: string): ReactNode {
  const base = <rect width="200" height="200" fill={bg} />
  switch (t) {
    case 'liso':
      return base
    case 'listras':
      return (<>{base}<rect width="16" height="6" fill={fg} /></>)
    case 'poa':
      return (<>{base}<circle cx="5" cy="5" r="3" fill={fg} /><circle cx="14" cy="14" r="3" fill={fg} /></>)
    case 'floral':
      return (
        <>
          {base}
          {[[12, 12], [32, 30]].map(([x, y], i) => (
            <g key={i} transform={`translate(${x} ${y})`}>
              {[0, 72, 144, 216, 288].map((r) => <ellipse key={r} cx="0" cy="-5" rx="3.2" ry="5" fill={fg} transform={`rotate(${r})`} opacity=".85" />)}
              <circle r="2.4" fill="#f1c40f" />
            </g>
          ))}
          <path d="M22 4 q4 6 0 10" stroke="#7a8b5c" fill="none" strokeWidth="1.4" />
        </>
      )
    case 'xadrez':
      return (<>{base}<rect width="24" height="8" fill={fg} opacity=".55" /><rect width="8" height="24" fill={fg} opacity=".55" /><rect x="14" width="1.5" height="24" fill={fg} opacity=".4" /><rect y="14" width="24" height="1.5" fill={fg} opacity=".4" /></>)
    case 'geometrica':
      return (<>{base}<path d="M0 28 L14 0 L28 28 Z" fill={fg} opacity=".8" /><rect x="10" y="16" width="8" height="8" fill="#e07a5f" /></>)
    case 'abstrata':
      return (<>{base}<path d="M-5 30 Q20 0 45 25 T90 30" stroke={fg} strokeWidth="9" fill="none" strokeLinecap="round" /><circle cx="60" cy="60" r="12" fill="#6a4c93" opacity=".7" /><path d="M10 70 q15 -12 30 0" stroke="#c9a227" strokeWidth="6" fill="none" strokeLinecap="round" /></>)
    case 'animal':
      return (<>{base}{[[8, 8], [28, 14], [16, 30], [36, 34], [4, 38]].map(([x, y], i) => <path key={i} d={`M${x} ${y} q4 -5 8 0 q-1 5 -8 0`} fill="none" stroke={fg} strokeWidth="2.4" />)}</>)
    case 'tricot':
      return (<>{base}<path d="M0 0 L6 8 L12 0 M0 6 L6 14 L12 6" stroke={fg} strokeWidth="2" fill="none" /></>)
    case 'renda':
      return (<>{base}<circle cx="11" cy="11" r="7" fill="none" stroke={fg} strokeWidth="1" /><circle cx="11" cy="11" r="3" fill="none" stroke={fg} strokeWidth="1" /><circle cx="0" cy="0" r="4" fill="none" stroke={fg} strokeWidth="1" /><circle cx="22" cy="22" r="4" fill="none" stroke={fg} strokeWidth="1" /></>)
    case 'brilho':
      return (<>{base}<path d="M8 2 l1.5 5 5 1.5 -5 1.5 -1.5 5 -1.5 -5 -5 -1.5 5 -1.5z" fill={fg} /><circle cx="22" cy="22" r="1.5" fill={fg} /></>)
    case 'linho':
      return (<>{base}<rect width="6" height="1" fill={fg} /><rect width="1" height="6" fill={fg} opacity=".6" /></>)
    case 'veludo':
      return (<>{base}<ellipse cx="30" cy="30" rx="30" ry="18" fill={fg} opacity=".5" /></>)
    case 'couro':
      return (<>{base}<path d="M0 10 q8 -4 15 2 t15 -2 M0 24 q7 4 15 -2 t15 2" stroke={fg} strokeWidth="1" fill="none" opacity=".7" /></>)
    case 'palha':
      return (<>{base}<rect width="7" height="7" fill={fg} /><rect x="7" y="7" width="7" height="7" fill={fg} /></>)
    case 'marmore':
      return (<>{base}<path d="M0 30 Q30 20 50 45 T120 40 M10 100 Q40 70 70 90 T120 80" stroke={fg} strokeWidth="1.2" fill="none" /><path d="M50 45 q5 20 25 25" stroke={fg} strokeWidth=".7" fill="none" /></>)
  }
}

function Shapes({ s, c }: { s: string; c: string[] }) {
  const [a, b, d] = c
  const bg = <rect width="160" height="120" fill={BG} />
  switch (s) {
    case 'curvas':
      return (<>{bg}<circle cx="55" cy="62" r="34" fill={a} /><ellipse cx="108" cy="58" rx="30" ry="22" fill={d} /><path d="M10 100 Q50 70 90 100 T160 96" stroke={b} strokeWidth="6" fill="none" strokeLinecap="round" /></>)
    case 'retas':
      return (<>{bg}<rect x="24" y="22" width="48" height="70" fill={a} /><rect x="84" y="40" width="54" height="52" fill={d} /><line x1="16" y1="102" x2="146" y2="102" stroke={b} strokeWidth="5" /></>)
    case 'geometrico':
      return (<>{bg}<path d="M40 92 L64 30 L88 92 Z" fill={a} /><rect x="92" y="44" width="40" height="40" fill={d} transform="rotate(12 112 64)" /><circle cx="40" cy="34" r="10" fill={b} /></>)
    case 'organico':
      return (<>{bg}<path d="M30 70 C20 40 60 20 80 40 C100 60 130 30 135 60 C140 95 90 100 70 92 C50 86 36 90 30 70 Z" fill={a} /><path d="M110 30 c10 -10 22 0 16 10 c-6 10 -22 4 -16 -10z" fill={d} /></>)
    case 'assimetria':
      return (<>{bg}<rect x="18" y="20" width="78" height="80" fill={a} /><circle cx="122" cy="88" r="14" fill={d} /><rect x="104" y="20" width="10" height="44" fill={b} /></>)
    default:
      return (<>{bg}<rect x="30" y="30" width="36" height="60" fill={a} /><rect x="94" y="30" width="36" height="60" fill={a} /><circle cx="80" cy="60" r="12" fill={b} /></>)
  }
}

function Silhouette({ s, c }: { s: string; c: string[] }) {
  const [fill, bg] = c
  const body = <circle cx="80" cy="18" r="9" fill="#d9c2a5" />
  const neck = <rect x="77" y="25" width="6" height="6" fill="#d9c2a5" />
  const paths: Record<string, string> = {
    justa: 'M66 31 L94 31 L92 60 L96 112 L64 112 L68 60 Z',
    fluida: 'M66 31 L94 31 L92 52 Q118 90 112 114 L48 114 Q42 90 68 52 Z',
    estruturada: 'M52 31 L108 31 L100 64 L104 112 L56 112 L60 64 Z',
    ampla: 'M60 31 L100 31 L112 112 L48 112 Z',
    cintura: 'M64 31 L96 31 L88 58 L74 58 L72 58 Z M72 58 L88 58 L112 112 L48 112 Z',
    reta: 'M64 31 L96 31 L96 112 L64 112 Z',
    evase: 'M66 31 L94 31 L90 56 L116 112 L44 112 L70 56 Z',
    camadas: 'M60 31 L100 31 L104 80 L56 80 Z M52 70 L108 70 L114 112 L46 112 Z',
    alfaiataria: 'M60 31 L100 31 L98 66 L62 66 Z M62 66 L78 66 L76 114 L64 114 Z M82 66 L98 66 L96 114 L84 114 Z',
  }
  return (
    <>
      <rect width="160" height="120" fill={bg} />
      {body}
      {neck}
      <path d={paths[s] ?? paths.reta} fill={fill} />
      {s === 'cintura' && <rect x="70" y="56" width="20" height="4" fill="#c9a227" />}
      {s === 'alfaiataria' && <path d="M80 31 L72 50 M80 31 L88 50" stroke="#fff" strokeWidth="2" />}
    </>
  )
}

const ROOMS: Record<string, { wall: string; floor: string; sofa: string; accent: string; plant?: boolean; lamp?: boolean; rug?: string; frames?: number; candle?: boolean }> = {
  minimal: { wall: '#f4f2ee', floor: '#d9d2c5', sofa: '#c8c8c8', accent: '#3b3b3b' },
  aconchegante: { wall: '#efe0cc', floor: '#a7835f', sofa: '#c9a27a', accent: '#e07a5f', lamp: true, rug: '#d8b892' },
  romantico: { wall: '#f6e3e6', floor: '#e8d6c9', sofa: '#f4c6cc', accent: '#b5838d', frames: 2, plant: true },
  boemio: { wall: '#e9c9a4', floor: '#8b5a3c', sofa: '#7b1e2b', accent: '#c9a227', plant: true, rug: '#e07a5f', frames: 3 },
  industrial: { wall: '#9a9a96', floor: '#5c5c5a', sofa: '#5b3a29', accent: '#2a2a2a', lamp: true },
  classico: { wall: '#e8e1d3', floor: '#7b5a3c', sofa: '#1f3a5f', accent: '#d4af37', frames: 2 },
  natural: { wall: '#eef0e6', floor: '#c4a77c', sofa: '#efe3d0', accent: '#7a8b5c', plant: true },
  colorido: { wall: '#2a9d8f', floor: '#f1c40f', sofa: '#d6336c', accent: '#e67e22', frames: 3, rug: '#6a4c93' },
  mistico: { wall: '#2d1f3a', floor: '#1d1626', sofa: '#4b2c5e', accent: '#d4af37', candle: true, plant: true },
}
function Room({ s }: { s: string }) {
  const r = ROOMS[s] ?? ROOMS.minimal!
  return (
    <>
      <rect width="160" height="120" fill={r.wall} />
      <rect y="88" width="160" height="32" fill={r.floor} />
      <rect x="96" y="18" width="40" height="44" rx={s === 'romantico' ? 20 : 2} fill={s === 'mistico' ? '#3c2c4e' : '#ffffff'} opacity=".75" />
      {r.frames && Array.from({ length: r.frames }, (_, i) => <rect key={i} x={14 + i * 22} y={22 + (i % 2) * 6} width="16" height="20" fill={r.accent} opacity=".8" stroke="#fff" strokeWidth="1.5" />)}
      {r.rug && <ellipse cx="72" cy="106" rx="52" ry="8" fill={r.rug} />}
      <rect x="24" y="64" width="80" height="26" rx={s === 'minimal' || s === 'industrial' ? 2 : 10} fill={r.sofa} />
      <rect x="28" y="56" width="72" height="16" rx={s === 'minimal' || s === 'industrial' ? 2 : 8} fill={r.sofa} opacity=".85" />
      <rect x="40" y="60" width="14" height="10" rx="3" fill={r.accent} />
      {r.plant && (
        <g>
          <rect x="128" y="76" width="14" height="14" fill="#a7835f" />
          <path d="M135 76 q-14 -16 -6 -30 M135 76 q12 -18 4 -30 M135 76 q-2 -20 0 -34" stroke="#3f6b45" strokeWidth="4" fill="none" strokeLinecap="round" />
        </g>
      )}
      {r.lamp && (
        <g>
          <line x1="120" y1="40" x2="120" y2="88" stroke="#3a2a22" strokeWidth="2" />
          <path d="M110 40 L130 40 L125 28 L115 28 Z" fill="#f5e6a3" />
          <circle cx="120" cy="44" r="16" fill="#f5e6a3" opacity=".25" />
        </g>
      )}
      {r.candle && (
        <g>
          <rect x="114" y="76" width="6" height="12" fill="#efe3d0" />
          <ellipse cx="117" cy="72" rx="2.5" ry="4" fill="#f1c40f" />
          <circle cx="117" cy="72" r="14" fill="#f1c40f" opacity=".18" />
        </g>
      )}
    </>
  )
}

function Accessory({ s }: { s: string }) {
  const bg = <rect width="160" height="120" fill={BG} />
  switch (s) {
    case 'delicado':
      return (<>{bg}<path d="M40 30 Q80 80 120 30" stroke="#d4af37" strokeWidth="1.2" fill="none" /><circle cx="80" cy="56" r="3" fill="#d4af37" /><circle cx="30" cy="90" r="2.5" fill="#d4af37" /><circle cx="130" cy="90" r="2.5" fill="#d4af37" /></>)
    case 'marcante':
      return (<>{bg}<path d="M30 24 Q80 96 130 24" stroke="#2a2238" strokeWidth="6" fill="none" /><path d="M66 70 L80 98 L94 70 Z" fill="#d4af37" /><circle cx="28" cy="90" r="12" fill="none" stroke="#c0392b" strokeWidth="6" /><circle cx="132" cy="90" r="12" fill="none" stroke="#c0392b" strokeWidth="6" /></>)
    case 'perolas':
      return (<>{bg}{Array.from({ length: 13 }, (_, i) => { const t = i / 12; const x = 30 + t * 100; const y = 30 + Math.sin(t * Math.PI) * 50; return <circle key={i} cx={x} cy={y} r="5.5" fill="#fbf7ef" stroke="#d8cfc0" /> })}</>)
    case 'dourado':
      return (<>{bg}<circle cx="60" cy="60" r="22" fill="none" stroke="#d4af37" strokeWidth="7" /><circle cx="108" cy="60" r="14" fill="none" stroke="#c9a227" strokeWidth="5" /></>)
    case 'prata':
      return (<>{bg}<circle cx="60" cy="60" r="22" fill="none" stroke="#b8bcc4" strokeWidth="7" /><circle cx="108" cy="60" r="14" fill="none" stroke="#9aa0aa" strokeWidth="5" /></>)
    default:
      return (<>{bg}<path d="M30 24 Q80 90 130 24" stroke="#8b5a3c" strokeWidth="2" fill="none" />{[40, 60, 80, 100, 120].map((x, i) => <circle key={x} cx={x} cy={40 + Math.sin((i / 4) * Math.PI) * 30} r="6" fill={['#7a8b5c', '#b8977a', '#5b3a29', '#a8c3a0', '#e07a5f'][i]} />)}</>)
  }
}

function Light({ s, uid }: { s: string; uid: string }) {
  const g: Record<string, [string, string]> = { quente: ['#ffd9a0', '#c77d3a'], fria: ['#f2f7ff', '#8fa7c9'], suave: ['#fbf3f6', '#d9cfe6'], dramatica: ['#f1c40f', '#1a1222'], natural: ['#fffdf5', '#bcd3e0'] }
  const [a, b] = g[s] ?? g.natural!
  const id = `lg-${uid}`
  return (
    <>
      <defs>
        <radialGradient id={id} cx={s === 'natural' ? '80%' : '50%'} cy={s === 'natural' ? '20%' : '45%'} r={s === 'dramatica' ? '35%' : '80%'}>
          <stop offset="0" stopColor={a} />
          <stop offset="1" stopColor={b} />
        </radialGradient>
      </defs>
      <rect width="160" height="120" fill={`url(#${id})`} />
      {s === 'natural' && <rect x="108" y="10" width="40" height="50" fill="#fff" opacity=".6" />}
    </>
  )
}

function Face({ s }: { s: string }) {
  const lips = s === 'boca' ? '#a3142e' : s === 'grafico' ? '#6a4c93' : '#c98a88'
  return (
    <>
      <rect width="160" height="120" fill={s === 'glow' ? '#fbefe6' : BG} />
      <ellipse cx="80" cy="62" rx="30" ry="40" fill="#e9c8ad" />
      {s === 'glow' && <ellipse cx="66" cy="58" rx="8" ry="4" fill="#fff" opacity=".6" />}
      {[66, 94].map((x) => (
        <g key={x}>
          {(s === 'olho' || s === 'grafico') && <ellipse cx={x} cy="52" rx="9" ry="5" fill={s === 'grafico' ? '#2a9d8f' : '#5a3d52'} opacity=".7" />}
          <path d={`M${x - 6} 53 q6 -5 12 0`} stroke="#2a2238" strokeWidth={s === 'olho' || s === 'grafico' ? 2.4 : 1.4} fill="none" />
          {s === 'grafico' && <path d={`M${x + 6} 52 l7 -4`} stroke="#2a2238" strokeWidth="2" />}
        </g>
      ))}
      <ellipse cx="80" cy="82" rx="9" ry={s === 'boca' ? 4.5 : 3.5} fill={lips} />
      <circle cx="62" cy="70" r="6" fill="#e8a0a8" opacity={s === 'natural' || s === 'glow' ? 0.5 : 0.25} />
      <circle cx="98" cy="70" r="6" fill="#e8a0a8" opacity={s === 'natural' || s === 'glow' ? 0.5 : 0.25} />
    </>
  )
}

function Hair({ s }: { s: string }) {
  const c = '#5b3a29'
  const hair: Record<string, ReactNode> = {
    solto: <path d="M46 60 Q44 14 80 14 Q116 14 114 60 L120 110 L40 110 Z" fill={c} />,
    preso: (<><path d="M50 58 Q48 18 80 18 Q112 18 110 58 Z" fill={c} /><circle cx="80" cy="12" r="11" fill={c} /></>),
    ondas: <path d="M46 60 Q44 14 80 14 Q116 14 114 60 q8 10 0 20 q8 10 0 20 l2 10 L44 110 l2 -10 q-8 -10 0 -20 q-8 -10 0 -20 Z" fill={c} />,
    liso: <path d="M48 60 Q46 16 80 16 Q114 16 112 60 L112 112 L48 112 Z" fill={c} />,
    curto: <path d="M50 58 Q46 16 80 16 Q114 16 110 58 L112 70 L48 70 Z" fill={c} />,
    tranca: (<><path d="M50 58 Q48 18 80 18 Q112 18 110 58 Z" fill={c} />{[78, 88, 98, 108].map((y) => <ellipse key={y} cx="108" cy={y} rx="6" ry="6" fill={c} />)}</>),
  }
  return (
    <>
      <rect width="160" height="120" fill={BG} />
      {s !== 'preso' && s !== 'curto' && s !== 'tranca' ? hair[s] : null}
      <ellipse cx="80" cy="60" rx="24" ry="30" fill="#e9c8ad" />
      {s === 'preso' || s === 'curto' || s === 'tranca' ? hair[s] : <path d="M56 50 Q60 24 80 24 Q100 24 104 50 Q90 36 56 50 Z" fill={c} />}
    </>
  )
}
