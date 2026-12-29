import type { SkyKind } from '@/domain/weather'
import { LOCALE } from '@/config/locale'
import { mix, moonPlace, sceneColors, sunPlace, type Season } from './sky-colors'

/**
 * O pintor da paisagem viva (28/12): tudo é pintado num canvas, em camadas, como num quadro.
 * As partes paradas (morros, floresta, caldeirão, altar) são pintadas uma vez por mudança de hora, tempo ou estação;
 * a cada quadro só se mexem nuvens, água, folhas, chuva, neve e estrelas.
 */
export interface SkyState { hour: number; kind: SkyKind | null; phase: number; season: Season; narrow: boolean; /** de perto: a página do Altar */ close?: boolean; /** práticas espirituais feitas hoje: cada uma acende uma vela do altar */ practices?: number }

type Ctx = CanvasRenderingContext2D
const make = (w: number, h: number) => {
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(w))
  c.height = Math.max(1, Math.round(h))
  return [c, c.getContext('2d')!] as const
}
const rgba = (h: string, a: number) => `rgba(${[1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)).join(',')},${a})`
const seeded = (s: number) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t) }

const hash = (x: number, y: number) => { let h = (x * 374761393 + y * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295 }
function noise(x: number, y: number) {
  const xi = Math.floor(x), yi = Math.floor(y), u = x - xi, v = y - yi
  const a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v)
  const t = hash(xi, yi) + (hash(xi + 1, yi) - hash(xi, yi)) * a, d = hash(xi, yi + 1) + (hash(xi + 1, yi + 1) - hash(xi, yi + 1)) * a
  return t + (d - t) * b
}
const fbm = (x: number, y: number, o = 5) => { let s = 0, a = 0.5, n = 0; for (let i = 0; i < o; i++) { s += a * noise(x, y); n += a; x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; a *= 0.5 } return s / n }

/** Nuvem macia: a forma e a parte iluminada separadas, para pintar com as cores da hora. */
function cloudShape(seed: number, w: number, h: number, sheet = false) {
  const [shape, a] = make(w, h), [light, b] = make(w, h)
  const ia = a.createImageData(w, h), ib = b.createImageData(w, h)
  const dens = (x: number, y: number) => {
    const n = fbm(x / (sheet ? 90 : 46) + seed * 31, y / (sheet ? 40 : 34) + seed * 7, 5)
    if (sheet) return smooth(0.3, 0.66, n) * smooth(h, h * 0.4, y) * smooth(0, 0.26, x / w) * smooth(1, 0.74, x / w)
    const cx = (x / w - 0.5) * 2, cy = y / h - 0.62
    const fall = 1 - Math.pow(Math.abs(cx), 2.2) - (cy > 0 ? cy * cy * 16 : cy * cy * 3.4)
    return smooth(0.02, 0.5, n * 1.25 + fall * 0.72 - 0.86)
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4 + 3, d = dens(x, y)
    if (d <= 0) continue
    ia.data[i] = d * 255
    ib.data[i] = clamp(d * smooth(-0.32, 0.42, (d - dens(x + 4, y - 10)) * 0.8 + 0.24 - (y / h - 0.5) * 0.85)) * 255
  }
  a.putImageData(ia, 0, 0); b.putImageData(ib, 0, 0)
  return { shape, light }
}
let shapes: { shape: HTMLCanvasElement; light: HTMLCanvasElement }[] | null = null
const cloudShapes = () => (shapes ??= [cloudShape(1, 300, 130), cloudShape(5, 260, 110), cloudShape(9, 320, 120), cloudShape(3, 520, 170, true)])

const tint = (src: HTMLCanvasElement, color: string) => {
  const [c, x] = make(src.width, src.height)
  x.drawImage(src, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = color; x.fillRect(0, 0, c.width, c.height)
  return c
}

/** A Lua como ela é: uma esfera com manchas e crateras, iluminada conforme a fase. */
export function moonTexture(phase: number, size = 200) {
  const [c, x] = make(size, size), im = x.createImageData(size, size), r = size / 2 - 2, r0 = seeded(77)
  const craters = Array.from({ length: 26 }, () => { const a = r0() * 6.28, d = Math.sqrt(r0()) * 0.88; return [Math.cos(a) * d, Math.sin(a) * d, 0.025 + r0() ** 3 * 0.12] as const })
  const th = 2 * Math.PI * phase, lx = Math.sin(th), lz = -Math.cos(th), flip = LOCALE.southernHemisphere ? -1 : 1
  for (let py = 0; py < size; py++) for (let px = 0; px < size; px++) {
    const nx = ((px + 0.5 - size / 2) / r) * flip, ny = ((py + 0.5 - size / 2) / r) * flip, d2 = nx * nx + ny * ny
    if (d2 > 1.03) continue
    const nz = Math.sqrt(Math.max(0, 1 - d2))
    let alb = 0.98 - smooth(0.48, 0.68, fbm(nx * 1.7 + 4.2, ny * 1.7 + 8.1, 4)) * 0.3 - fbm(nx * 9 + 3, ny * 9 + 5, 3) * 0.1
    for (const [cx, cy, cr] of craters) { const q = Math.hypot(nx - cx, ny - cy) / cr; if (q < 1.25) alb += q < 0.85 ? -0.055 : 0.05 * (1 - Math.abs(q - 1) * 4) }
    const lit = smooth(-0.03, 0.14, nx * lx + nz * lz) * (0.86 + 0.14 * nz), i = (py * size + px) * 4
    im.data[i] = 255 * alb; im.data[i + 1] = 249 * alb; im.data[i + 2] = 234 * alb
    im.data[i + 3] = 255 * clamp((1 - Math.sqrt(d2)) * r + 0.5) * clamp(0.045 + lit)
  }
  x.putImageData(im, 0, 0)
  return c
}

const LEAF: Record<Season, string[]> = {
  primavera: ['#b65f8f', '#d583ad', '#eba6c8', '#f7cfe1'], verao: ['#2c5b41', '#3f7a50', '#5b9660', '#8dbb74'],
  outono: ['#8c3f2c', '#b9593a', '#d17f4c', '#e0a16b'], inverno: ['#5d6b74', '#73828a', '#8c9aa0', '#a9b4b8'],
}
const TINT: Record<Season, [string, number]> = { primavera: ['#6fa36f', 0.16], verao: ['#2f7a4a', 0.2], outono: ['#a7683f', 0.4], inverno: ['#8496a8', 0.46] }

/** as velas do altar: [lugar, altura, meia largura] */
const CANDLES = [[-13.6, 9.4, 1.3], [12.6, 10.6, 1.3], [-10.2, 5.4, 1.15], [9.4, 6.2, 1.15], [-7.4, 3.4, 1]] as const
/** as velinhas do chão */
const FLOOR = [[-15.6, 2.4], [15.6, 2.2]] as const
/** as duas velas altas ficam sempre acesas; as outras cinco acendem com as práticas do dia */
const ALWAYS = 2

/** Os pincéis da casa e do altar: tudo recebe um pouco da cor do ar e escurece à noite. */
export function kit(x: Ctx, cx: number, base: number, k: number, night: number, air: string, seed: number) {
  const r = seeded(seed), n = (c: string) => mix(mix(c, air, 0.13), '#1d1936', night * 0.42), X = (v: number) => cx + v * k, Y = (v: number) => base + v * k
  const path = (pts: number[][]) => { x.beginPath(); pts.forEach((q, i) => (!i ? x.moveTo(X(q[0]!), Y(q[1]!)) : q.length === 2 ? x.lineTo(X(q[0]!), Y(q[1]!)) : x.quadraticCurveTo(X(q[0]!), Y(q[1]!), X(q[2]!), Y(q[3]!)))); x.closePath() }
  const shape = (fill: string | CanvasGradient, pts: number[][]) => { x.fillStyle = fill; path(pts); x.fill() }
  const inside = (pts: number[][], draw: () => void) => { x.save(); path(pts); x.clip(); draw(); x.restore(); x.globalAlpha = 1 }
  const dot = (a: number, b: number, w: number, h: number, c: string, o = 1, rot = 0) => { x.globalAlpha = o; x.fillStyle = c; x.beginPath(); x.ellipse(X(a), Y(b), w * k, h * k, rot, 0, 7); x.fill(); x.globalAlpha = 1 }
  const line = (c: string, w: number, ...p: number[]) => { x.strokeStyle = c; x.lineWidth = w * k; x.lineCap = 'round'; x.lineJoin = 'round'; x.beginPath(); x.moveTo(X(p[0]!), Y(p[1]!)); for (let i = 2; i < p.length; i += 2) x.lineTo(X(p[i]!), Y(p[i + 1]!)); x.stroke() }
  const glow = (a: number, b: number, R: number, v: number, c = '255,186,96') => { const g = x.createRadialGradient(X(a), Y(b), 0, X(a), Y(b), R * k); g.addColorStop(0, `rgba(${c},${v})`); g.addColorStop(0.45, `rgba(${c},${v * 0.3})`); g.addColorStop(1, `rgba(${c},0)`); x.fillStyle = g; x.fillRect(X(a - R), Y(b - R), 2 * R * k, 2 * R * k) }
  /** galho torto, grosso na base, com a casca marcada e a luz de um lado */
  const limb = (pts: number[], w0: number, w1: number, c: string, hi: string) => {
    const m = pts.length / 2 - 1, at = (t: number) => { const s = Math.min(m - 1e-6, t * m), i = Math.floor(s), f = s - i, p = (j: number, d: number) => pts[clamp(j, 0, m) * 2 + d]!, cr = (d: number) => { const [a, b, c1, d1] = [p(i - 1, d), p(i, d), p(i + 1, d), p(i + 2, d)]; return 0.5 * (2 * b + (c1 - a) * f + (2 * a - 5 * b + 4 * c1 - d1) * f * f + (3 * b - a - 3 * c1 + d1) * f ** 3) }; return [cr(0), cr(1)] as const }
    const N = 40; for (const [o, wide, col] of [[0, 1, mix(c, '#120d16', 0.45)], [-0.1, 0.8, c], [-0.24, 0.3, hi]] as const) for (let i = 0; i < N; i++) { const a = at(i / N), b = at((i + 1) / N), w = w0 + (w1 - w0) * (i / N); line(col, w * wide, a[0] + o * w, a[1], b[0] + o * w, b[1]) }
    for (let i = 0; i < N * 1.6; i++) { const t = r() * 0.96, a = at(t), b = at(t + 0.04), w = w0 + (w1 - w0) * t, o = (r() - 0.5) * w * 0.8; x.globalAlpha = 0.5; line(r() > 0.5 ? hi : mix(c, '#120d16', 0.6), 0.16, a[0] + o, a[1], b[0] + o, b[1]) }
    x.globalAlpha = 1
    return at
  }
  /** tufo de musgo: muitas bolinhas, claras em cima */
  const moss = (a: number, b: number, w: number, h: number, cols: string[]) => { const m = Math.round(w * h * 5 + 6); for (let i = 0; i < m; i++) { const q = r() * 6.28, d = Math.sqrt(r()), px = Math.cos(q) * d, py = Math.sin(q) * d; dot(a + px * w, b + py * h, 0.35 + r() * 0.55, 0.28 + r() * 0.35, cols[clamp(Math.floor((1 - py) * 1.1 + r() * 0.9), 0, 2)]!, 0.9) } }
  const mushroom = (a: number, b: number, z: number, cap: string) => { shape(n('#e2d6c2'), [[a - 0.32 * z, b], [a - 0.2 * z, b - 1.6 * z], [a + 0.2 * z, b - 1.6 * z], [a + 0.36 * z, b]]); shape(n(cap), [[a - 1.25 * z, b - 1.4 * z], [a - 1 * z, b - 2.9 * z, a, b - 2.95 * z], [a + 1 * z, b - 2.9 * z, a + 1.25 * z, b - 1.4 * z], [a, b - 1.1 * z, a - 1.25 * z, b - 1.4 * z]]); for (const [p, q] of [[-0.5, 2.1], [0.2, 2.5], [0.6, 1.8]] as const) dot(a + p * z, b - q * z, 0.16 * z, 0.13 * z, n('#f6ecdc'), 0.9) }
  /** flor pequena de cinco pétalas */
  const bloom = (a: number, b: number, z: number, c: string) => { for (let i = 0; i < 5; i++) dot(a + Math.cos(i * 1.257) * z * 0.55, b + Math.sin(i * 1.257) * z * 0.5, z * 0.42, z * 0.34, c, 1, i * 1.257); dot(a, b, z * 0.24, z * 0.22, n('#e9c98a')) }
  /** ramo de ervas secando, de cabeça para baixo */
  const herbs = (a: number, b: number, c: string, L = 5) => { line(n('#8a7455'), 0.22, a, b, a, b + 1.6); for (let i = 0; i < 16; i++) { const o = (r() - 0.5) * 2.6, y = b + 1.4 + L * (0.7 + r() * 0.35); line(n(mix(c, '#4c5a3c', r() * 0.5)), 0.24, a, b + 1.4, a + o, y); dot(a + o, y, 0.3, 0.42, n(mix(c, '#ffffff', r() * 0.25))) } line(n('#a4553f'), 0.4, a - 0.45, b + 1.7, a + 0.45, b + 1.7) }
  const crystal = (a: number, b: number, w: number, h: number, lean: number, c: string) => { shape(n(mix(c, '#2a1c4a', 0.25)), [[a - w, b], [a - w * 0.9 + lean * 0.7, b - h * 0.72], [a + lean, b - h], [a + w * 0.9 + lean * 0.7, b - h * 0.7], [a + w, b]]); shape(n(mix(c, '#ffffff', 0.35)), [[a - w * 0.25, b], [a - w * 0.1 + lean * 0.7, b - h * 0.66], [a + lean, b - h], [a - w * 0.9 + lean * 0.7, b - h * 0.72], [a - w, b]]); line(n('#ffffff'), 0.14, a - w * 0.2, b - 0.2, a - w * 0.1 + lean * 0.7, b - h * 0.66, a + lean, b - h) }
  const pent = (a: number, b: number, R: number, c: string, hi: string, w: number) => { const p = (i: number) => [a + Math.sin(i * 1.2566) * R, b - Math.cos(i * 1.2566) * R]; for (const [col, z] of [[c, w], [hi, w * 0.34]] as const) for (const [i, j] of [[0, 2], [2, 4], [4, 1], [1, 3], [3, 0]] as const) line(col, z, ...p(i), ...p(j)) }
  return { r, n, X, Y, path, shape, inside, dot, line, glow, limb, moss, mushroom, bloom, herbs, crystal, pent }
}

export function createSky(canvas: HTMLCanvasElement) {
  const out = canvas.getContext('2d')!
  let W = 0, H = 0, D = 1, S: SkyState | null = null
  let sky: HTMLCanvasElement, land: HTMLCanvasElement, near: HTMLCanvasElement, fore: HTMLCanvasElement, ground2: HTMLCanvasElement, tree: HTMLCanvasElement, up: HTMLCanvasElement, u2: Ctx
  let clouds: HTMLCanvasElement[] = [], moonImg: HTMLCanvasElement | null = null, moonKey = -1
  let stars: { x: number; y: number; r: number; p: number }[] = []
  const U = () => H / 300
  const horizon = () => Math.round(H * 0.7)
  const shore = () => H * 0.9
  const place = () => {
    const s = S!, [mid, span] = s.narrow ? [640, 90] : [550, 880], m = (p: { x: number; y: number }) => ({ x: s.narrow ? W * (0.7 + ((p.x - 640) / 90) * 0.1) : W * (0.3 + (p.x / 1100) * 0.36), y: (p.y / 176) * H * 0.66 })
    const sun = sunPlace(s.hour, span, mid)
    const moon = m(moonPlace(s.hour, span, mid))
    // a Lua fica sempre acima da serra, para a fase aparecer
    return { sun: sun && m(sun), moon: { x: moon.x, y: Math.min(moon.y, H * (s.narrow ? 0.115 : 0.17)) } }
  }



  const mossOf = (season: Season, snow: boolean) => (snow ? ['#b9c6d6', '#dfe7f0', '#f7fafd'] : { primavera: ['#38592f', '#5b8543', '#8cb25c'], verao: ['#2f5230', '#4f7a3f', '#7fa552'], outono: ['#58512c', '#84743a', '#b08a48'], inverno: ['#3f5347', '#5e7362', '#879a86'] }[season])
  const petalsOf = (season: Season) => ({ primavera: ['#f0b3cf', '#ffffff', '#c9aef0', '#f7d5e4'], verao: ['#ffffff', '#c9aef0', '#f3b0a0', '#e9e4ff'], outono: ['#c4603a', '#d98a5a', '#8c3f4c'], inverno: ['#b3344a', '#e8ecf2', '#b3344a'] })[season]

  /** O altar: um toco antigo com raízes, a laje de pedra, o pentagrama de galhos em pé e os quatro elementos: incenso (ar), velas (fogo), cristais e ervas (terra), taça de água e conchas (água). A decoração acompanha a estação. */
  function altar(x: Ctx, ax: number, base: number, k: number, lit: boolean, night: number, snow: boolean, wet: boolean, season: Season, light: string, air: string, full: number) {
    const { r, n, X, Y, path, shape, inside, dot, line, glow, limb, moss, mushroom, bloom, crystal, pent } = kit(x, ax, base, k, night, air, 83)
    const mo = mossOf(season, snow).map(n), pe = petalsOf(season), bark = n('#4d3b30'), hi = n(mix('#957658', light, 0.25)), wax = n('#f1e8d6')
    dot(0, 1.2, 30, 2.8, '#0d1420', 0.34)
    if (lit) glow(0, -18, 46, 0.36)
    // o pentagrama de galhos, em pé no fundo do altar, apoiado em dois galhos
    glow(0, -26, 19, 0.12 + full * 0.3, '232,226,255')
    limb([-7.4, -13, -5.6, -22, -3.4, -36.4], 1.3, 0.7, bark, hi); limb([7.4, -13, 5.6, -22, 3.4, -36.4], 1.3, 0.7, bark, hi)
    for (let j = 0; j < 2; j++) for (let i = 0; i < 52; i++) { const a = (i / 52) * 6.283, q = (v: number) => 9.6 + j * 0.7 + Math.sin(v * 8 + j * 3) * 0.36; line(j ? hi : bark, 1.05, Math.cos(a) * q(a), -26 + Math.sin(a) * q(a), Math.cos(a + 0.14) * q(a + 0.14), -26 + Math.sin(a + 0.14) * q(a + 0.14)) }
    pent(0, -26, 9.4, bark, n('#c7a27c'), 1.1)
    // o toco: tronco grosso com raízes
    for (const [a, w] of [[-19, 2.4], [-11, 2.8], [11, 2.8], [20, 2.2]] as const) limb([a * 0.55, -5, a * 0.8, -1.6, a, 0.6, a * 1.25, 1.8], w * 1.5, 0.7, bark, hi)
    const trunk = [[-12.5, 1.4], [-9.6, -4, -10.4, -10.8], [10.4, -10.8], [9.6, -4, 12.6, 1.4]]; shape(bark, trunk); inside(trunk, () => { for (let i = 0; i < 150; i++) { const a = -13 + r() * 26, b = 1 - r() * 12; line(r() > 0.55 ? hi : n('#2c201d'), 0.24, a, b, a * 0.97 + (r() - 0.5), b - 1.5 - r() * 3.4) } })
    // laje, com musgo que escorre
    const slab = [[-28, -10.6], [-28.6, -14, -22, -14.2], [0, -15, 22.5, -14.2], [29, -13.8, 28.2, -10.8], [13, -9.8, 0, -10.2], [-15, -9.8, -28, -10.6]]
    shape(n('#59524f'), slab.map(([a, b, c, d]) => (c == null ? [a!, b! + 0.8] : [a!, b! + 0.8, c, d! + 0.8]))); shape(n('#8f877d'), slab); inside(slab, () => { for (let i = 0; i < 220; i++) dot(-28 + r() * 56, -14.6 + r() * 4.6, 0.5 + r() * 1.5, 0.2 + r() * 0.35, n(mix(r() > 0.5 ? '#b0a698' : '#6d655f', light, r() * 0.2)), 0.55); x.globalAlpha = 0.5; shape(n(mix('#cfc5b4', light, 0.3)), [[-26, -13.2], [0, -15, 26, -13.2], [24, -15.4], [-24, -15.4]]) })
    // pano ameixa com a Lua bordada
    const cloth = [[-6.4, -13.6], [6.4, -13.6], [6.9, -4.6], [0, -1.4], [-6.9, -4.6]]; shape(n('#5d2c4c'), cloth); inside(cloth, () => { for (const a of [-4.6, -1.4, 2.6, 5]) line(n('#7c4267'), 0.7, a, -13.4, a * 1.1, -2); for (const a of [-3, 0.8, 4]) line(n('#411c36'), 0.6, a, -13.4, a * 1.1, -2) }); line(n('#d9bf96'), 0.34, -6.7, -5.4, 0, -2.4, 6.7, -5.4); for (let i = -6; i <= 6; i++) line(n('#d9bf96'), 0.2, i * 1.1, -4.8 + (6 - Math.abs(i)) * 0.53, i * 1.1, -3.4 + (6 - Math.abs(i)) * 0.53)
    dot(0, -7.8, 1.7, 1.7, n('#ead9c0')); dot(0.8, -8, 1.45, 1.45, n('#5d2c4c')); for (const [a, b] of [[-3.6, -8.6], [3.8, -7], [-2.6, -5.4], [2.6, -10.4]] as const) dot(a, b, 0.24, 0.24, n('#ead9c0'))
    for (const [a, w] of [[-24, 3.6], [-12.6, 1.8], [14, 2.4], [25, 2.6]] as const) { moss(a, -11.2, w, 1, mo); for (let i = 0; i < 9; i++) line(mo[i % 3]!, 0.3, a + (r() - 0.5) * w * 1.8, -10.4, a + (r() - 0.5) * w * 1.9, -8.4 + r() * 2.6) }
    // livro aberto
    shape(n('#4a2f28'), [[-5.8, -14.4], [-5.4, -16.6], [5.6, -16.6], [6, -14.4]]); shape(n('#efe3cb'), [[0, -15], [-2.4, -17.4, -5.4, -16.2], [-5.7, -17.6], [-2.4, -19, 0, -17.2]]); shape(n('#f8efdc'), [[0, -15], [2.4, -17.4, 5.5, -16.2], [5.8, -17.6], [2.4, -19, 0, -17.2]]); for (let i = 0; i < 3; i++) { line(n('#9c8a74'), 0.14, -4.8, -17.3 + i * 0.4, -1, -17.4 + i * 0.6); line(n('#9c8a74'), 0.14, 1, -17.4 + i * 0.6, 4.8, -17.3 + i * 0.4) }
    // TERRA: cristais e um maço de ervas
    for (const [a, w, h, l, c] of [[-27, 0.9, 3.6, -0.9, '#9d86d0'], [-25.2, 1.25, 6.6, -0.3, '#b39ce0'], [-23.3, 1, 4.6, 0.5, '#9d86d0'], [-21.9, 0.75, 2.8, 0.9, '#f0c3d2']] as const) crystal(a, -13.4, w, h, l, c)
    for (let i = 0; i < 46; i++) { const o = (r() - 0.5), h = 4.4 + r() * 4.6, a = -19.6 + o * 7, c = snow ? mo[i % 3]! : n(['#6f9156', '#92ab6f', '#a48fca'][i % 3]!); line(c, 0.26, -19.6 + o * 1.4, -15.6, a, -15.6 - h); dot(a, -15.6 - h, 0.42, 0.62, c); dot((a - 18.4) / 2, -15.6 - h * 0.6, 0.5, 0.26, c, 0.95, o * 4) }
    shape(n('#9a6b54'), [[-21.8, -13.6], [-22.6, -16.4, -21.6, -17.4], [-17.6, -17.4], [-16.6, -16.4, -17.4, -13.6]]); line(n('#c08e74'), 0.4, -21.4, -17, -17.8, -17)
    // AR: o incenso no incensário
    shape(n('#5c4a3e'), [[13.9, -13.7], [14.4, -15.6, 16.6, -15.6], [18.8, -15.6, 19.2, -13.7]]); for (const [a, l] of [[16.2, -0.7], [17, 0.9]] as const) { line(n('#a5674f'), 0.46, a, -15.4, a + l, -27.4); dot(a + l, -27.7, 0.42, 0.62, '#ff9a5a') }
    // ÁGUA: a taça de vidro com água e as conchas
    const cup = [[19.5, -24.2], [18.7, -19.2, 21.9, -18.1], [22.7, -18.1], [25.9, -19.2, 25.1, -24.2]]
    shape('rgba(228,240,252,.3)', cup); shape(n('#7fbad6'), [[19.25, -22], [19.1, -19, 21.9, -18.4], [22.7, -18.4], [25.5, -19, 25.35, -22]]); shape(n('#a9d8ea'), [[19.25, -22], [19.4, -20, 20.8, -19], [20.6, -20.6, 20.9, -22]]); dot(22.3, -22, 3.05, 0.62, n('#cdebf5')); dot(21.6, -22.05, 1.5, 0.22, '#ffffff', 0.7)
    x.strokeStyle = 'rgba(255,255,255,.62)'; x.lineWidth = 0.22 * k; path(cup); x.stroke(); x.beginPath(); x.ellipse(X(22.3), Y(-24.2), 2.8 * k, 0.55 * k, 0, 0, 7); x.stroke()
    shape('rgba(226,238,250,.62)', [[21.9, -18.2], [22.1, -16.6, 22, -14.9], [20.4, -14.4, 19.9, -13.8], [24.7, -13.8], [24.2, -14.4, 22.6, -14.9], [22.5, -16.6, 22.7, -18.2]]); dot(22.3, -17.1, 0.62, 0.52, 'rgba(240,247,255,.85)'); dot(22.3, -13.85, 2.5, 0.42, 'rgba(236,245,253,.7)')
    line('rgba(255,255,255,.95)', 0.34, 20.1, -23.5, 19.9, -21.2, 20.6, -19.5); line('rgba(255,255,255,.75)', 0.2, 24.7, -23.4, 24.7, -21.6); line('#ffffff', 0.18, 24.5, -25.4, 24.5, -23.8); line('#ffffff', 0.18, 23.7, -24.6, 25.3, -24.6)
    const shell = (a: number, b: number, z: number, c: string) => { const e = (q: number, R: number) => [a + Math.cos(q) * 2.7 * z * R, b - 0.3 * z + Math.sin(q) * 2.5 * z * R], pts: number[][] = [[a - 0.5 * z, b]]; for (let i = 0; i <= 6; i++) { const q = -2.95 + i * 0.46; pts.push(i ? [...e(q - 0.23, 1.13), ...e(q, 0.98)] : e(q, 0.98)) } pts.push([a + 0.5 * z, b]); shape(n(c), pts); for (let i = 1; i < 6; i++) line(n(mix(c, '#ffffff', 0.6)), 0.24 * z, a, b - 0.2 * z, ...e(-2.95 + i * 0.46, 0.9)); dot(a, b - 0.1 * z, 0.8 * z, 0.4 * z, n(mix(c, '#8a4f4a', 0.3))) }
    shell(26.9, -13.2, 0.95, '#eeb9a6')
    // velas de cera derretida (na chuva, em potes de vidro)
    for (const [a, h, w] of CANDLES) {
      shape(wax, [[a - w, -14], [a - w * 0.92, -14.2 - h], [a, -13.8 - h, a + w * 0.92, -14.2 - h], [a + w, -14]]); shape(n('#cdbfa6'), [[a + w * 0.3, -14], [a + w * 0.3, -14 - h], [a + w * 0.92, -14.2 - h], [a + w, -14]])
      for (let i = 0; i < 5; i++) { const o = (i / 4 - 0.5) * 1.9 * w, L = h * (0.18 + r() * 0.5); line(wax, 0.42, a + o, -14 - h, a + o * 1.06, -14 - h + L); dot(a + o * 1.06, -14 - h + L, 0.32, 0.42, wax) } dot(a, -13.9, w * 1.7, 0.5, wax); if (lit) { const g = x.createLinearGradient(0, base - (14 + h) * k, 0, base - 14 * k); g.addColorStop(0, 'rgba(255,190,110,.6)'); g.addColorStop(1, 'rgba(255,190,110,0)'); shape(g, [[a - w, -14], [a - w, -14.2 - h], [a + w, -14.2 - h], [a + w, -14]]) }
      line(n('#3a2d28'), 0.22, a, -14.2 - h, a, -15 - h)
      if (wet || snow) { x.globalAlpha = 0.28; shape('#dfeaf4', [[a - w - 1, -13.6], [a - w - 1, -19.6 - h], [a + w + 1, -19.6 - h], [a + w + 1, -13.6]]); x.globalAlpha = 0.8; line('#f3f8fd', 0.2, a - w - 1, -13.6, a - w - 1, -19.6 - h); line('#f3f8fd', 0.24, a - w - 1, -19.6 - h, a + w + 1, -19.6 - h); x.globalAlpha = 1 }
    }
    // no chão: oferendas da estação, cristais e velinhas
    const gift = snow || season === 'inverno' ? 'pinha' : season === 'outono' ? 'abobora' : 'flor'
    if (gift === 'abobora') for (const [a, z] of [[-17, 1.6], [-21.4, 1.1], [16.6, 1.25]] as const) { for (const d of [-1.3, 1.3, -0.6, 0.6, 0]) dot(a + d * z, 0.6 - 0.9 * z, 1.35 * z, 1.8 * z, n(Math.abs(d) > 1 ? '#8f4a26' : d ? '#ab5b2b' : '#c46d35')); line(n('#5b6b3a'), 0.6 * z, a, 0.4 - 2.5 * z, a + 0.6, 0.4 - 3.7 * z) }
    else if (gift === 'pinha') for (const [a, z] of [[-18, 1.3], [-21, 1], [17, 1.2]] as const) { for (let i = 0; i < 26; i++) { const t = r(); dot(a + (r() - 0.5) * 2.6 * z * (1 - t * 0.7), 1 - t * 4 * z, 0.5 * z, 0.32 * z, n(mix('#6b4a38', '#a5795a', r()))) } for (let i = 0; i < 3; i++) dot(a + 1.6 + i * 0.7, 0.6 - (i % 2) * 0.7, 0.45, 0.45, n('#b3344a')) }
    else for (const [a, z] of [[-21, 1], [21, 0.95]] as const) { const v = [[a - 2 * z, 1.4], [a - 2.8 * z, -2.2, a - 1.7 * z, -3.4], [a + 1.7 * z, -3.4], [a + 2.8 * z, -2.2, a + 2 * z, 1.4]]; shape(n('#8c6a58'), v); line(n('#b48f78'), 0.4, a - 1.2, -2.4, a - 1.5, 0); for (let i = 0; i < 16; i++) { const o = (r() - 0.5) * 7, h = 3 + r() * 5; line(mo[1]!, 0.25, a, -3, a + o, -3 - h); bloom(a + o, -3 - h, 1.5, n(pe[i % pe.length]!)) } }
    shell(25.6, 2, 1.5, '#f0c4b0'); shell(29.4, 2.6, 0.95, '#f4e2d2'); crystal(-26.6, 2, 1.2, 4.2, -0.4, '#d9e6ee'); crystal(-24.6, 2.2, 0.85, 2.8, 0.5, '#b39ce0')
    for (const [a, h] of FLOOR) { shape(wax, [[a - 0.9, 1.6], [a - 0.85, 1.4 - h], [a + 0.85, 1.4 - h], [a + 0.9, 1.6]]) }
    if (!snow) { mushroom(-30, 2.4, 1.2, '#a5452f') }
    for (let i = 0; i < 240; i++) { const a = -30 + r() * 60, h = 0.8 + r() * 2.6; if (Math.abs(a) < 8 && h > 2) continue; x.globalAlpha = 0.88; line(mo[Math.floor(r() * 3)]!, 0.28, a, 3, a + (r() - 0.5) * 1.8, 3 - h) }
    x.globalAlpha = 1
  }

  /** Onde a mata se abre: 0 no meio da clareira, 1 nas beiradas. */
  const openAt = (px: number) => { const m = W * (S!.narrow ? 0.52 : 0.46), v = Math.abs(px - m) / (px < m ? m : W - m); return smooth(S!.narrow ? 0.34 : 0.42, 0.98, v) }

  /** Tronco alto que some lá em cima: torto, com as raízes abertas no chão, a casca e a luz de um lado. */
  function trunk(x: Ctx, r: () => number, px: number, base: number, h: number, w: number, col: string, hi: string, deep: string, detail: boolean, side: number, arms = detail ? 4 : 3) {
    const u = U(), lean = (r() - 0.5) * w * 2.2, top = base - h, bend = (r() - 0.5) * w * 1.4
    const edge = (d: number, t: number) => { const flare = Math.pow(1 - t, 9) * 1.15 + Math.pow(1 - t, 2) * 0.16; return px + lean * t + bend * Math.sin(t * Math.PI) + d * w * 0.5 * (0.62 + flare) }
    x.beginPath(); x.moveTo(edge(-1, 0), base)
    for (let i = 1; i <= 24; i++) x.lineTo(edge(-1, i / 24), base - (h * i) / 24)
    for (let i = 24; i >= 0; i--) x.lineTo(edge(1, i / 24), base - (h * i) / 24)
    x.closePath(); x.fillStyle = col; x.fill()
    if (detail) {
      x.save(); x.clip()
      const g = x.createLinearGradient(px - w * 0.6, 0, px + w * 0.6, 0); g.addColorStop(side < 0 ? 0 : 1, rgba(hi, 0.75)); g.addColorStop(0.5, rgba(hi, 0)); g.addColorStop(side < 0 ? 1 : 0, rgba(deep, 0.75)); x.fillStyle = g; x.fillRect(px - w * 2.4, top, w * 4.8, h)
      for (let i = 0, m = Math.round((h / u) * (w / u) * 0.11); i < m; i++) {
        const t = r() ** 1.3, d = (r() * 2 - 1) * 0.96, y = base - h * t, L = (4 + r() * 13) * u, a = edge(d, t), b = edge(d, Math.min(1, t + L / h))
        x.globalAlpha = 0.5; x.strokeStyle = r() > 0.5 ? deep : hi; x.lineWidth = (0.35 + r() * 0.8) * u; x.beginPath(); x.moveTo(a, y); x.quadraticCurveTo((a + b) / 2 + (r() - 0.5) * 2 * u, y - L / 2, b, y - L); x.stroke()
      }
      x.restore(); x.globalAlpha = 1
    }
    // galhos finos, que sobem e se dividem
    x.strokeStyle = col; x.lineCap = 'round'
    const twig = (a: number, b: number, an: number, L: number, z: number, n: number) => { const ex = a + Math.cos(an) * L, ey = b + Math.sin(an) * L; x.lineWidth = Math.max(0.5, z); x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo((a + ex) / 2 + Math.sin(an) * L * 0.12, (b + ey) / 2 + L * 0.08, ex, ey); x.stroke(); if (n) for (const d of [-0.42, 0.36]) twig(ex, ey, an + d + (r() - 0.5) * 0.3, L * (0.55 + r() * 0.2), z * 0.55, n - 1) }
    for (let i = 0, m = arms; i < m; i++) { const t = 0.46 + ((i + r()) / m) * 0.42, d = i % 2 ? 1 : -1; twig(edge(d * 0.4, t), base - h * t, -Math.PI / 2 + d * (0.75 + r() * 0.45), w * (1.1 + r() * 0.9), w * 0.2, 2) }
    return (d: number, t: number) => [edge(d, t), base - h * t] as const
  }

  /** Tronco e galhos do carvalho: volume liso, com veios finos que acompanham a madeira. */
  function bark(x: Ctx, pts: number[], width: (t: number) => number, seed: number, base: string, cool: string, side: number, fire: [number, number, number], day: number) {
    const m = pts.length / 2 - 1, P = (j: number, d: number) => pts[clamp(j, 0, m) * 2 + d]!, r = seeded(seed * 97 + 5), u = U(), N = 72
    const at = (t: number) => { const q = Math.min(m - 1e-6, t * m), i = Math.floor(q), f = q - i, cr = (d: number) => { const a = P(i - 1, d), b = P(i, d), c = P(i + 1, d), e = P(i + 2, d); return 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - e) * f * f + (3 * b - a - 3 * c + e) * f ** 3) }; return [cr(0), cr(1)] as const }
    const ax = Array.from({ length: N + 1 }, (_, i) => { const t = i / N, [cx, cy] = at(t), p = at(Math.min(1, t + 0.01)), o = at(Math.max(0, t - 0.01)), L = Math.hypot(p[0] - o[0], p[1] - o[1]) || 1; return [cx, cy, -(p[1] - o[1]) / L, (p[0] - o[0]) / L, width(t) / 2] as const })
    const big = Math.max(...ax.map((q) => q[4])), pt = (i: number, d: number) => { const q = ax[i]!; return [q[0] + q[2] * d * q[4], q[1] + q[3] * d * q[4]] as const }
    // faixas ao comprido, do lado claro ao escuro
    const M = Math.max(6, Math.min(44, Math.round((big / u) * 1.6))), dark = mix(base, '#0b0a18', 0.5), lit = mix(mix(base, '#a9835f', 0.4 * day), cool, 0.34 - day * 0.16), warm = mix(base, '#ffab62', 0.5 * fire[2]), nx = ax[Math.round(N / 3)]![2] * side >= 0 ? 1 : -1
    for (let j = 0; j < M; j++) {
      const d0 = (j / M) * 2 - 1, d1 = Math.min(1, ((j + 1.3) / M) * 2 - 1), v = ((d0 + d1) / 2) * nx, tone = v > 0 ? mix(base, lit, Math.sin(Math.min(1, v * 1.25) * Math.PI) * 0.85) : mix(base, dark, Math.min(1, -v * 1.15))
      x.fillStyle = mix(tone, warm, smooth(0.45, 1, v) * 0.35); x.beginPath()
      for (let i = 0; i <= N; i++) { const [a, b] = pt(i, d0); if (i) x.lineTo(a, b); else x.moveTo(a, b) }
      for (let i = N; i >= 0; i--) { const [a, b] = pt(i, d1); x.lineTo(a, b) }
      x.closePath(); x.fill()
    }
    // veios: linhas longas e finas, com um fio de luz ao lado
    x.lineCap = 'round'
    for (let k = 0, q = Math.round(Math.min(64, big / u * 1.5)); k < q; k++) {
      const d = (r() * 2 - 1) * 0.92, i0 = Math.floor(r() * N * 0.8), i1 = Math.min(N, i0 + 6 + Math.floor(r() * N * 0.4)), w = r() * 6
      for (const [off, col, al] of [[0, mix(dark, '#07060f', 0.3), 0.34], [0.04, lit, 0.24]] as const) { x.strokeStyle = col; x.globalAlpha = al; x.lineWidth = Math.max(0.5, Math.min(1.3, big / u * 0.05)) * u; x.beginPath(); for (let i = i0; i <= i1; i++) { const [a, b] = pt(i, clamp(d + off * nx + Math.sin(i * 0.22 + w) * 0.035, -0.97, 0.97)); if (i > i0) x.lineTo(a, b); else x.moveTo(a, b) } x.stroke() }
    }
    x.globalAlpha = 1
  }

  /** Um pinheiro antigo: galhos que caem em camadas, com a ponta fina. */
  function fir(x: Ctx, r: () => number, px: number, base: number, h: number, w: number, tones: string[], side: number) {
    const rows = Math.max(12, Math.round(h / (5.4 * U())))
    x.fillStyle = tones[0]!; x.beginPath(); x.moveTo(px, base - h * 1.03); x.lineTo(px + w * 0.05, base); x.lineTo(px - w * 0.05, base); x.closePath(); x.fill()
    for (let i = rows; i >= 0; i--) {
      const t = i / rows, y = base - h * (1 - t * 0.94), L = w * 0.5 * (0.05 + Math.pow(t, 0.82)) * (0.82 + r() * 0.3), dr = h * 0.045 * (0.6 + t)
      for (const d of [-1, 1]) for (let j = 0; j < 3; j++) {
        const q = L * (1 - j * 0.27), v = clamp(0.22 + (d === side ? 0.42 : 0) + j * 0.12 + r() * 0.22), y0 = y - j * dr * 0.35
        x.fillStyle = tones[Math.min(3, Math.floor(v * 4))]!; x.beginPath(); x.moveTo(px - d * w * 0.02, y0 - dr * 0.75)
        x.quadraticCurveTo(px + d * q * 0.55, y0 - dr * 0.15, px + d * q, y0 + dr * (0.85 + r() * 0.35)); x.quadraticCurveTo(px + d * q * 0.62, y0 + dr * 0.62, px + d * q * 0.3, y0 + dr * 0.8); x.quadraticCurveTo(px + d * q * 0.2, y0 + dr * 0.35, px - d * w * 0.02, y0 + dr * 0.4); x.closePath(); x.fill()
      }
    }
  }
  /** A mata distante: pinheiros e copas redondas, mais altos nas beiradas e baixos no meio. */
  function treeline(x: Ctx, r: () => number, y: number, n: number, low: number, tall: number, tones: string[], size: number, free: (a: number, b: number) => boolean, lx: number) {
    const list = Array.from({ length: n }, (_, i) => { const px = ((i + r() * 0.9) / n) * W, o = openAt(px); return { px, o, h: H * (low + o * tall) * (0.72 + r() * 0.5), k: r() } }).sort((a, b) => b.h - a.h)
    for (const q of list) {
      if (!free(q.px, y - q.h)) q.h *= 0.55
      if (q.k > 0.34) fir(x, r, q.px, y + 4 * U(), q.h, q.h * (0.34 + r() * 0.1), tones, lx < q.px ? -1 : 1)
      else { const w = q.h * 0.34; x.fillStyle = tones[0]!; x.fillRect(q.px - w * 0.05, y - q.h * 0.5, w * 0.1, q.h * 0.52); for (const [a, b, c] of [[0, 0.62, 1], [-0.55, 0.48, 0.72], [0.55, 0.5, 0.74], [0, 0.4, 0.9]] as const) crown(x, r, q.px + a * w, y - q.h * b, w * c, w * c * 0.72, size, tones, lx, 1.5) }
    }
    for (let i = 0; i < n * 1.6; i++) crown(x, r, r() * W, y + 1 * U(), (12 + r() * 20) * U(), (5 + r() * 5) * U(), size, tones, lx, 1.4)
  }

  /** Copa: folhas miúdas em tufos, escuras embaixo e claras do lado da luz. */
  function crown(x: Ctx, r: () => number, cx: number, cy: number, rw: number, rh: number, size: number, tones: string[], lx: number, dense = 1) {
    const m = Math.round(((rw * rh) / (size * size)) * 1.5 * dense)
    for (let i = 0; i < m; i++) {
      const a = r() * 6.283, d = Math.sqrt(r()), ox = Math.cos(a) * d, oy = Math.sin(a) * d, v = clamp(i / m * 0.55 + (-oy * 0.28 + Math.sign(lx - cx) * ox * 0.24) + r() * 0.3)
      x.fillStyle = tones[Math.min(3, Math.floor(v * 4))]!; x.globalAlpha = 0.9
      x.beginPath(); x.ellipse(cx + ox * rw * (0.85 + r() * 0.3), cy + oy * rh * (0.85 + r() * 0.3), size * (0.5 + r() * 0.6), size * (0.28 + r() * 0.34), r() * 3.1, 0, 7); x.fill()
    }
    x.globalAlpha = 1
  }

  /** O caldeirão grande de ferro, no tripé de galhos, com a lenha acesa, ervas penduradas e os vidros de poção. */
  function cauldron(x: Ctx, cx: number, base: number, k: number, lit: boolean, night: number, snow: boolean, season: Season, light: string, air: string) {
    const { r, n, X, Y, shape, inside, dot, line, glow, limb, moss, mushroom, herbs, crystal } = kit(x, cx, base, k, night, air, 29)
    const mo = mossOf(season, snow).map(n), bark = n('#4d3b30'), hi = n(mix('#957658', light, 0.25)), iron = n('#26232c'), edge = n('#5d5866'), brew = n('#7f5bb0')
    dot(0, 1.4, 20, 2.4, '#0d1420', 0.4); glow(0, -3, lit ? 34 : 20, lit ? 0.55 : 0.28)
    // tripé de galhos e a corrente
    limb([-15, 1.4, -8, -16, 1.4, -37], 1.5, 0.8, bark, hi); limb([15.4, 1.6, 8, -16, -1.2, -37.6], 1.5, 0.8, bark, hi); limb([3.4, -1.4, 1.4, -18, 0.2, -38], 1.1, 0.7, n('#3b2d26'), bark)
    for (const q of [-32.6, -31.4, -33.8]) line(n('#b49a76'), 0.5, -2.2, q, 2.2, q + 0.7)
    for (let i = 0; i < 9; i++) dot(0, -31 + i * 1.55, i % 2 ? 0.28 : 0.5, 0.86, n('#6d6775'))
    herbs(-6.4, -21.6, '#a48fca', 4.4); herbs(7, -20.4, '#7f9a63', 4.8)
    // pedras da fogueira, lenha e fogo
    for (const [a, z] of [[-11.4, 1.7], [-8.2, 1.9], [8.4, 2], [11.8, 1.6]] as const) { dot(a, 0.4, z * 1.15, z * 0.8, n('#5c5652')); dot(a - 0.3, 0, z * 0.8, z * 0.5, n(mix('#958b80', light, 0.2))) }
    for (const [a, b, c, d] of [[-7.6, 0.4, 5.4, -2.6], [7.8, 0.6, -5, -2.8], [-4, 1.2, 4.6, 0.6]] as const) { line(bark, 1.7, a, b, c, d); line(hi, 0.5, a, b - 0.4, c, d - 0.4) }
    // a barriga do caldeirão
    const pot = [[-9.4, -16.6], [-14.6, -11, -9.2, -4.8], [-5, -1.8, 0, -1.8], [5, -1.8, 9.2, -4.8], [14.6, -11, 9.4, -16.6]]
    for (const a of [-6.2, 6.2]) line(iron, 1.5, a, -4.4, a * 1.22, -0.6)
    shape(iron, pot)
    inside(pot, () => { for (let i = 0; i < 90; i++) dot(-13 + r() * 26, -16 + r() * 15, 0.4 + r(), 0.25 + r() * 0.4, r() > 0.5 ? n('#3a3643') : n('#17151b'), 0.5); dot(-6.4, -10.6, 1.5, 4, edge, 0.5, 0.34); dot(-5.2, -11.6, 0.5, 2.6, n('#9a94a6'), 0.6, 0.34); const g = x.createLinearGradient(0, Y(-7), 0, Y(-1)); g.addColorStop(0, 'rgba(255,140,70,0)'); g.addColorStop(1, `rgba(255,140,70,${lit ? 0.6 : 0.36})`); x.fillStyle = g; x.fillRect(X(-14), Y(-7), 28 * k, 6 * k) })
    // três luas na barriga
    dot(0, -9.6, 1.7, 1.7, n('#c9bfe0'), 0.9); for (const d of [-1, 1]) { dot(d * 4, -9.6, 1.5, 1.5, n('#c9bfe0'), 0.9); dot(d * 3.3, -9.6, 1.4, 1.4, iron) }
    for (const d of [-1, 1]) { line(edge, 0.7, d * 10.6, -14.6, d * 12.6, -14, d * 12.2, -11.6) }
    dot(0, -16.8, 10.6, 2.3, edge); dot(0, -17, 9.5, 1.75, n('#141219')); dot(0, -16.7, 9.1, 1.5, brew); dot(-2, -17, 5, 0.6, n('#b794dc'), 0.8)
    // no chão: vidros de poção, cristal, cogumelos e musgo
    for (const [a, h, c] of [[-19.6, 4.6, '#8a5cc0'], [-17, 3.4, '#4f9a8a'], [19, 4, '#b04a74']] as const) { shape(n(mix(c, '#ffffff', 0.12)), [[a - 1.3, 1.4], [a - 1.7, 0.4 - h * 0.4, a - 0.5, 1 - h * 0.72], [a - 0.5, 1 - h], [a + 0.5, 1 - h], [a + 0.5, 1 - h * 0.72], [a + 1.7, 0.4 - h * 0.4, a + 1.3, 1.4]]); shape(n('#9a7a58'), [[a - 0.55, 1 - h], [a - 0.5, 0.1 - h], [a + 0.5, 0.1 - h], [a + 0.55, 1 - h]]); line('rgba(255,255,255,.6)', 0.24, a - 0.8, 0.6, a - 0.7, -0.8) }
    crystal(21.6, 1.8, 0.9, 4, 0.4, '#b39ce0')
    if (!snow) { mushroom(-23, 2, 1, '#8a7763'); mushroom(-24.6, 2.4, 0.7, '#8a7763') }
    moss(-13.6, 1.6, 2.6, 0.7, mo); moss(14.4, 1.7, 2.4, 0.7, mo)
    for (let i = 0; i < 150; i++) { const a = -27 + r() * 54, h = 0.7 + r() * 2.2; if (Math.abs(a) < 10) continue; x.globalAlpha = 0.85; line(mo[Math.floor(r() * 3)]!, 0.28, a, 3, a + (r() - 0.5) * 1.6, 3 - h) }
    x.globalAlpha = 1
  }

  /** onde cada coisa fica na clareira */
  const altarPos = () => { const u = U(); return S!.close ? { x: W * (S!.narrow ? 0.36 : 0.37), y: H * 0.9, k: Math.min(5 * u, W / 104) } : S!.narrow ? { x: W * 0.36, y: H * 0.735, k: Math.min(1.95 * u, W / 128) } : { x: W * 0.53, y: H * 0.865, k: 3.7 * u } }
  const potPos = () => { const u = U(), a = altarPos(); return S!.close ? { x: a.x + 51 * a.k, y: a.y + 0.6 * a.k, k: a.k * 0.96 } : S!.narrow ? { x: W * 0.77, y: H * 0.75, k: a.k * 0.98 } : { x: W * 0.725, y: H * 0.88, k: 3.35 * u } }

  function paint() {
    const s = S!, u = U(), hy = horizon(), c = sceneColors(s.hour, s.kind), n = c.stars, snow = s.kind === 'neve', wet = s.kind === 'chuva' || s.kind === 'temporal'
    const dull = wet || s.kind === 'nublado' || snow || s.kind === 'neblina'
    const [tc, tw] = TINT[s.season], day = 1 - n * 0.85
    const ground = (h: string) => { const v = mix(h, tc, tw * day * (dull ? 0.6 : 1)); return snow ? mix(v, mix('#eef3fa', '#5d6794', n), 0.62) : v }
    const at = place(), glow = at.sun ?? at.moon, clear = (a: number, b: number) => Math.hypot(a - glow.x, b - glow.y)
    let x: Ctx
    ;[sky, x] = make(W, H); let g = x.createLinearGradient(0, 0, 0, hy)
    g.addColorStop(0, c.top); g.addColorStop(0.5, c.mid); g.addColorStop(0.93, c.low); x.fillStyle = g; x.fillRect(0, 0, W, H)
    const warm = at.sun ? (s.hour < 7.6 || s.hour > 16.4 ? '#ffc48a' : '#fff6de') : '#cfd2ff'
    for (const [r, a] of [[W * 0.42, at.sun ? 0.42 : 0.16], [H * 0.42, at.sun ? 0.42 : 0.03]] as const) { g = x.createRadialGradient(glow.x, glow.y, 0, glow.x, glow.y, r); g.addColorStop(0, rgba(warm, a * (dull ? 0.35 : 1))); g.addColorStop(1, rgba(warm, 0)); x.fillStyle = g; x.fillRect(0, 0, W, H) }
    const haze = s.kind === 'neblina' ? 0.3 : dull ? 0.12 : 0, light = at.sun ? mix(warm, c.low, 0.35) : '#9b9bd6', air = mix(mix(c.low, c.mid, 0.4), n > 0.4 ? '#4a4f94' : '#a9cdb6', 0.3)
    // as folhas da estação, na cor da mata
    const wood = LEAF.verao.map((v, i) => mix(v, LEAF[s.season][i]!, s.season === 'verao' ? 0 : s.season === 'primavera' ? 0.2 : 0.7))
    const bare = s.season === 'inverno' ? 0.5 : 1
    const leaves = (t: number) => wood.map((v, i) => { const q = mix(snow && i > 1 ? '#e8eef6' : v, mix('#10203a', '#1d1a44', 0.5), n * (0.78 - i * 0.07) + (wet ? 0.24 : dull ? 0.12 : 0)); return mix(mix(q, '#0d1b1c', 0.22 * (1 - t) * 0), air, clamp([0.66, 0.44, 0.22, 0][t]! + haze)) })
    // a mata em quatro distâncias, cada vez mais perto e mais nítida
    ;[land, x] = make(W, H); const r = seeded(41)
    const floorY = [hy - H * 0.05, hy - H * 0.02, hy + H * 0.035, hy + H * 0.1]
    const layer = (x: Ctx, t: number) => {
      const many = [58, 30, 8, 6][t]! * (W / u / 1150) + (s.narrow ? [6, 4, 3, 2][t]! : 0), size = [2, 2.7, 3.8, 5][t]! * u, tones = leaves(t)
      const col = mix(ground(mix(c.near, n > 0.4 ? '#120f2a' : '#3d322b', [0.2, 0.35, 0.6, 0.8][t]!)), air, clamp([0.7, 0.48, 0.24, 0.04][t]! + haze)), hi = mix(col, light, 0.3), deep = mix(col, '#0a0c1a', 0.5)
      // moitas no pé da mata
      for (let i = 0; i < (t === 3 ? 0 : many * 1.4); i++) { const px = r() * W, o = openAt(px); crown(x, r, px, floorY[t]! - (2 + r() * 6) * u, (14 + r() * 26) * u * (0.6 + t * 0.16), (5 + r() * 9 + o * 10) * u * (0.6 + t * 0.12), size * 0.8, tones, glow.x, 0.8) }
      const at2: [number, number][] = []
      for (let i = 0; i < many; i++) {
        const px = ((i + r() * 0.9) / many) * W, o = openAt(px); if (o < [0, 0, 0.12, s.narrow ? 0.66 : 0.42][t]!) continue; if (t < 3 && (Math.abs(px - glow.x) < [44, 50, 58][t]! * u)) continue; if (r() > 0.2 + [0.7, 0.4, 0.05, -0.15][t]! + o) continue
        const w = [5, 9, 17, 30][t]! * u * (0.7 + r() * 0.6), h = H * (t < 2 ? 0.42 + o * 0.7 + r() * 0.2 : 1.1); if (t < 2 && clear(px, floorY[t]! - h) < 72 * u) continue
        const fy = floorY[t]! + r() * 5 * u; trunk(x, r, px, fy, h, w, col, hi, deep, t > 1, glow.x < px ? -1 : 1, t > 1 && s.narrow ? 0 : t > 1 ? 4 : 3); if (t === 3) { for (let j = 0; j < 150; j++) { const a = px + (r() * 2 - 1) * w * 1.15, h2 = (3 + r() * 8) * u; x.strokeStyle = tuft[Math.floor(r() * 3)]!; x.lineWidth = 1.1 * u; x.beginPath(); const gy = fy + (1 + r() * 9) * u; x.moveTo(a, gy); x.lineTo(a + (r() - 0.5) * 4 * u, gy - h2); x.stroke() } } at2.push([px, floorY[t]! - h])
      }
      // copas: fechadas dos lados, abertas no meio para o céu aparecer
      for (const [px, py] of at2) if (py > 0 && clear(px, py) > 66 * u) crown(x, r, px, py + 6 * u, (22 + r() * 18) * u, (20 + r() * 16) * u, size, tones, glow.x, 0.9 * bare)
      const step = [15, 18, 24, 34][t]! * u
      for (let px = -step; px < W + step; px += step) { const o = openAt(px); if (o < [0.12, 0.2, 0.36, 0.55][t]!) continue; const drop = H * o * [0.42, 0.36, 0.28, 0.16][t]!; for (let y = -6 * u; y < drop; y += step * 0.85) if (clear(px, y) > 62 * u) crown(x, r, px + (r() - 0.5) * step, y + (r() - 0.5) * step * 0.5, step * 0.95, step * 0.66, size, tones, glow.x, bare * 0.95) }
      if (t < 3) { g = x.createLinearGradient(0, floorY[t]! - H * 0.3, 0, floorY[t]! + H * 0.04); g.addColorStop(0, rgba(air, 0)); g.addColorStop(1, rgba(mix(air, light, 0.2), [0.5, 0.36, 0.03][t]! + haze * 0.6)); x.fillStyle = g; x.fillRect(0, floorY[t]! - H * 0.3, W, H * 0.34) }
    }
    // longe: duas fileiras de pinheiros e copas, sem troncos soltos
    { const free = (a: number, b: number) => clear(a, b) > 60 * u
      const far = (t: number) => leaves(t).map((v, i) => mix(mix(v, n > 0.4 ? '#141338' : '#1f5a44', 0.55), air, [0.34, 0.04][t]! + haze * 0.7 - i * 0.03))
      treeline(x, r, hy + H * 0.005, Math.round((s.narrow ? 17 : 52) * (s.narrow ? 1 : W / u / 1150)), 0.3, 0.3, far(0), 2.3 * u, free, glow.x)
      treeline(x, r, hy + H * 0.02, Math.round((s.narrow ? 11 : 34) * (s.narrow ? 1 : W / u / 1150)), 0.17, 0.52, far(1), 2.8 * u, free, glow.x) }
    // o chão da clareira
    ;[ground2, x] = make(W, H); const turf = ground(mix(c.near, '#2f5a34', 0.35 * day)), farTurf = mix(mix(turf, light, 0.16 * day), air, 0.1 + haze), nr = seeded(77)
    layer(x, 2)
    const al = altarPos(), pp = potPos(), top = (px: number) => hy + H * 0.012 + (fbm(px / (90 * u) + 4, 2.2, 3) - 0.5) * H * 0.05 - openAt(px) * H * 0.02
    x.beginPath(); x.moveTo(0, H); for (let px = 0; px <= W + 4; px += 4) x.lineTo(px, top(px)); x.lineTo(W, H); x.closePath()
    g = x.createLinearGradient(0, hy - H * 0.03, 0, H); g.addColorStop(0, farTurf); g.addColorStop(0.45, turf); g.addColorStop(1, mix(turf, '#0b1518', 0.45)); x.fillStyle = g; x.fill(); x.save(); x.clip()
    // luz na clareira
    { const lx = (al.x + pp.x) / 2, ly = al.y - 4 * u; x.save(); x.translate(lx, ly); x.scale(1, 0.2); g = x.createRadialGradient(0, 0, 0, 0, 0, W * 0.36); g.addColorStop(0, rgba(mix(turf, light, 0.55), dull ? 0.35 : 0.7)); g.addColorStop(1, rgba(turf, 0)); x.fillStyle = g; x.fillRect(-W, -W, W * 2, W * 2); x.restore() }
    const tuft = [mix(turf, '#0d1b1c', 0.35), mix(turf, light, 0.14), mix(turf, light, 0.32)]
    // caminho de pedras até o altar
    for (let i = 0; i < 15; i++) { const t = i / 14, py = H * 1.01 + (al.y + 3 * u - H * 1.01) * t, px = al.x - (1 - t) ** 1.6 * W * (s.narrow ? 0.1 : 0.13) + Math.sin(i * 2.1) * 9 * u * (1.2 - t), z = (1.25 - t * 0.6) * 12 * u; x.fillStyle = mix(turf, '#0a0f18', 0.55); x.beginPath(); x.ellipse(px, py + 1.4 * u, z, z * 0.3, 0, 0, 7); x.fill(); x.fillStyle = mix(mix(mix('#8d857b', air, 0.25), '#1a1838', n * 0.62), light, (i % 3) * 0.06); x.beginPath(); x.ellipse(px, py, z * 0.94, z * 0.26, (nr() - 0.5) * 0.1, 0, 7); x.fill() }
    for (let j = 0, m = Math.round((W / u) * 5.5); j < m; j++) { const px = nr() * W, y0 = top(px) + nr() ** 0.8 * (H - top(px)), p = 0.45 + ((y0 - hy) / (H - hy)) * 1.1, h = (2.4 + nr() * 5) * u * p; x.strokeStyle = tuft[Math.floor(nr() * 3)]!; x.lineWidth = 0.8 * u * p; x.globalAlpha = 0.6; x.beginPath(); x.moveTo(px, y0); x.lineTo(px + (nr() - 0.4) * 3 * u * p, y0 - h); x.stroke() }
    x.globalAlpha = 1; x.restore()
    layer(x, 3)
    // o carvalho antigo da beirada: a casca é pintada ponto a ponto, com a luz da Lua de um lado e o calor do fogo do outro
    ;[near, x] = make(W, H); const K = (s.narrow ? 1.9 : 2.9) * u, ox = s.close ? W * 1.0 : W * (s.narrow ? 1.03 : 0.95), oy = H * (s.narrow ? 0.79 : 0.93)
    { const e = kit(x, ox, oy, K, n, air, 61), mo = mossOf(s.season, snow).map((v) => mix(e.n(v), '#10131c', 0.3 + n * 0.2))
      const px = (v: number) => ox + v * K, py = (v: number) => oy + v * K, cool = at.sun ? mix(light, '#ffffff', 0.25) : '#8f93d6', base = mix(mix('#5a4331', air, 0.06), '#14122a', n * 0.62), fire: [number, number, number] = [pp.x, pp.y - 8 * pp.k, c.lit ? 1 : 0.12], sun = glow.x < ox ? -1 : 1
      const [back, bx] = make(W, H), limb = (d: Ctx, w0: number, w1: number, seed: number, ...p: number[]) => bark(d, p.map((v, i) => (i % 2 ? py(v) : px(v))), (t) => (w0 + (w1 - w0) * t) * K, seed, base, cool, sun, fire, day)
      // galhos grossos por trás, que se dividem
      limb(bx, 13, 0.6, 5, 0, -62, -9, -76, -24, -84, -41, -87, -60, -96); if (!s.narrow) limb(bx, 5.6, 0.5, 6, -26, -83, -36, -93, -41, -100, -44, -106); limb(bx, 4.6, 0.5, 7, -38, -86, -50, -84, -62, -86, -73, -83, -84, -85); limb(bx, 9, 1, 8, 4, -72, 14, -86, 30, -94)
      const twig = (a: number, b: number, an: number, L: number, z: number, d: number) => { const ex = a + Math.cos(an) * L, ey = b + Math.sin(an) * L; bx.strokeStyle = mix(base, '#0a0914', 0.25); bx.lineWidth = Math.max(0.6, z * K); bx.lineCap = 'round'; bx.beginPath(); bx.moveTo(px(a), py(b)); bx.quadraticCurveTo(px((a + ex) / 2 + e.r() * 2 - 1), py((b + ey) / 2 + e.r() * 2 - 1), px(ex), py(ey)); bx.stroke(); if (d) for (let i = 0; i < 2; i++) twig(ex, ey, an + (i ? 0.42 : -0.5) + (e.r() - 0.5) * 0.4, L * (0.6 + e.r() * 0.25), z * 0.58, d - 1) }
      for (const [a, b, an, L] of [[-44, -88, 2.5, 7], [-56, -85, 2.2, 6], [-66, -86, 2.7, 7], [-76, -84, 2.3, 6], [-84, -85, 3, 8], [-32, -86, 2.1, 6], [-58, -95, 3.3, 8]] as const) twig(a, b, an, L, 0.9, 3)
      // folhagem em camadas: miúda, escura no fundo e só um fio de luz por cima
      const leaf = leaves(3).map((v, i) => mix(v, '#0c0f1e', [0.62, 0.48, 0.32, 0.16][i]! * (0.45 + n * 0.55)))
      for (const [a, b, w, h] of [[-30, -97, 26, 9], [-60, -99, 20, 9], [-80, -92, 13, 6], [8, -96, 26, 11], [30, -86, 16, 10], [-50, -93, 12, 4], [-70, -85, 9, 3.4], [-16, -88, 10, 4]] as const) if (clear(px(a), py(b)) > (s.narrow ? 62 : 50) * u) crown(bx, e.r, px(a), py(b), w * K, h * K, 2.1 * u, leaf, glow.x, bare * 0.62)
      // hera que desce dos galhos
      if (!snow) for (const [a, b, L] of [[-36, -84, 17], [-47, -84, 11], [-61, -84, 15], [-20, -79, 12], [-74, -83, 9]] as const) { let q = a; for (let j = 0; j < L * 2.4; j++) { q += (e.r() - 0.5) * 0.35; const yy = b + j / 2.4; bx.globalAlpha = 0.9; bx.fillStyle = leaf[Math.min(3, Math.floor(e.r() * 3.2))]!; bx.beginPath(); bx.ellipse(px(q + (e.r() - 0.5) * 1.5), py(yy), 0.62 * K * (1 - j / L / 5), 0.36 * K, e.r() * 3, 0, 7); bx.fill() } } bx.globalAlpha = 1
      x.drawImage(back, 0, 0)
      // raízes que entram no chão e o tronco
      const g0 = x.createRadialGradient(px(-4), py(2), 0, px(-4), py(2), 46 * K); g0.addColorStop(0, 'rgba(6,6,16,.6)'); g0.addColorStop(1, 'rgba(6,6,16,0)'); x.save(); x.translate(0, py(2)); x.scale(1, 0.16); x.translate(0, -py(2)); x.fillStyle = g0; x.fillRect(px(-60), py(-60), 120 * K, 130 * K); x.restore()
      limb(x, 9, 1.6, 21, 6, -13, 14, -5, 25, -1, 40, 3.4); limb(x, 10, 1.4, 22, -8, -14, -15, -6, -25, -2.4, -34, 0.6, -47, 2.4)
      bark(x, [px(1), py(4), px(0.6), py(-14), px(2.4), py(-34), px(-1), py(-54), px(3.4), py(-76), px(1), py(-112), px(3), py(-150), px(2), py(-190)], (t) => (27 + 21 * Math.pow(1 - t, 12) - 7 * smooth(0, 0.34, t) + 7 * smooth(0.28, 0.44, t)) * K, 31, base, cool, sun, fire, day)
      limb(x, 8, 1.2, 23, -7, -9, -12, -2, -19, 1.6, -29, 4.6); limb(x, 7, 1.2, 24, 5, -8, 8, -1, 13, 2.4, 20, 5)
      // musgo rente ao chão e capim por cima das raízes
      for (const [a, b, w, h] of [[-13, -4, 6, 2.6], [-26, -0.6, 7, 1.2], [9, -4, 6, 2.6], [-38, 1.6, 5, 0.8], [2, -8, 5, 3]] as const) e.moss(a, b, w, h, mo)
      for (let i = 0; i < 260; i++) { const a = -54 + e.r() * 100, h = 1.2 + e.r() * 3.4; x.globalAlpha = 0.85; e.line(mix(tuft[Math.floor(e.r() * 3)]!, '#0a0f18', 0.25), 0.26, a, 5.4, a + (e.r() - 0.5) * 2, 5.4 - h) } x.globalAlpha = 1
    }
    cauldron(x, pp.x, pp.y, pp.k, c.lit, n, snow, s.season, light, air)
    altar(x, al.x, al.y, al.k, c.lit, n, snow, wet, s.season, light, air, (1 - Math.cos(2 * Math.PI * s.phase)) / 2)
    if (c.lit) { x.globalCompositeOperation = 'soft-light'; for (const [a, b, R, v] of [[al.x, al.y - 16 * al.k, 46 * al.k, 0.75], [pp.x, pp.y - 6 * pp.k, 38 * pp.k, 0.8]] as const) { g = x.createRadialGradient(a, b, 0, a, b, R); g.addColorStop(0, `rgba(255,206,140,${v})`); g.addColorStop(1, 'rgba(255,206,140,0)'); x.fillStyle = g; x.fillRect(a - R, b - R, 2 * R, 2 * R) } x.globalCompositeOperation = 'source-over' }
    // margem de cá: capim, flores e samambaias
    ;[fore, x] = make(W, H); const q = seeded(23), bank = (px: number) => shore() + H * 0.05 - smooth(W * 0.62, W, px) * H * 0.05 - smooth(W * 0.36, 0, px) * H * 0.06 + Math.sin(px / (60 * u)) * H * 0.006
    const soil = ground(mix(c.near, '#1c4a30', 0.25 * day)), blade = [mix(soil, '#0d1b1c', 0.35), mix(soil, light, 0.14), mix(soil, light, 0.32)]
    x.beginPath(); x.moveTo(0, H); for (let px = 0; px <= W; px += 4) x.lineTo(px, bank(px)); x.lineTo(W, H); x.fillStyle = mix(soil, '#0d1b1c', 0.25); x.fill()
    for (let j = 0; j < (W / u) * 5; j++) {
      const px = q() * W, y0 = bank(px) + q() * (H - bank(px)) + 3 * u, h = (4 + q() * 9) * u, lean = (q() - 0.4) * 6 * u
      x.strokeStyle = blade[Math.floor(q() * 3)]!; x.lineWidth = (0.5 + q() * 0.6) * u; x.globalAlpha = 0.8
      x.beginPath(); x.moveTo(px, y0); x.quadraticCurveTo(px + lean * 0.2, y0 - h * 0.6, px + lean, y0 - h); x.stroke()
    }
    x.globalAlpha = 1
    const blooms = snow ? 0 : { primavera: 0.32, verao: 0.14, outono: 0.05, inverno: 0 }[s.season] * (W / u), petals = s.season === 'outono' ? ['#d98a5a', '#b9593a'] : ['#f3b4d0', '#ffffff', '#c5a8ee', '#f08fae', '#a5b4f5']
    for (let j = 0; j < blooms; j++) {
      const px = q() * W, y = bank(px) + q() * (H - bank(px)) * 0.75 - 2 * u, k = (1 + q() * 1.1) * u, col = mix(petals[Math.floor(q() * petals.length)]!, '#1b1838', n * 0.62)
      x.strokeStyle = blade[1]!; x.lineWidth = 0.7 * u; x.beginPath(); x.moveTo(px, y); x.lineTo(px + u, y + 8 * u); x.stroke()
      x.fillStyle = col; for (let a = 0; a < 5; a++) { x.beginPath(); x.ellipse(px + Math.cos(a * 1.257) * k, y + Math.sin(a * 1.257) * k * 0.75, k * 0.78, k * 0.6, a * 1.257, 0, 7); x.fill() }
      x.fillStyle = mix('#f4d58d', '#1b1838', n * 0.5); x.beginPath(); x.arc(px, y, k * 0.42, 0, 7); x.fill()
    }
    for (const [f, m] of [[0.03, 1.1], [0.345, 0.9], [0.44, 0.65], [0.7, 1], [0.79, 1.35], [0.975, 1.2]] as const) {
      // samambaia: folhas em arco, com folíolos dos dois lados
      const a = W * f, b = bank(a) + 12 * u
      for (let j = 0; j < 9; j++) {
        const an = -Math.PI / 2 + (j - 4) * 0.27 + (q() - 0.5) * 0.12, L = (21 + q() * 9) * m * u, c0 = mix(blade[j % 3]!, snow ? '#e8eef6' : LEAF.verao[1]!, snow ? 0.4 : 0.25 * day)
        x.strokeStyle = c0; x.lineCap = 'round'
        for (let i = 1; i < 16; i++) { const t = i / 16, fx = a + Math.cos(an) * L * t, fy = b + Math.sin(an) * L * t + L * 0.42 * t * t, w = Math.sin(Math.PI * Math.min(1, t * 0.85 + 0.15)) * 4.3 * m * u; x.lineWidth = 0.62 * m * u; for (const d of [-1, 1]) { x.beginPath(); x.moveTo(fx, fy); x.lineTo(fx + Math.cos(an + d * 1.15) * w, fy + Math.sin(an + d * 1.15) * w + w * 0.25); x.stroke() } }
      }
    }
    if (!snow) for (const [f, m] of [[0.47, 1], [0.478, 0.7], [0.462, 0.55], [0.735, 1.1], [0.745, 0.75]] as const) {
      const a = W * f, b = bank(a) + 9 * u, m1 = m * 1.25 * u
      x.fillStyle = mix('#d8cbb6', '#17142f', n * 0.55); x.fillRect(a - 0.7 * m1, b - 5.5 * m1, 1.4 * m1, 6 * m1)
      g = x.createLinearGradient(a - 4 * m1, 0, a + 4 * m1, 0); g.addColorStop(0, mix('#b08a66', '#17142f', n * 0.6)); g.addColorStop(1, mix('#7a573f', '#17142f', n * 0.6)); x.fillStyle = g
      x.beginPath(); x.moveTo(a - 4 * m1, b - 5 * m1); x.quadraticCurveTo(a - 2.6 * m1, b - 8.6 * m1, a, b - 8.7 * m1); x.quadraticCurveTo(a + 2.6 * m1, b - 8.6 * m1, a + 4 * m1, b - 5 * m1); x.quadraticCurveTo(a, b - 4.2 * m1, a - 4 * m1, b - 5 * m1); x.fill()
    }
    // a moldura: o galho da frente, com lanternas e luas penduradas
    ;[tree, x] = make(W, H); { const e = kit(x, 0, 0, u, n, air, 17), z0 = seeded(12), bark = e.n('#2f2521'), hi = e.n(mix('#6b5342', light, 0.2)), tones = leaves(3).map((v) => mix(v, '#0a1020', 0.2))
      const L = s.narrow ? 0.55 : 1, wu = W / u
      const p1 = e.limb([-10, 26, wu * 0.08 * (2 - L), 13, wu * 0.17 * (2 - L), 17, wu * 0.27 * (2 - L), 5], 7 * L, 1.4, bark, hi)
      for (const [t, w, h] of [[0.08, 40, 16], [0.3, 36, 13], [0.5, 34, 13], [0.7, 30, 11], [0.9, 26, 9]] as const) { const [a, b] = p1(t); crown(x, z0, a * u, (b - 7) * u, w * L * u, h * L * u, 3.4 * u, tones, glow.x, bare) }
      for (const [t, len, kind] of [[0.36, 34, 'l'], [0.58, 12, 'm'], [0.8, 40, 'l']] as const) { const [a, b] = p1(t), y = b + len * L; e.line(e.n('#8a7455'), 0.5, a, b, a, y)
        if (kind === 'm') { e.herbs(a, y - 2, '#a48fca', 9); e.herbs(a + 5, y - 4, '#7f9a63', 7) }
        else { if (c.lit) e.glow(a, y + 6, 27, 0.55); e.shape(e.n('#2c2430'), [[a - 4, y + 2], [a, y - 1.6], [a + 4, y + 2]]); e.shape(e.n('#2c2430'), [[a - 3.3, y + 2], [a - 3.3, y + 11.6], [a + 3.3, y + 11.6], [a + 3.3, y + 2]]); e.shape(c.lit ? '#ffd88c' : '#dfe3d2', [[a - 2.3, y + 3], [a - 2.3, y + 10.6], [a + 2.3, y + 10.6], [a + 2.3, y + 3]]); e.line(e.n('#2c2430'), 0.5, a, y + 3, a, y + 10.6) } } }
    // nuvens com a cor da hora
    const heavy = dull && s.kind !== 'neve', base = mix(heavy ? (s.kind === 'temporal' ? '#4a5268' : '#8a95a8') : '#a9bcd6', c.low, heavy ? 0.12 : 0.36), under = mix(base, '#1a1840', n * 0.8), lite = mix(mix(heavy ? '#c3cbd8' : '#ffffff', warm, heavy ? 0.1 : 0.38), '#5a578f', n * 0.86)
    clouds = cloudShapes().map(({ shape, light: l }) => { const a = tint(shape, under); a.getContext('2d')!.drawImage(tint(l, lite), 0, 0); return a })
    if (moonKey !== s.phase) { moonImg = moonTexture(s.phase); moonKey = s.phase }
    const st = seeded(5); stars = Array.from({ length: 170 }, () => ({ x: st() * W, y: st() ** 1.25 * hy * 0.86, r: (0.35 + st() ** 5 * 1.25) * Math.max(1, u), p: st() * 6.28 }))
    ;[up, u2] = make(W, H)
  }

  function frame(ms: number) {
    const s = S; if (!s || !W) return
    const t = ms / 1000, u = U(), hy = horizon(), c = sceneColors(s.hour, s.kind), at = place()
    const wet = s.kind === 'chuva' || s.kind === 'temporal', snow = s.kind === 'neve', fog = s.kind === 'neblina', over = wet || snow || s.kind === 'nublado', storm = s.kind === 'temporal'
    const x = u2; x.globalAlpha = 1; x.drawImage(sky, 0, 0)
    if (c.stars > 0 && !over && !fog) {
      x.fillStyle = '#fff'
      for (const p of stars) { x.globalAlpha = c.stars * (0.45 + 0.4 * Math.sin(t * 0.9 + p.p)) * (s.kind === 'nuvens' ? 0.7 : 1); x.beginPath(); x.arc(p.x, p.y, p.r, 0, 7); x.fill() }
      const k = (t % 17) / 0.9
      if (k < 1) { const sx = W * 0.28 + k * W * 0.16, sy = H * 0.08 + k * H * 0.1, g = x.createLinearGradient(sx, sy, sx - 60 * u, sy - 24 * u); g.addColorStop(0, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.globalAlpha = Math.sin(k * Math.PI) * c.stars; x.strokeStyle = g; x.lineWidth = 1.3 * u; x.beginPath(); x.moveTo(sx, sy); x.lineTo(sx - 60 * u, sy - 24 * u); x.stroke() }
      x.globalAlpha = 1
    }
    const orb = over || fog ? 0.28 : 1
    if (at.sun) {
      const low = s.hour < 7.6 || s.hour > 16.4, r = (low ? 13 : 10) * u, g = x.createRadialGradient(at.sun.x, at.sun.y, r * 0.6, at.sun.x, at.sun.y, r * 5)
      g.addColorStop(0, `rgba(255,${low ? 214 : 250},${low ? 160 : 224},.75)`); g.addColorStop(0.25, `rgba(255,${low ? 190 : 244},${low ? 130 : 205},.24)`); g.addColorStop(1, 'rgba(255,220,170,0)')
      x.globalAlpha = orb * (0.94 + 0.06 * Math.sin(t * 0.6)); x.fillStyle = g; x.fillRect(at.sun.x - r * 6, at.sun.y - r * 6, r * 12, r * 12)
      if (!over) { x.fillStyle = low ? '#fff0d2' : '#fffdf4'; x.beginPath(); x.arc(at.sun.x, at.sun.y, r, 0, 7); x.fill() }
    }
    const mr = (at.sun ? 20 : s.narrow ? 23 : 25) * u, full = (1 - Math.cos(2 * Math.PI * s.phase)) / 2
    if (!at.sun) { const R = mr * 3.2, g = x.createRadialGradient(at.moon.x, at.moon.y, mr * 0.8, at.moon.x, at.moon.y, R); g.addColorStop(0, `rgba(226,228,255,${0.04 + full * 0.16})`); g.addColorStop(0.4, `rgba(226,228,255,${full * 0.045})`); g.addColorStop(1, 'rgba(226,228,255,0)'); x.globalAlpha = over ? 0.6 : 1; x.fillStyle = g; x.fillRect(at.moon.x - R, at.moon.y - R, R * 2, R * 2) }
    x.globalAlpha = 1
    if (!at.sun) x.drawImage(moonImg!, at.moon.x - mr, at.moon.y - mr, mr * 2, mr * 2)
    // nuvens
    const speed = storm ? 11 : 3.2
    const puff = (i: number, fx: number, y: number, w: number, a: number, v = 1) => { const cw = w * u, sp = W + cw, px = ((fx * sp + t * speed * v * u) % sp + sp) % sp - cw, img = clouds[i]!; x.globalAlpha = a; x.drawImage(img, px, y * H, cw, (cw * img.height) / img.width) }
    if (over || fog) {
      for (let i = 0, m = Math.ceil(W / (190 * u)) + 3; i < m; i++) { puff(3, i / m, -0.2 + (i % 2) * 0.05, 640, fog ? 0.35 : 0.95, 0.6); if (!fog) puff(3, (i + 0.5) / m, -0.06 + (i % 3) * 0.04, 520, storm ? 0.9 : 0.62, 1) }
      if (!fog) for (let i = 0; i < 4; i++) puff(i % 3, i * 0.27, 0.02 + (i % 2) * 0.09, 270, 0.5, 1.3)
    } else {
      const few = [[0, 0.1, 0.1, 190, 0.85], [2, 0.62, 0.05, 150, 0.75], [1, 0.38, 0.24, 110, 0.6]], some = [[0, 0.02, 0.03, 290, 0.95], [2, 0.3, 0.12, 230, 0.92], [1, 0.52, 0, 260, 0.95], [0, 0.74, 0.17, 200, 0.85], [2, 0.92, 0.04, 280, 0.95], [1, 0.14, 0.27, 130, 0.7], [2, 0.6, 0.29, 120, 0.65]]
      for (const [i, fx, y, w, a] of s.kind === 'nuvens' ? some : few) puff(i!, fx!, y!, w!, a! * (1 - c.stars * 0.45), 0.7 + w! / 400)
    }
    x.globalAlpha = 1
    // a Lua atravessa as nuvens, com um clarão em volta
    if (!at.sun && (over || fog)) { const R = mr * 3.4, g = x.createRadialGradient(at.moon.x, at.moon.y, 0, at.moon.x, at.moon.y, R); g.addColorStop(0, `rgba(236,238,255,${at.sun ? 0.42 : 0.12 + full * 0.22})`); g.addColorStop(1, 'rgba(236,238,255,0)'); x.fillStyle = g; x.fillRect(at.moon.x - R, at.moon.y - R, R * 2, R * 2); x.globalAlpha = 0.9; x.drawImage(moonImg!, at.moon.x - mr, at.moon.y - mr, mr * 2, mr * 2); x.globalAlpha = 1; for (let i = 0; i < 2; i++) puff(i, 0.2 + i * 0.5, 0.1 + i * 0.07, 200, 0.42, 1.5); x.globalAlpha = 1 }
    // relâmpago: clarão dentro da nuvem e um raio fino que se divide
    let flash = 0
    if (storm) {
      const cyc = Math.floor(t / 6.5), k = t % 6.5; flash = k < 0.09 ? 1 : k < 0.16 ? 0.25 : k < 0.26 ? 0.8 : k < 0.7 ? (0.7 - k) * 1.2 : 0
      if (flash > 0) {
        const r = seeded(cyc * 97 + 13), bx = W * (0.25 + r() * 0.5), g = x.createRadialGradient(bx, H * 0.14, 0, bx, H * 0.14, W * 0.3)
        g.addColorStop(0, `rgba(226,226,255,${flash * 0.75})`); g.addColorStop(1, 'rgba(200,205,255,0)'); x.fillStyle = g; x.fillRect(0, 0, W, hy)
        const bolt = (a: number, b: number, end: number, w: number, d: number) => { x.lineWidth = w; x.beginPath(); x.moveTo(a, b); const forks: number[][] = []; while (b < end) { a += (r() - 0.5) * 17 * u; b += (4 + r() * 8) * u; x.lineTo(a, b); if (d && r() > 0.8) forks.push([a, b]) } x.stroke(); for (const [fa, fb] of forks) bolt(fa!, fb!, fb! + (20 + r() * 26) * u, w * 0.5, d - 1) }
        x.strokeStyle = `rgba(240,238,255,${flash})`; x.shadowColor = '#c9c6ff'; x.shadowBlur = 12 * u; x.lineJoin = 'round'; bolt(bx, H * 0.16, hy * 0.84, 1.5 * u, 2); x.shadowBlur = 0
      }
    }
    // um bando de pássaros ao longe
    if (!over && !fog && at.sun) { const f = ((t / 48) % 1) * 1.3 - 0.15; x.strokeStyle = rgba(c.near, 0.55); x.lineWidth = 0.9 * u; for (let i = 0; i < 7; i++) { const bx = W * f - Math.abs(i - 3) * 9 * u, by = H * 0.27 + (i - 3) * 4.5 * u + Math.sin(t + i) * u, w = (1.4 + Math.sin(t * 5 + i * 1.3)) * 1.3 * u; x.beginPath(); x.moveTo(bx - 3.4 * u, by - w); x.quadraticCurveTo(bx - 1.2 * u, by - w * 0.6, bx, by); x.quadraticCurveTo(bx + 1.2 * u, by - w * 0.6, bx + 3.4 * u, by - w); x.stroke() } }
    x.drawImage(land, 0, 0)

    const o = out; o.globalAlpha = 1; o.drawImage(up, 0, 0)
    let g: CanvasGradient
    if (fog || wet || c.stars > 0.6) { const a = fog ? 0.75 : wet ? 0.3 : 0.07; for (let i = 0; i < 4; i++) { const w = W * 0.95, px = ((i * 0.31 * W + t * (3 + i) * u) % (W * 1.9)) - w; o.globalAlpha = a; o.drawImage(mist(c.low), px, hy - H * (0.2 - i * 0.05), w, H * 0.24) } o.globalAlpha = 1 }
    o.drawImage(ground2, 0, 0); o.drawImage(near, 0, 0)
    witchLife(o, t, c)
    { const w0 = storm ? 0.02 : wet ? 0.009 : 0.004, q = Math.sin(t * (storm ? 2 : 0.8)) * w0; o.save(); o.transform(1, q, 0, 1, 0, 0); o.drawImage(tree, 0, 0); o.restore() }
    o.drawImage(fore, 0, 0)
    // vinheta: as beiradas mais escuras, como numa fotografia
    g = o.createRadialGradient(W * 0.56, H * 0.5, H * 0.45, W * 0.56, H * 0.5, W * 0.62); g.addColorStop(0, 'rgba(8,6,22,0)'); g.addColorStop(1, `rgba(8,6,22,${c.lit ? 0.3 : 0.12})`); o.fillStyle = g; o.fillRect(0, 0, W, H)
    // folhas, pétalas ou vaga-lumes da estação
    const fr = seeded(61)
    if (!snow && (s.season === 'outono' || s.season === 'primavera')) {
      const cols = LEAF[s.season]
      for (let i = 0; i < 20; i++) { const sp = 0.045 + fr() * 0.04, k = (t * sp * (storm ? 2.4 : 1) + fr()) % 1, px = W * (1.02 - k * (0.35 + fr() * 0.7)), py = H * (0.22 + fr() * 0.2) + k * H * 0.62 + Math.sin(t * 1.4 + i) * 5 * u, z = (1.3 + fr() * 1.2) * u; o.globalAlpha = Math.min(1, Math.sin(k * Math.PI) * 2) * (1 - c.stars * 0.45); o.fillStyle = cols[1 + (i % 3)]!; o.beginPath(); o.ellipse(px, py, z * 1.5, z * Math.abs(Math.cos(t * 1.8 + i)) * 0.8 + 0.3, t * 0.8 + i, 0, 7); o.fill() }
      o.globalAlpha = 1
    }
    if (c.night && !over && !fog && !snow) for (let i = 0; i < 34; i++) { const a = fr() * W, b = H * (0.93 - fr() ** 1.4 * 0.5), px = a + Math.sin(t * 0.35 + i * 2) * 22 * u, py = b + Math.cos(t * 0.5 + i) * 8 * u, on = Math.max(0, Math.sin(t * 0.9 + i * 1.9)); g = o.createRadialGradient(px, py, 0, px, py, 5 * u); g.addColorStop(0, `rgba(255,240,170,${on})`); g.addColorStop(0.25, `rgba(255,226,130,${on * 0.4})`); g.addColorStop(1, 'rgba(255,226,130,0)'); o.fillStyle = g; o.fillRect(px - 5 * u, py - 5 * u, 10 * u, 10 * u) }
    // chuva: véu ao longe e três distâncias de gotas finas
    if (wet) {
      g = o.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(190,203,224,0)'); g.addColorStop(0.55, `rgba(190,203,224,${storm ? 0.16 : 0.13})`); g.addColorStop(1, 'rgba(190,203,224,.03)'); o.fillStyle = g; o.fillRect(0, 0, W, H)
      const lean = storm ? 0.3 : 0.09
      ;([[340, 7, 0.5, 0.28, 420], [190, 13, 0.7, 0.36, 620], [70, 22, 1, 0.4, 860]] as const).forEach(([m, len, w, a, v], d) => {
        const rr = seeded(d * 71 + 9); o.strokeStyle = `rgba(226,235,250,${a})`; o.lineWidth = w * u; o.beginPath()
        for (let i = 0, k = Math.round((m * W) / (900 * u)); i < k; i++) { const y = ((rr() * 340 + t * v * (0.9 + rr() * 0.2)) % 340) - 25, px = rr() * W * 1.2 - lean * y * u, L = len * (0.7 + rr() * 0.6); o.moveTo(px, y * u); o.lineTo(px - lean * L * u, (y + L) * u) }
        o.stroke()
      })
    }
    if (snow) for (let i = 0, rr = seeded(19), m = Math.round((170 * W) / (900 * u)); i < m; i++) { const d = rr() ** 2, y = ((rr() * 320 + t * (11 + d * 26)) % 320) - 10, px = rr() * W + Math.sin(t * 0.7 + i) * (4 + d * 9) * u, R = (0.6 + d * 2) * u; g = o.createRadialGradient(px, y * u, 0, px, y * u, R * 1.5); g.addColorStop(0, `rgba(255,255,255,${0.9 - d * 0.25})`); g.addColorStop(1, 'rgba(255,255,255,0)'); o.fillStyle = g; o.fillRect(px - R * 1.5, y * u - R * 1.5, R * 3, R * 3) }
    if (fog) { o.globalAlpha = 0.5; for (let i = 0; i < 3; i++) o.drawImage(mist(c.low), ((i * 0.6 * W + t * 6 * u) % (W * 2)) - W, H * (0.5 + i * 0.1), W * 1.1, H * 0.32); o.globalAlpha = 1 }
    if (flash > 0) { o.fillStyle = `rgba(214,214,255,${flash * 0.13})`; o.fillRect(0, 0, W, H) }
  }
  /** O que se mexe na clareira: as chamas, o caldeirão, a fumaça do incenso e o gato preto. */
  function witchLife(x: Ctx, t: number, c: ReturnType<typeof sceneColors>) {
    const pp = potPos(), { k } = pp, px = (v: number) => pp.x + v * k, py = (v: number) => pp.y + v * k
    // o fogo debaixo do caldeirão
    { const R = 24 * k, v = (c.lit ? 0.42 : 0.2) + 0.06 * Math.sin(t * 7) + 0.04 * Math.sin(t * 12.3), g = x.createRadialGradient(px(0), py(-2), 0, px(0), py(-2), R); g.addColorStop(0, `rgba(255,150,70,${v})`); g.addColorStop(1, 'rgba(255,140,60,0)'); x.fillStyle = g; x.fillRect(px(0) - R, py(-2) - R, R * 2, R * 2) }
    for (const [w0, h0, col] of [[1.9, 6.2, '#e8713c'], [1.35, 4.6, '#ffae55'], [0.75, 2.8, '#fff0c2']] as const) for (let i = 0; i < 7; i++) { const a = -7.8 + i * 2.6, f = 0.72 + 0.3 * Math.sin(t * 6.3 + i * 2.1) + 0.14 * Math.sin(t * 13 + i * 4), h = h0 * f * (1 - Math.abs(i - 3) * 0.1), dx = Math.sin(t * 3.4 + i) * 0.7; x.fillStyle = col; x.globalAlpha = 0.9; x.beginPath(); x.moveTo(px(a - w0), py(0.8)); x.bezierCurveTo(px(a - w0 * 1.1), py(-h * 0.4), px(a - w0 * 0.2 + dx), py(-h * 0.5), px(a + dx), py(-h)); x.bezierCurveTo(px(a + w0 * 0.4 + dx), py(-h * 0.5), px(a + w0 * 1.1), py(-h * 0.4), px(a + w0), py(0.8)); x.fill() }
    x.globalAlpha = 1
    // a poção borbulha, brilha e solta um vapor lilás com faíscas
    { const R = 17 * k, g = x.createRadialGradient(px(0), py(-17), 0, px(0), py(-17), R); g.addColorStop(0, `rgba(196,150,255,${(c.lit ? 0.5 : 0.24) + 0.06 * Math.sin(t * 1.9)})`); g.addColorStop(1, 'rgba(180,140,255,0)'); x.fillStyle = g; x.fillRect(px(0) - R, py(-17) - R, R * 2, R * 2) }
    for (let i = 0; i < 9; i++) { const life = (t * (0.35 + (i % 3) * 0.12) + i * 0.37) % 1, a = Math.sin(i * 2.4) * 7.4, z = (0.4 + (i % 3) * 0.35) * Math.sin(life * Math.PI); x.fillStyle = 'rgba(226,204,255,.85)'; x.beginPath(); x.ellipse(px(a), py(-16.9 - z * 0.6), z * k * 1.2, z * k, 0, 0, 7); x.fill() }
    for (let i = 0; i < 13; i++) { const q = (t / 8 + i / 13) % 1, a = px(Math.sin(q * 5 + i * 1.4 + t * 0.2) * (2 + q * 8)), b = py(-18 - q * 40), R = (3 + q * 11) * k, f = x.createRadialGradient(a, b, 0, a, b, R); f.addColorStop(0, `rgba(214,190,250,${Math.sin(q * Math.PI) * (c.lit ? 0.26 : 0.34)})`); f.addColorStop(1, 'rgba(214,190,250,0)'); x.fillStyle = f; x.fillRect(a - R, b - R, R * 2, R * 2) }
    for (let i = 0; i < 12; i++) { const q = (t / 5 + i * 0.137) % 1, a = px(Math.sin(i * 2.9 + q * 4) * (3 + q * 9)), b = py(-18 - q * 34), z = (0.9 - q * 0.5) * k * Math.abs(Math.sin(t * 3 + i)); x.globalAlpha = Math.sin(q * Math.PI); x.fillStyle = i % 2 ? '#f3e6ff' : '#ffe2c0'; x.beginPath(); x.arc(a, b, z * 0.42, 0, 7); x.fill() }
    x.globalAlpha = 1
    const al = altarPos(), ak = al.k, ax = (v: number) => al.x + v * ak, ay = (v: number) => al.y + v * ak
    const flame = (a: number, top: number, z: number, i: number) => {
      const f = 1 + 0.12 * Math.sin(t * 6.1 + i * 2) + 0.08 * Math.sin(t * 11.3 + i), dx = Math.sin(t * 2.7 + i) * 0.2, R = (c.lit ? 11 : 4.5) * z * ak, v = (c.lit ? 0.4 : 0.26) * f, g = x.createRadialGradient(ax(a), ay(top - 1), 0, ax(a), ay(top - 1), R)
      g.addColorStop(0, `rgba(255,200,110,${v})`); g.addColorStop(1, 'rgba(255,190,100,0)'); x.fillStyle = g; x.fillRect(ax(a) - R, ay(top - 1) - R, R * 2, R * 2)
      for (const [w, h, col] of [[0.72, 3.3, '#ffb95e'], [0.42, 2.1, '#fff0c2']] as const) { x.fillStyle = col; x.beginPath(); x.moveTo(ax(a), ay(top)); x.bezierCurveTo(ax(a - w * 1.5 * z), ay(top - 0.8 * z), ax(a - w * 0.5 * z + dx), ay(top - h * 0.7 * f * z), ax(a + dx * 1.6), ay(top - h * f * z)); x.bezierCurveTo(ax(a + w * 0.5 * z + dx), ay(top - h * 0.7 * f * z), ax(a + w * 1.5 * z), ay(top - 0.8 * z), ax(a), ay(top)); x.fill() }
    }
    CANDLES.forEach(([a, h], i) => { if (i < ALWAYS + (S!.practices ?? 0)) flame(a, -14.7 - h, 1, i) }); FLOOR.forEach(([a, h], i) => { if (i + CANDLES.length < ALWAYS + (S!.practices ?? 0)) flame(a, 1.1 - h, 0.8, i + 9) })
    // a fumaça do incenso sobe em fios
    x.lineCap = 'round'; for (const [p, q0, z, alpha, K, ox, oy] of [[15.5, -28, 1, 0.3, ak, al.x, al.y], [17.9, -28, 1, 0.26, ak, al.x, al.y]] as const) for (let i = 0; i < 26; i++) { const q = i / 26, at = (v: number) => ox + (p + Math.sin(v * 7 - t * 0.9 + p) * v * 3.4 * z + v * 2) * K; x.strokeStyle = `rgba(236,234,246,${(1 - q) * alpha})`; x.lineWidth = (0.35 + q * 1.8) * z * K; x.beginPath(); x.moveTo(at(q), oy + (q0 - q * 24) * K); x.lineTo(at(q + 0.04), oy + (q0 - 0.96 - q * 24) * K); x.stroke() }
    // o gato, sentado entre o altar e o caldeirão, olhando o fogo
    const f = mix('#1b1922', '#0c0a16', c.stars), g = S!.narrow ? -22.6 : S!.close ? -22.4 : -26.6, y = 3.4
    x.fillStyle = f; x.strokeStyle = f; x.lineWidth = 0.7 * k
    x.beginPath(); x.moveTo(px(g - 1.5), py(y)); x.quadraticCurveTo(px(g - 1.7), py(y - 3.4), px(g - 0.7), py(y - 4.6)); x.quadraticCurveTo(px(g + 1.8), py(y - 3.6), px(g + 1.9), py(y)); x.fill()
    x.beginPath(); x.ellipse(px(g - 0.7), py(y - 5.4), 1.2 * k, 1.1 * k, 0, 0, 7); x.fill()
    for (const d of [-1.3, -0.1]) { x.beginPath(); x.moveTo(px(g + d - 0.45), py(y - 5.9)); x.lineTo(px(g + d - 0.05), py(y - 7.4)); x.lineTo(px(g + d + 0.5), py(y - 6.2)); x.fill() }
    x.beginPath(); x.moveTo(px(g + 1.5), py(y - 0.4)); x.quadraticCurveTo(px(g + 4), py(y + 0.2), px(g + 4.2 + Math.sin(t * 0.9) * 0.6), py(y - 2.4)); x.stroke()
  }
  let mistImg: HTMLCanvasElement | null = null, mistColor = ''
  function mist(color: string) {
    if (mistImg && mistColor === color) return mistImg
    const [c, x] = make(260, 70), im = x.createImageData(260, 70), v = [1, 3, 5].map((i) => parseInt(mix(color, '#ffffff', 0.3).slice(i, i + 2), 16))
    for (let y = 0; y < 70; y++) for (let a = 0; a < 260; a++) { const i = (y * 260 + a) * 4; im.data.set([v[0]!, v[1]!, v[2]!, 235 * smooth(0.22, 0.8, fbm(a / 46, y / 15 + 40, 4)) * Math.sin((Math.PI * (y + 0.5)) / 70) * Math.sin((Math.PI * a) / 260) ** 0.7], i) }
    x.putImageData(im, 0, 0); mistColor = color
    return (mistImg = c)
  }
  let key = ''
  const repaint = () => { if (!S || !W) return; const k = [W, H, S.hour.toFixed(2), S.kind, S.phase, S.season, S.narrow, S.close].join(); if (k !== key) { key = k; paint() } }
  return {
    resize(w: number, h: number, dpr: number) { D = Math.min(dpr, 1.5); W = Math.round(w * D); H = Math.round(h * D); canvas.width = W; canvas.height = H; repaint() },
    set(s: SkyState) { S = s; repaint() },
    /** onde está o altar (em % da faixa), para ela poder tocar nele */
    altar() { if (!S || !W) return null; const a = altarPos(); return { left: ((a.x - 29 * a.k) / W) * 100, width: ((58 * a.k) / W) * 100, top: ((a.y - 37 * a.k) / H) * 100, height: ((41 * a.k) / H) * 100 } },
    frame,
  }
}
