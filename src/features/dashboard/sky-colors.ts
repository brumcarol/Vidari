import type { SkyKind } from '@/domain/weather'

/** As cores da paisagem em cada hora: [hora, alto do céu, meio, horizonte, morro de longe, morro, chão]. Entre uma e outra, a cor anda aos poucos. */
const KEYS: [number, ...string[]][] = [
  [0, '#0f1030', '#241f52', '#41357a', '#2a2557', '#1e1a42', '#141230'],
  [4.6, '#14143a', '#2e2862', '#5a4388', '#2f2960', '#221d49', '#171436'],
  [5.8, '#3a3a78', '#9a6a9c', '#f0a890', '#6a5488', '#4a3d70', '#322a54'],
  [7.4, '#3f74b2', '#79a8d2', '#f2d3b4', '#7d9c9c', '#55806f', '#3a6552'],
  [10, '#2b68a8', '#5795cd', '#b0d3ea', '#79a98c', '#4d8662', '#33694a'],
  [15, '#2f69a8', '#6196ca', '#c2d5e2', '#7ba588', '#50835f', '#356748'],
  [16.8, '#3d62a2', '#8d90c4', '#f3c096', '#7d8f7f', '#566f60', '#3a5349'],
  [18.1, '#3b2f78', '#a8558a', '#fb9a6c', '#6a4a7a', '#4c3766', '#33274d'],
  [19.2, '#201c50', '#4d3a80', '#a0628f', '#3d3167', '#2c2450', '#1e193c'],
  [20.4, '#0f1030', '#241f52', '#41357a', '#2a2557', '#1e1a42', '#141230'],
  [24, '#0f1030', '#241f52', '#41357a', '#2a2557', '#1e1a42', '#141230'],
]
const GRAY: Partial<Record<SkyKind, [string, number]>> = { nuvens: ['#7488a4', 0.12], nublado: ['#66758d', 0.52], neblina: ['#8a96a8', 0.58], chuva: ['#4b586e', 0.62], temporal: ['#2b3148', 0.72], neve: ['#8d9cb4', 0.5] }

const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
export const mix = (a: string, b: string, t: number) => {
  const [x, y] = [rgb(a), rgb(b)]
  return '#' + x.map((v, i) => Math.round(v + (y[i]! - v) * t).toString(16).padStart(2, '0')).join('')
}

/** 0 = dia claro, 1 = noite fechada. */
export const nightness = (hour: number) => (hour < 4.6 || hour >= 20.2 ? 1 : hour < 6.2 ? (6.2 - hour) / 1.6 : hour > 18.4 ? (hour - 18.4) / 1.8 : 0)

export function sceneColors(hour: number, kind: SkyKind | null) {
  const i = Math.max(0, KEYS.findIndex((k, n) => hour >= k[0] && hour < (KEYS[n + 1]?.[0] ?? 25)))
  const [a, b] = [KEYS[i]!, KEYS[i + 1] ?? KEYS[i]!]
  const t = b[0] > a[0] ? (hour - a[0]) / (b[0] - a[0]) : 0
  const n = nightness(hour)
  const g = kind ? GRAY[kind] : undefined
  // de noite o cinza do tempo fechado é mais escuro
  const at = (k: number, w = 1) => {
    const base = mix(a[k] as string, b[k] as string, t)
    return g ? mix(base, mix(g[0], '#14152c', n * 0.75), g[1] * w) : base
  }
  const near = at(6, 0.5)
  return {
    top: at(1), mid: at(2), low: at(3), far: at(4, 0.7), hill: at(5, 0.6), near,
    night: n > 0.5, lit: n > 0.25 || kind === 'chuva' || kind === 'temporal', stars: n,
    cloud: mix(g && g[1] > 0.3 ? '#c4cddb' : '#ffffff', '#5b5790', n * 0.85), cloudOpacity: g && g[1] > 0.3 ? 0.72 : 0.62,
    leaf: mix(mix('#3f7d5a', '#241f4a', n * 0.85), '#4c5a70', kind === 'temporal' ? 0.3 : 0), trunk: mix('#6b4a3a', '#17142f', n * 0.7), wall: mix('#f3e3d3', '#4a406f', n * 0.8), roof: mix('#a8526f', '#2c2350', n * 0.7),
  }
}

const arc = (t: number, span: number, mid: number) => ({ x: Math.round(mid + (t - 0.5) * span), y: Math.round(176 - Math.sin(Math.PI * t) * 114) })
/** Onde o sol está (nasce à esquerda, some à direita); null = já se pôs. */
export const sunPlace = (hour: number, span: number, mid = 550) => (hour < 5.3 || hour > 18.7 ? null : arc((hour - 5.3) / 13.4, span, mid))
/** A Lua: de noite faz o mesmo caminho; de dia fica pálida, do lado contrário ao do sol. */
export function moonPlace(hour: number, span: number, mid = 550) {
  const sun = sunPlace(hour, span, mid)
  if (sun) return { x: Math.round(mid + (sun.x < mid ? 0.3 : -0.27) * Math.max(span, 200)), y: 48 }
  const t = ((hour - 18.2 + 24) % 24) / 11.6
  return arc(0.12 + Math.min(1, t) * 0.76, span, mid)
}

export type Season = 'primavera' | 'verao' | 'outono' | 'inverno'
/** A estação de um dia (AAAA-MM-DD), pelas datas aproximadas dos solstícios e equinócios. */
export function seasonOf(iso: string, south = true): Season {
  const md = iso.slice(5)
  const i = md < '03-20' || md >= '12-21' ? 0 : md < '06-21' ? 1 : md < '09-22' ? 2 : 3
  return (south ? ['verao', 'outono', 'inverno', 'primavera'] : ['inverno', 'primavera', 'verao', 'outono'])[i] as Season
}

/**
 * A Lua que aparece na paisagem: sempre uma das 8 fases, a mesma do nome ao lado (28/12, pedido dela):
 * nova, crescente, quarto crescente, crescente gibosa, cheia, minguante gibosa, quarto minguante e minguante.
 * A crescente e a minguante são desenhadas um pouco mais cheias, para não virarem um fio.
 */
const SCENE_PHASES = [0, 0.16, 0.25, 0.365, 0.5, 0.635, 0.75, 0.84]
export const scenePhase = (phase: number) => SCENE_PHASES[Math.round(phase * 8) % 8]!

/** A hora da paisagem: o amanhecer e o pôr do sol dela acontecem na hora do sol de verdade na cidade ("AAAA-MM-DDTHH:MM"). */
export function sceneHour(hour: number, sunrise?: string | null, sunset?: string | null): number {
  const h = (t?: string | null) => (t && /T\d\d:\d\d/.test(t) ? Number(t.slice(11, 13)) + Number(t.slice(14, 16)) / 60 : null)
  const up = h(sunrise), down = h(sunset)
  if (up == null || down == null || up < 3 || up > 9 || down < 15 || down > 22) return hour
  const pts = [[0, 0], [up, 5.6], [(up + down) / 2, 12], [down, 18.4], [24, 24]] as const
  const i = pts.findIndex((_, n) => hour <= (pts[n + 1]?.[0] ?? 24))
  const [a, b] = [pts[i]!, pts[i + 1]!]
  return a[1] + ((hour - a[0]) / (b[0] - a[0])) * (b[1] - a[1])
}
