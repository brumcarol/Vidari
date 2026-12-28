import type { SkyKind } from '@/domain/weather'
import { LOCALE } from '@/config/locale'
import { mix, moonPlace, sceneColors, sunPlace, type Season } from './sky-colors'

/**
 * O pintor da paisagem viva (28/12): tudo é pintado num canvas, em camadas, como num quadro.
 * As partes paradas (morros, árvores, cabana, margem) são pintadas uma vez por mudança de hora, tempo ou estação;
 * a cada quadro só se mexem nuvens, água, folhas, chuva, neve e estrelas.
 */
export interface SkyState { hour: number; kind: SkyKind | null; phase: number; season: Season; narrow: boolean; /** práticas espirituais feitas hoje: cada uma acende uma vela do altar */ practices?: number }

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
/** Serra: picos e vales em vez de ondas. */
const ridge = (x: number, y: number) => { let s = 0, a = 0.55, n = 0; for (let i = 0; i < 6; i++) { const v = 1 - Math.abs(noise(x, y) * 2 - 1); s += a * v * (i ? 1 : v); n += a; x = x * 2.1 + 5.3; y += 7.7; a *= 0.44 } return s / n }
const rocks = (x: number, y: number) => { let s = 0, a = 0.5; for (let i = 0; i < 4; i++) { s += a * (1 - Math.abs(noise(x, y) * 2 - 1)); x = x * 2.05 + 3.1; y = y * 2.05 + 8.3; a *= 0.46 } return s }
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
    const lit = smooth(-0.04, 0.3, nx * lx + nz * lz) * (0.86 + 0.14 * nz), i = (py * size + px) * 4
    im.data[i] = 255 * alb; im.data[i + 1] = 249 * alb; im.data[i + 2] = 234 * alb
    im.data[i + 3] = 255 * clamp((1 - Math.sqrt(d2)) * r + 0.5) * clamp(0.1 + lit)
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
    const s = S!, k = 1100 / W, [mid, span] = s.narrow ? [640, 90] : [550, 880], m = (p: { x: number; y: number }) => ({ x: s.narrow ? W * (0.76 + ((p.x - 640) / 90) * 0.3) : p.x / k, y: (p.y / 176) * H * 0.66 })
    const sun = sunPlace(s.hour, span, mid)
    const moon = m(moonPlace(s.hour, span, mid))
    // a Lua fica sempre acima da serra, para a fase aparecer
    return { sun: sun && m(sun), moon: { x: moon.x, y: Math.min(moon.y, H * 0.17) } }
  }

  /** Pinheiro: galhos caídos, um a um, com a luz de um lado e falhas naturais. */
  function pine(x: Ctx, r: () => number, px: number, base: number, h: number, dark: string, lit: string, snow: boolean, side = 1) {
    const u = U(), w = h * (0.17 + r() * 0.06), rows = Math.round(clamp(h / (2.1 * u), 7, 46)), tones = [mix(dark, '#0a1418', 0.3), dark, mix(dark, lit, 0.4), mix(dark, lit, 0.8)], lean = (r() - 0.5) * h * 0.03
    x.lineCap = 'round'; x.strokeStyle = tones[0]!; x.lineWidth = Math.max(0.5, h * 0.016)
    x.beginPath(); x.moveTo(px, base); x.lineTo(px + lean, base - h); x.stroke()
    const fan = h > 30 * u ? 7 : h > 16 * u ? 4 : 2
    for (let i = 0; i < rows; i++) {
      const t = (i + r() * 0.6) / rows, y = base - h + h * 0.93 * t, cx = px + lean * (1 - t), gap = r() > 0.9 ? 0.45 : 1
      for (const d of [-1, 1]) for (let j = 0; j < fan; j++) {
        const L = w * (0.06 + Math.pow(t, 0.85)) * (0.55 + r() * 0.6) * gap * (1 - (j / fan) * 0.55), sag = L * (0.3 + r() * 0.35), tone = clamp(Math.floor((d === side ? 1.5 : 0.4) + r() * 2.1), 0, 3)
        x.strokeStyle = snow && r() > 0.62 ? 'rgba(240,245,252,.85)' : tones[tone]!; x.lineWidth = Math.max(0.5, (h / rows) * (0.3 + r() * 0.42))
        x.beginPath(); x.moveTo(cx, y + j * 0.3 * u); x.quadraticCurveTo(cx + d * L * 0.6, y + sag * 0.35, cx + d * L, y + sag); x.stroke()
      }
    }
  }

  /** As pedras em círculo, antigas, na clareira ao lado. */
  function stones(x: Ctx, cx: number, base: number, k: number, light: string, night: number, snow: boolean, air: string) {
    const r = seeded(53)
    for (const [dx, h, w, up] of [[-21, 19, 5.5, 3], [-6, 23, 6, 3.6], [10, 21, 5.5, 3.4], [24, 18, 5.5, 2.8], [-33, 25, 8, 1], [35, 26, 8, 1], [-14, 11, 7.5, -1], [17, 12.5, 7.5, -1]] as const) {
      const X = cx + dx * k, Y = base - up * k, H1 = h * k, w1 = (w / 2) * k, lean = (r() - 0.5) * 2.4 * k, col = mix(mix('#77726b', air, 0.42), '#17142f', night * 0.6)
      x.save(); x.beginPath(); x.moveTo(X - w1, Y); x.quadraticCurveTo(X - w1 * 1.1 + lean, Y - H1 * 0.6, X - w1 * 0.55 + lean, Y - H1 * 0.97); x.quadraticCurveTo(X + lean, Y - H1 * 1.05, X + w1 * 0.7 + lean, Y - H1 * 0.9); x.quadraticCurveTo(X + w1 * 1.15 + lean * 0.6, Y - H1 * 0.4, X + w1, Y); x.closePath(); x.fillStyle = col; x.fill(); x.clip()
      for (let i = 0; i < 90; i++) { const a = r(), b = r(); x.globalAlpha = 0.28; x.fillStyle = b < 0.24 ? mix('#6d8455', '#17142f', night * 0.65) : a > 0.58 ? mix(col, light, 0.6) : mix(col, '#14162a', 0.55); x.beginPath(); x.ellipse(X - w1 * 1.2 + a * w1 * 2.6, Y - b * H1, (0.4 + r() * 1.1) * k, (0.3 + r() * 0.6) * k, r() * 3, 0, 7); x.fill() }
      if (snow) { x.globalAlpha = 0.9; x.fillStyle = '#eef3f8'; x.fillRect(X - w1 * 1.4, Y - H1 * 1.1, w1 * 3, H1 * 0.2) }
      x.restore(); x.globalAlpha = 1
      x.strokeStyle = mix(mix('#4a6a3e', air, 0.3), '#17142f', night * 0.65); x.lineWidth = 0.4 * k
      if (!snow) for (let i = 0; i < 16; i++) { const a = X + (r() - 0.5) * w * 2.2 * k; x.beginPath(); x.moveTo(a, Y + 0.8 * k); x.lineTo(a + (r() - 0.5) * 1.6 * k, Y - (1 + r() * 2.6) * k); x.stroke() }
    }
  }

  const mossOf = (season: Season, snow: boolean) => (snow ? ['#b9c6d6', '#dfe7f0', '#f7fafd'] : { primavera: ['#38592f', '#5b8543', '#8cb25c'], verao: ['#2f5230', '#4f7a3f', '#7fa552'], outono: ['#58512c', '#84743a', '#b08a48'], inverno: ['#3f5347', '#5e7362', '#879a86'] }[season])
  const petalsOf = (season: Season) => ({ primavera: ['#f0b3cf', '#ffffff', '#c9aef0', '#f7d5e4'], verao: ['#ffffff', '#c9aef0', '#f3b0a0', '#e9e4ff'], outono: ['#c4603a', '#d98a5a', '#8c3f4c'], inverno: ['#b3344a', '#e8ecf2', '#b3344a'] })[season]

  /** A cabana da bruxa: madeira torta e pedra, telhado vivo de musgo, varanda de galhos com ervas, o pentagrama na janela, o caldeirão e a vassoura. */
  function cabin(x: Ctx, cx: number, base: number, k: number, lit: boolean, night: number, snow: boolean, season: Season, light: string, air: string) {
    const { r, n, shape, inside, dot, line, glow, limb, moss, mushroom, bloom, herbs, pent } = kit(x, cx, base, k, night, air, 29)
    const mo = mossOf(season, snow).map(n), pe = petalsOf(season), bark = n('#4a382d'), barkHi = n(mix('#8b6d53', light, 0.2)), dark = n('#241a19'), glass = lit ? '#ffc672' : n('#73888c')
    if (lit) glow(4, -14, 66, 0.3)
    dot(12, 1.4, 62, 3.6, '#0d1420', 0.32)
    // chaminé torta, de pedra e barro
    const ch = [[33, -34], [31.5, -49], [33.5, -64], [41.5, -64.5], [42.5, -50], [44, -34]]
    shape(n('#4e4844'), ch); inside(ch, () => { for (let y = -33; y > -66; y -= 2.7) for (let a = 30 + r() * 2; a < 45; a += 3.4 + r()) { const c = ['#8a8178', '#6f6862', '#9c9184', '#7c6f62'][Math.floor(r() * 4)]!; dot(a, y, 1.9, 1.2, n(mix(c, '#1c1a2c', 0.4))); dot(a - 0.15, y - 0.2, 1.65, 0.95, n(c)) } })
    shape(n('#7d5a48'), [[34.4, -64], [35, -69.4], [40.4, -69.6], [41, -64.2]]); line(n('#a77b62'), 0.6, 34.8, -69.4, 40.6, -69.6); moss(33, -52, 1.6, 4, mo); moss(43, -39, 1.6, 3, mo)
    // paredes: de lado troncos deitados, de frente tábuas tortas, e pedra embaixo
    const side = [[14, 0], [56, 0], [57.5, -20], [15, -23]], front = [[-22, 0], [-26, -19], [-4.6, -58], [20.4, -19], [16, 0]]
    shape(n('#33261f'), side); inside(side, () => { for (let y = -1.5; y > -26; y -= 3.6) { const j = r() * 0.8; line(n(mix('#4a372b', '#1c1420', 0.35)), 3.6, 14, y - 0.3, 58, y + 0.8 - j); line(n(mix('#6b5040', '#3a2a22', r() * 0.5)), 2.5, 14, y - 0.7, 58, y + 0.4 - j); line(n('#94735a'), 0.4, 14, y - 1.7, 58, y - 0.6 - j); for (let i = 0; i < 16; i++) { const a = 15 + r() * 40, b = y - 1.6 + r() * 2.2; line(n('#33251f'), 0.16, a, b, a + 1.5 + r() * 4, b + 0.1) } } })
    shape(n('#3a2b23'), front); inside(front, () => { for (let a = -26; a < 20;) { const w = 2.2 + r() * 1.6, t = r(); shape(n(mix('#5a4334', t > 0.55 ? '#8a6a50' : '#3c2c25', 0.25 + r() * 0.45)), [[a, 2], [a + (r() - 0.5) * 1.6, -56], [a + w - 0.3, -56], [a + w - 0.35, 2]]); for (let j = 0; j < 9; j++) { const b = -r() * 52, o = r() * w; line(n(j % 3 ? '#33251e' : '#a08064'), 0.15, a + o, b, a + o + (r() - 0.5) * 0.7, b - 2 - r() * 6) } if (r() > 0.6) dot(a + w / 2, -8 - r() * 34, 0.45, 0.75, n('#2a1d19')); a += w } })
    const stone = (x0: number, x1: number, top: number) => { for (let row = 0; row < 3; row++) for (let a = x0 + r() * 2; a < x1; a += 3.6 + r() * 1.8) { const y = -1 - row * 2.7 - r() * 0.5; if (y < top + r() * 2) continue; const c = ['#8d857b', '#a0978b', '#756d66', '#8b8070'][Math.floor(r() * 4)]!; dot(a, y, 2.3 + r() * 0.5, 1.6, n(mix(c, '#1c1a2c', 0.45))); dot(a - 0.15, y - 0.25, 2 + r() * 0.4, 1.25, n(c)); dot(a - 0.7, y - 0.7, 0.8, 0.35, n(mix(c, light, 0.45)), 0.7) } }
    stone(-21, 17, -8); stone(17, 57, -6)
    // esteios de tronco nas quinas
    limb([-22.5, 1, -23.6, -10, -23, -22], 2.6, 2, bark, barkHi); limb([16.6, 1, 17.4, -9, 16.2, -22], 2.8, 2.2, bark, barkHi); limb([56.4, 1, 57.6, -10, 56.6, -20], 2.6, 2, bark, barkHi)
    // telhado vivo: uma colcha de musgo, capim e flores, afundada pelo tempo
    const roof = [[-6, -61], [4, -53, 18, -52], [32, -52.5, 43, -55.5], [52, -38, 65, -17], [63, -13.6, 59, -14.6], [40, -20, 21, -16.6], [12, -36, -6, -61]]
    shape(n(snow ? '#c3cfdd' : mix(mossOf(season, false)[0]!, '#2a221c', 0.45)), roof)
    inside(roof, () => {
      const at = (a: number, b: number) => [-6 + a * 48 + b * 24, -61 + Math.sin(a * 3.14) * 6.5 * (1 - b) + b * 45 - a * 0 + a * (1 - b) * 5] as const
      if (!snow) for (let i = 0; i < 260; i++) { const [a, b] = at(r(), r()); shape(n(mix('#5a4636', '#8b7158', r() * 0.6)), [[a, b], [a + 2.2, b - 0.2], [a + 3.6, b + 3], [a + 1.4, b + 3.4]]) }
      for (let i = 0; i < 2100; i++) { const q = r(), b = r(), m = fbm(q * 7 + 2, b * 5 + 9, 3); if (!snow && m < 0.4) continue; const [a, y] = at(q, b), hi = clamp((m - 0.4) * 3 + (r() - 0.5) * 0.8 + (1 - b) * 0.35); dot(a, y, 0.6 + r() * 0.9, 0.4 + r() * 0.5, mix(mo[clamp(Math.floor(hi * 3), 0, 2)]!, light, 0.08 * (1 - night)), 0.82, 0.9) }
      for (let i = 0; i < 420; i++) { const [a, y] = at(r(), r()), L = 1 + r() * 1.8; line(mo[Math.floor(r() * 3)]!, 0.2, a, y, a + (r() - 0.35) * 1.4, y - L) }
      if (!snow) for (let i = 0; i < 34; i++) { const [a, y] = at(r(), 0.08 + r() * 0.8); bloom(a, y, 0.75 + r() * 0.5, n(pe[i % pe.length]!)) }
    })
    if (!snow) { mushroom(24, -38, 1.25, '#a5452f'); mushroom(26.8, -36.4, 0.85, '#a5452f'); mushroom(47, -31, 1.05, '#b98a5c'); mushroom(33, -27, 0.8, '#b98a5c') }
    // o beiral de lado: musgo e raízes que escorrem
    for (let i = 0; i < 300; i++) { const t = r(), a = 21 + t * 42, y = -16.4 - Math.sin(t * 3.14) * 2.6 + t * 1.6; dot(a, y + r() * 1.4, 0.7 + r() * 0.5, 0.55, mo[Math.floor(r() * 3)]!, 0.9); if (r() > 0.82) line(mo[Math.floor(r() * 2)]!, 0.22, a, y + 1, a + (r() - 0.5), y + 2.4 + r() * 3.4) }
    x.globalAlpha = 0.34; shape('#120e1c', [[18, -15.6], [58, -13], [56, -9.6], [18, -12]]); x.globalAlpha = 1
    // a cumeeira da frente: dois galhos grossos que se cruzam na ponta, cobertos de musgo
    limb([-29.5, -14.5, -24, -24, -14, -41, -5, -57, -1, -67], 4.4, 1.5, bark, barkHi); limb([22.6, -14.6, 17.5, -26, 8, -41, -3.4, -57.4, -9, -65.5], 4.4, 1.5, bark, barkHi)
    for (let i = 0; i < 430; i++) { const t = r(), d = r() > 0.5, a = d ? -28.6 + t * 23 : 21.6 - t * 24, y = d ? -17 - t * 41.6 : -17.6 - t * 41, m = fbm(t * 9 + (d ? 0 : 5), 3, 2); if (m > 0.42) dot(a + (r() - 0.5) * 2.6, y - 1.2 + (r() - 0.5) * 1.6, 0.6 + r() * 0.6, 0.45 + r() * 0.3, mo[Math.floor(r() * 3)]!, 0.92) }
    // janela redonda com moldura de galhos trançados e o pentagrama
    dot(-3.4, -33, 7.4, 7.4, dark); dot(-3.4, -33, 5.8, 5.8, glass); if (lit) dot(-3.4, -33, 3.2, 3.2, '#ffe3ad', 0.7)
    pent(-3.4, -33, 5.8, dark, n('#6d523d'), 0.75)
    for (let j = 0; j < 3; j++) { const R = 6 + j * 0.62; for (let i = 0; i < 46; i++) { const a = (i / 46) * 6.283, q = (v: number) => R + Math.sin(v * 7 + j * 2.1) * 0.42; line(j === 1 ? barkHi : bark, 0.62, -3.4 + Math.cos(a) * q(a), -33 + Math.sin(a) * q(a), -3.4 + Math.cos(a + 0.15) * q(a + 0.15), -33 + Math.sin(a + 0.15) * q(a + 0.15)) } }
    moss(-9.4, -36.6, 1.6, 1.2, mo); moss(2.6, -28.4, 1.5, 1.1, mo); if (!snow) for (const [a, b] of [[-9.8, -37.4], [-8.4, -38.4], [3, -28.6]] as const) bloom(a, b, 1, n(pe[0]!))
    // porta torta, de tábuas, com guirlanda de ervas e ferragem
    const arch = (a: number, w: number, h: number, by: number, l = 0) => [[a - w, by], [a - w + l, by - h * 0.6], [a - w + l, by - h, a + l, by - h], [a + w + l, by - h, a + w, by - h * 0.55], [a + w, by]]
    shape(dark, arch(-4.4, 6.9, 19.6, 0, 0.5)); const door = arch(-4.4, 6, 18.4, 0, 0.5); shape(n('#5a3f2e'), door)
    inside(door, () => { for (let i = -11; i < 3; i += 2.4) { shape(n(mix('#5a3f2e', '#84614a', r() * 0.8)), [[i, 0], [i + 0.4, -20], [i + 2.4, -20], [i + 2.1, 0]]); for (let j = 0; j < 5; j++) { const b = -r() * 18; line(n('#38271e'), 0.14, i + r() * 2, b, i + r() * 2, b - 3) } } for (const y of [-4, -13.2]) { line(n('#241f22'), 0.8, -11, y, 0, y - 0.3); dot(0.2, y - 0.3, 0.8, 0.8, n('#241f22')) } })
    limb([-12.4, 0.6, -12.6, -9, -10.6, -16.6, -4, -20.6], 1.9, 1.5, bark, barkHi); limb([3.4, 0.6, 3.8, -9, 2.6, -16.4, -4, -20.4], 1.9, 1.5, bark, barkHi)
    dot(0.3, -8.2, 0.65, 0.65, n('#c3a36c'))
    for (let i = 0; i < 90; i++) { const a = r() * 6.28; dot(-4.3 + Math.cos(a) * (2.5 + r() * 0.7), -11 + Math.sin(a) * (2.5 + r() * 0.7), 0.42, 0.3, mo[Math.floor(r() * 3)]!, 0.95, a) } for (const a of [0.6, 1.4, 2.3]) bloom(-4.3 + Math.cos(a) * 2.7, -11 + Math.sin(a) * 2.7, 0.9, n(pe[1 % pe.length]!))
    // varal de ervas entre os esteios
    line(n('#8a7455'), 0.24, -22, -22.4, -12, -20.8, -4, -21.6, 6, -20.8, 16, -22.8)
    for (const [a, b, c, L] of [[-19.6, -22, '#8a9a6c', 5.2], [-16.4, -21.5, '#9a86b8', 6], [-13.4, -21, '#b98a6a', 4.4], [6.6, -21, '#9a86b8', 5.6], [9.8, -21.6, '#8a9a6c', 6.4], [13, -22.2, '#b0606a', 4.8]] as const) herbs(a, b, c, L)
    // janela de lado: grande, com venezianas, potes de poção e velas
    const win = arch(36, 9.4, 10.4, -5.4, -0.4); shape(dark, arch(36, 10.4, 11.8, -4.6, -0.4)); shape(glass, win)
    inside(win, () => { if (lit) glow(34, -8, 9, 0.7, '255,238,196'); for (const [a, w, h, c] of [[28.6, 1.1, 3.4, '#4f8a6e'], [31.4, 0.9, 2.6, '#8a5aa0'], [34, 1.2, 2.2, '#b5634c'], [39.6, 0.9, 3.8, '#5a78b0'], [42.4, 1.1, 2.8, '#4f8a6e']] as const) { shape(n(c), [[a - w, -5.4], [a - w, -5.4 - h * 0.7], [a - 0.35, -5.4 - h * 0.8], [a - 0.35, -5.4 - h], [a + 0.35, -5.4 - h], [a + 0.35, -5.4 - h * 0.8], [a + w, -5.4 - h * 0.7], [a + w, -5.4]]); line(n(mix(c, '#ffffff', 0.55)), 0.18, a - w * 0.55, -5.8, a - w * 0.55, -5.6 - h * 0.6); dot(a, -5.6 - h, 0.45, 0.35, n('#a07a56')) } shape(n('#efe6d4'), [[36.2, -5.4], [36.3, -8.6], [37.5, -8.6], [37.6, -5.4]]) })
    line(bark, 0.7, 35.8, -15.6, 36, -5.4); line(bark, 0.6, 26.8, -10.6, 45.2, -10.4)
    for (const [a, d] of [[24.4, -1], [47.6, 1]] as const) { const s = [[a - 2.4, -4.8], [a - 2.3 + d * 0.3, -14.6], [a + 2.2 + d * 0.3, -14.9], [a + 2.4, -4.8]]; shape(n('#4b5a4c'), s); inside(s, () => { for (let i = -2; i < 3; i += 1.5) line(n('#33403a'), 0.2, a + i, -4.8, a + i, -15) }); line(n('#6d7d69'), 0.6, a - 2.2, -7, a + 2.2, -7); line(n('#6d7d69'), 0.6, a - 2.2, -12.6, a + 2.2, -12.8); dot(a, -9.8, 0.8, 0.8, n('#2a3230')); dot(a + 0.4, -10, 0.7, 0.7, n('#4b5a4c')) }
    shape(bark, [[24.6, -4.8], [47.6, -4.6], [47.2, -2.8], [25, -3]]); for (let i = 0; i < 70; i++) dot(25.4 + r() * 21, -4.4 + (r() - 0.7) * 1.6, 0.6, 0.45, mo[Math.floor(r() * 3)]!, 0.92); if (!snow) for (let i = 0; i < 9; i++) bloom(26 + i * 2.4 + r(), -5.2 - r() * 0.8, 0.95, n(pe[i % pe.length]!))
    // hera
    for (let i = 0; i < 340; i++) { const t = r() ** 1.2; dot(17 + (r() + r() - 1) * (5 - t * 2.6), -t * 24, 0.55 + r() * 0.6, 0.45 + r() * 0.3, mo[Math.floor(r() * 3)]!, 0.92, r() * 3) }
    for (let i = 0; i < 150; i++) { const t = r(); dot(56.4 + (r() + r() - 1) * 3, -t * 17, 0.6 + r() * 0.5, 0.45, mo[Math.floor(r() * 3)]!, 0.9, r() * 3) }
    // lampião
    line(dark, 0.45, 6.2, -17.4, 9, -17.8, 9.2, -15.8); shape(dark, [[7.8, -15.8], [10.6, -15.8], [10.3, -11], [8.1, -11]]); dot(9.2, -13.4, 0.95, 1.7, lit ? '#ffe2a4' : n('#c9c4b0')); if (lit) glow(9.2, -13.4, 15, 0.5)
    // vassoura encostada
    line(n('#7a5b41'), 0.7, -15.2, -1, -17.4, -18.6); for (let i = 0; i < 34; i++) { const a = r() - 0.5; line(n(mix('#a5825a', '#6b4e36', r())), 0.26, -15.8, -6, -15 + a * 4.8, 0.4 - r() * 0.8) } line(n('#a4553f'), 0.6, -16.8, -5.8, -14.9, -5.9)
    // caldeirão no tripé, com brasa
    for (const [a, b] of [[63, 78], [77.6, 62.4], [70, 71.4]] as const) line(bark, 0.7, a, 1, (a + b) / 2 + 0.4, -14, b * 0.12 + 62.2, -16)
    line(dark, 0.25, 70.4, -14.6, 70.4, -8.6); if (lit) glow(70, -1, 16, 0.6)
    for (let i = 0; i < 7; i++) line(bark, 0.9, 66 + i * 1.2, 0.9 - (i % 2) * 0.7, 68.6 + i * 0.7, 0.4 - (i % 3) * 0.5); for (const [a, h] of [[68, 2.4], [69.8, 3.4], [71.8, 2.6]] as const) { shape('#e88a4a', [[a - 1, 0.2], [a - 0.9, -h * 0.6, a, -h], [a + 0.9, -h * 0.6, a + 1, 0.2]]); shape('#ffd58a', [[a - 0.5, 0.2], [a - 0.4, -h * 0.4, a, -h * 0.6], [a + 0.4, -h * 0.4, a + 0.5, 0.2]]) }
    const pot = [[64.9, -8.4], [63.4, -2.6, 70.2, -1.8], [77, -2.6, 75.5, -8.4]]; shape(n('#1f1c24'), pot); dot(70.2, -8.5, 5.5, 1.1, n('#36323c')); dot(70.2, -8.4, 4.6, 0.75, n('#4a6a52')); dot(67.4, -5.8, 0.6, 1.6, n('#5b5662'), 0.7, 0.3)
    // lenha e raízes no pé da casa
    for (let j = 0; j < 3; j++) for (let i = 0; i < 4 - j; i++) { const a = 48 + i * 2.7 + j * 1.35, b = -0.6 - j * 2.2; dot(a, b, 1.35, 1.25, n('#3b2b23')); dot(a, b, 1.08, 1, n('#b08a64')); dot(a, b, 0.55, 0.5, n('#93704f')) }
    if (!snow) { mushroom(-25.6, 1.6, 1.5, '#a5452f'); mushroom(-28, 2, 1, '#a5452f'); mushroom(60, 2, 1.2, '#b98a5c') }
    // pedras do caminho
    for (let i = 0; i < 8; i++) { dot(-4.4 - i * 0.7 + (r() - 0.5) * 1.6, 1.4 + i * 0.9, 3.4 + i * 0.28, 0.72, n('#4f4a48')); dot(-4.6 - i * 0.7, 1.2 + i * 0.9, 3 + i * 0.26, 0.55, n(['#9a9186', '#837a72'][i % 2]!)) }
    // capim alto, para a casa nascer do chão
    for (let i = 0; i < 560; i++) { const a = -30 + r() * 112; if (a > -11 && a < 2) continue; const h = 1.2 + r() * 3.6; x.globalAlpha = 0.88; line(mo[Math.floor(r() * 3)]!, 0.28, a, 1.8, a + (r() - 0.5) * 2, 1.8 - h) }
    x.globalAlpha = 1
    if (season === 'outono' && !snow) for (const [a, z] of [[25.4, 1.35], [29.6, 1], [32.6, 0.75]] as const) { for (const d of [-1.3, 1.3, -0.6, 0.6, 0]) dot(a + d * z, -0.8 * z, 1.35 * z, 1.8 * z, n(Math.abs(d) > 1 ? '#8f4a26' : d ? '#ab5b2b' : '#c46d35')); line(n('#5b6b3a'), 0.6 * z, a, -2.4 * z, a + 0.5, -3.6 * z) }
  }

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

  function paint() {
    const s = S!, u = U(), hy = horizon(), c = sceneColors(s.hour, s.kind), n = c.stars, snow = s.kind === 'neve', wet = s.kind === 'chuva' || s.kind === 'temporal'
    const dull = wet || s.kind === 'nublado' || snow || s.kind === 'neblina'
    const [tc, tw] = TINT[s.season], day = 1 - n * 0.85
    const ground = (h: string) => { const v = mix(h, tc, tw * day * (dull ? 0.6 : 1)); return snow ? mix(v, mix('#eef3fa', '#5d6794', n), 0.72) : v }
    const at = place(), glow = at.sun ?? at.moon
    // céu
    let x: Ctx
    ;[sky, x] = make(W, hy); let g = x.createLinearGradient(0, 0, 0, hy)
    g.addColorStop(0, c.top); g.addColorStop(0.5, c.mid); g.addColorStop(0.93, c.low); x.fillStyle = g; x.fillRect(0, 0, W, hy)
    const warm = at.sun ? (s.hour < 7.6 || s.hour > 16.4 ? '#ffc48a' : '#fff6de') : '#cfd2ff'
    for (const [r, a] of [[W * 0.42, at.sun ? 0.42 : 0.16], [H * 0.42, at.sun ? 0.55 : 0.05]] as const) { g = x.createRadialGradient(glow.x, glow.y, 0, glow.x, glow.y, r); g.addColorStop(0, rgba(warm, a * (dull ? 0.35 : 1))); g.addColorStop(1, rgba(warm, 0)); x.fillStyle = g; x.fillRect(0, 0, W, hy) }
    // morros: cinco planos, cada vez mais perto e menos encobertos pela névoa
    ;[land, x] = make(W, hy); const r = seeded(41)
    const haze = s.kind === 'neblina' ? 0.3 : dull ? 0.14 : 0
    const light = at.sun ? mix(warm, c.low, 0.35) : '#9b9bd6'
    for (let i = 0; i < 5; i++) {
      const t = i / 4, top = hy - H * [0.4, 0.29, 0.2, 0.12, 0.055][i]!, amp = H * [0.27, 0.19, 0.12, 0.08, 0.04][i]!, f = [2.6, 3.4, 4.2, 5, 6][i]! * (W / H / 3.4)
      const air = mix(c.low, c.mid, 0.34), col = mix(ground(mix(c.far, c.near, t)), air, clamp([0.5, 0.36, 0.2, 0.08, 0][i]! + haze))
      const yOf = (px: number) => top + (1 - (i < 2 ? ridge((px / W) * f + i * 13.7 + 0.6, 3.3) * 1.25 : fbm((px / W) * f + i * 13.7 + 2, 8.8, 5))) * amp
      x.beginPath(); x.moveTo(0, hy); for (let px = 0; px <= W; px += 1.5) x.lineTo(px, yOf(px)); x.lineTo(W, hy); x.closePath()
      g = x.createLinearGradient(0, top, 0, hy); g.addColorStop(0, col); g.addColorStop(1, mix(col, air, 0.5 * (1 - t * 0.7))); x.fillStyle = g; x.fill()
      if (i < 3) {
        // o relevo: cada pedaço da encosta clareia ou escurece conforme a direção da luz
        x.save(); x.clip()
        const q = 2, rw = Math.ceil(W / q), y0 = Math.floor(top), rh = Math.ceil((hy - y0) / q), [rc, rx] = make(rw, rh), im = rx.createImageData(rw, rh)
        const L = [1, 3, 5].map((k) => parseInt(light.slice(k, k + 2), 16)), K = [1, 3, 5].map((k) => parseInt(mix(col, '#15183a', 0.6).slice(k, k + 2), 16)), wh = mix('#ffffff', c.mid, 0.18 + n * 0.5), N = [1, 3, 5].map((k) => parseInt(wh.slice(k, k + 2), 16))
        const cold = snow || s.season === 'inverno', z = 1 / ((i === 0 ? 34 : 26) * u)
        const h2 = (a: number, b: number) => rocks((a * 0.86 + b * 0.5) * z + i * 9, (b * 0.8 - a * 0.42) * z * 0.9 + 40)
        for (let a = 0; a < rw; a++) {
          const px = a * q, yr = yOf(px), side = clamp((glow.x - px) / (W * 0.2), -1, 1), from = Math.max(0, Math.floor((yr - y0) / q) - 1), max = H * [0.2, 0.15, 0.08][i]!
          for (let b = from; b < rh; b++) {
            const py = y0 + b * q, dep = (py - yr) / max; if (dep > 1) break
            const e = (h2(px, py) - h2(px + side * 5 * u, py - 4 * u)) * 3.4, fade = (1 - dep) ** 1.3, id = (b * rw + a) * 4
            const white = cold && i < (snow ? 3 : 1) ? smooth(0.12, -0.12, dep - 0.5 * h2(px + 90, py * 1.4) + (snow ? -0.12 : 0.1)) : 0
            const C = white > 0.4 && e < 0.5 ? N : e > 0 ? L : K
            im.data[id] = C[0]!; im.data[id + 1] = C[1]!; im.data[id + 2] = C[2]!
            im.data[id + 3] = 255 * clamp(Math.max(white * (e < 0 ? 0.6 : 0.92), Math.min(1, Math.abs(e)) * fade * (e > 0 ? 0.5 : 0.42) * (dull ? 0.45 : 1)))
          }
        }
        rx.putImageData(im, 0, 0); x.drawImage(rc, 0, y0, rw * q, rh * q); x.restore()
      }
      if (i >= 2) {
        const many = Math.round((W / u) * [0, 0, 0.36, 0.2, 0.12][i]!), dark = mix(snow ? mix('#5f7488', '#1b2044', n) : ground(mix(c.near, '#123026', 0.45 * day)), c.low, [0, 0, 0.34, 0.17, 0.04][i]! + haze), lit = mix(dark, light, dull ? 0.1 : 0.2)
        for (let j = 0; j < many; j++) {
          const px = r() * W; if (noise(px / (40 * u), i * 5) < [0, 0, 0.3, 0.2, 0.3][i]!) continue
          if ((i === 4 && Math.abs(px - W * cabinAt()) < 62 * u) || (i === 4 && Math.abs(px - W * cabinAt() + 128 * u) < 52 * u)) continue
          pine(x, r, px, Math.min(hy, yOf(px) + (4 + r() * 8) * u), (i === 2 ? 13 : i === 3 ? 34 : 50) * u * (0.55 + r() * 0.75), dark, lit, snow && i > 2)
        }
        if (i < 4) { g = x.createLinearGradient(0, hy - H * 0.11, 0, hy); g.addColorStop(0, rgba(c.low, 0)); g.addColorStop(1, rgba(c.low, 0.34 + haze)); x.fillStyle = g; x.fillRect(0, hy - H * 0.11, W, H * 0.11) }
      }
    }
    const cx = W * cabinAt(), rr = seeded(8)
    x.fillStyle = ground(mix(c.near, c.hill, 0.35)); x.beginPath(); x.ellipse(cx - 30 * u, hy + 1 * u, 168 * u, 8 * u, 0, 0, 7); x.fill()
    const wood = (v: string) => (snow ? mix(v, mix('#5f7488', '#1b2044', n), 0.75) : v)
    const pd = wood(mix(ground(mix(c.near, '#123026', 0.5 * day)), c.low, haze)), pl = mix(pd, light, 0.24)
    for (const [dx, h] of [[-74, 78], [-52, 104], [-30, 88], [24, 92], [52, 112], [78, 84], [98, 62]] as const) pine(x, rr, cx + dx * u, hy - 1 * u, h * u, pd, pl, snow)
    for (const [dx, h] of [[-92, 46], [104, 40]] as const) pine(x, rr, cx + dx * u, hy, h * u, pd, pl, snow)
    // o chalé fica na margem de cá, perto, para dar para ver a casa e o altar (28/12)
    ;[near, x] = make(W, H); const k = cabK(), by = homeY(), nr = seeded(77), turf = ground(mix(c.near, '#1c4a30', 0.22 * day)), tuft = [mix(turf, '#0d1b1c', 0.3), mix(turf, light, 0.12), mix(turf, light, 0.28)]
    for (const [dx, h] of [[-56, 50], [-30, 66], [70, 58], [84, 44]] as const) pine(x, nr, cx + dx * k, by - 3 * k, h * k, pd, pl, snow)
    const rx = 150 * k, mid = cx - 22 * k, top = (px: number) => { const v = (px - mid) / rx; return Math.abs(v) >= 1 ? H : by + 0.5 * k + (1 - Math.sqrt(1 - v ** 4)) * 15 * k }
    g = x.createLinearGradient(0, by, 0, by + 20 * k); g.addColorStop(0, mix(turf, light, 0.1)); g.addColorStop(1, mix(turf, '#0d1b1c', 0.3)); x.fillStyle = g
    x.beginPath(); x.moveTo(mid - rx, H); for (let px = mid - rx; px <= mid + rx; px += 3) x.lineTo(px, top(px)); x.lineTo(mid + rx, H); x.fill()
    for (let j = 0; j < 2200; j++) { const px = mid + (nr() * 2 - 1) * rx * 0.99, y0 = top(px) + nr() * 17 * k + 1.2 * k, h = (1 + nr() * 2.2) * k; x.strokeStyle = tuft[Math.floor(nr() * 3)]!; x.lineWidth = 0.28 * k; x.globalAlpha = 0.75; x.beginPath(); x.moveTo(px, y0); x.lineTo(px + (nr() - 0.4) * 1.4 * k, y0 - h); x.stroke() }
    x.globalAlpha = 1
    ground2 = near; [near, x] = make(W, H)
    if (!s.narrow) stones(x, cx - 134 * k, by + 3.4 * k, 0.86 * k, light, n, snow, mix(c.low, c.near, 0.5))
    cabin(x, cx, by, k, c.lit, n, snow, s.season, light, mix(c.low, c.near, 0.5))
    const al = altarPos(); altar(x, al.x, al.y, al.k, c.lit, n, snow, wet, s.season, light, mix(c.low, c.near, 0.5), (1 - Math.cos(2 * Math.PI * s.phase)) / 2)
    // à noite, a luz das velas e das janelas alcança a pedra, a grama e o altar
    if (c.lit) { x.globalCompositeOperation = 'soft-light'; for (const [dx, dy, R, a] of [[-65, -14, 50, 0.75], [4, -10, 46, 0.7], [37, -8, 40, 0.65]] as const) { g = x.createRadialGradient(cx + dx * k, by + dy * k, 0, cx + dx * k, by + dy * k, R * k); g.addColorStop(0, `rgba(255,206,140,${a})`); g.addColorStop(1, 'rgba(255,206,140,0)'); x.fillStyle = g; x.fillRect(cx + (dx - R) * k, by + (dy - R) * k, 2 * R * k, 2 * R * k) } x.globalCompositeOperation = 'source-over' }
    // margem de cá: capim, flores e a árvore da estação
    ;[fore, x] = make(W, H); const q = seeded(23), bank = (px: number) => shore() + H * 0.035 - smooth(W * 0.55, W, px) * H * 0.075 - smooth(W * 0.3, 0, px) * H * 0.045 + Math.sin(px / (60 * u)) * H * 0.006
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
    // a árvore: galhos que se dividem e centenas de folhas, mais claras do lado da luz
    ;[tree, x] = make(W, H); const z = seeded(12), tx = cx + 50 * k, ty = by + 1 * k, tips: [number, number][] = [], bark = mix('#4e3a35', '#110f26', n * 0.75)
    const branch = (a: number, b: number, ang: number, len: number, w: number, d: number) => {
      const ex = a + Math.cos(ang) * len, ey = b + Math.sin(ang) * len
      x.strokeStyle = bark; x.lineCap = 'round'; x.lineWidth = w; x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo((a + ex) / 2 + (z() - 0.5) * len * 0.3, (b + ey) / 2, ex, ey); x.stroke()
      if (d < 4) tips.push([ex, ey]); if (!d) return
      for (let j = 0, m = z() > 0.55 ? 3 : 2; j < m; j++) branch(ex, ey, ang + (j - (m - 1) / 2) * (0.5 + z() * 0.26) + (z() - 0.5) * 0.2 + Math.sign(-Math.PI / 2 - ang) * 0.09, len * (0.7 + z() * 0.14), w * 0.66, d - 1)
    }
    branch(tx, ty, -Math.PI / 2 + 0.1, 44 * k / 3 * 1.2, 7.4 * k, 6)
    const bare = s.season === 'inverno', per = bare ? 0.35 : s.season === 'outono' ? 6 : 9
    const leaf = LEAF[s.season].map((v) => mix(snow ? mix(v, '#e8eef6', 0.5) : v, c.near, n * 0.72 + (wet ? 0.34 : dull ? 0.16 : 0)))
    for (let pass = 0; pass < 4; pass++) for (const [a, b] of tips) for (let j = 0; j < per / 2; j++) {
      if (bare && z() > 0.12) continue
      const ox = (z() + z() - 1) * 15 * u, oy = (z() + z() - 1) * 12 * u, tone = clamp(pass / 3 + ((glow.x < tx ? -ox : ox) - oy) / (60 * u) + (z() - 0.5) * 0.3)
      x.fillStyle = leaf[Math.round(tone * 3)]!; x.globalAlpha = 0.88
      x.beginPath(); x.ellipse(a + ox, b + oy - pass * u, (1.5 + z() * 1.5) * u, (0.9 + z() * 0.8) * u, z() * 3.1, 0, 7); x.fill()
    }
    x.globalAlpha = 1
    const hang = tips.filter(([a, b]) => b > ty - 128 * u && a < W - 8 * u).sort((a, b) => a[0] - b[0])
    for (const i of [0.06, 0.34, 0.62]) { const h = hang[Math.floor(hang.length * i)]; if (!h) continue; const [a, b0] = h, b = b0 + (15 + i * 20) * u; x.strokeStyle = bark; x.lineWidth = 0.7 * u; x.beginPath(); x.moveTo(a, b0); x.lineTo(a, b); x.stroke(); if (c.lit) { g = x.createRadialGradient(a, b + 5 * u, 0, a, b + 5 * u, 26 * u); g.addColorStop(0, 'rgba(255,196,110,.55)'); g.addColorStop(1, 'rgba(255,196,110,0)'); x.fillStyle = g; x.fillRect(a - 26 * u, b - 21 * u, 52 * u, 52 * u) } x.fillStyle = mix('#3a2f3a', '#120f22', n * 0.6); x.beginPath(); x.moveTo(a, b - 1.5 * u); x.lineTo(a + 3.6 * u, b + 2 * u); x.lineTo(a - 3.6 * u, b + 2 * u); x.fill(); x.fillRect(a - 3 * u, b + 1.6 * u, 6 * u, 8.4 * u); x.fillStyle = c.lit ? '#ffd88c' : '#cfd6cf'; x.fillRect(a - 2.1 * u, b + 2.8 * u, 4.2 * u, 5.8 * u) }
    // nuvens com a cor da hora
    const heavy = dull && s.kind !== 'neve', base = mix(heavy ? (s.kind === 'temporal' ? '#4a5268' : '#8a95a8') : '#a9bcd6', c.low, heavy ? 0.12 : 0.36), under = mix(base, '#1a1840', n * 0.8), lite = mix(mix(heavy ? '#c3cbd8' : '#ffffff', warm, heavy ? 0.1 : 0.38), '#5a578f', n * 0.86)
    clouds = cloudShapes().map(({ shape, light: l }) => { const a = tint(shape, under); a.getContext('2d')!.drawImage(tint(l, lite), 0, 0); return a })
    if (moonKey !== s.phase) { moonImg = moonTexture(s.phase); moonKey = s.phase }
    const st = seeded(5); stars = Array.from({ length: 170 }, () => ({ x: st() * W, y: st() ** 1.25 * hy * 0.86, r: (0.35 + st() ** 5 * 1.25) * Math.max(1, u), p: st() * 6.28 }))
    ;[up, u2] = make(W, hy)
  }
  /** o tamanho do chalé (cada unidade dele, em pontos da tela) e onde ele pisa */
  const cabK = () => (S!.narrow ? Math.min(1.9 * U(), W / 132) : 3 * U())
  const homeY = () => H * (S!.narrow ? 0.76 : 0.85)
  const cabinAt = () => (S!.narrow ? 0.56 : 0.645)
  /** o altar: mais perto que a casa, por isso maior */
  const altarPos = () => { const k = cabK(), cx = W * cabinAt(); return S!.narrow ? { x: cx - 45 * k, y: homeY() + 7 * k, k: k * 1.02 } : { x: cx - 65 * k, y: homeY() + 6 * k, k: k * 1.28 } }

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
      const low = s.hour < 7.6 || s.hour > 16.4, r = (low ? 17 : 14) * u, g = x.createRadialGradient(at.sun.x, at.sun.y, r * 0.5, at.sun.x, at.sun.y, r * 5.5)
      g.addColorStop(0, `rgba(255,${low ? 214 : 250},${low ? 160 : 224},.75)`); g.addColorStop(0.25, `rgba(255,${low ? 190 : 244},${low ? 130 : 205},.24)`); g.addColorStop(1, 'rgba(255,220,170,0)')
      x.globalAlpha = orb * (0.94 + 0.06 * Math.sin(t * 0.6)); x.fillStyle = g; x.fillRect(at.sun.x - r * 6, at.sun.y - r * 6, r * 12, r * 12)
      if (!over) { x.fillStyle = low ? '#fff0d2' : '#fffdf4'; x.beginPath(); x.arc(at.sun.x, at.sun.y, r, 0, 7); x.fill() }
    }
    const mr = (at.sun ? 11 : 25) * u, full = (1 - Math.cos(2 * Math.PI * s.phase)) / 2
    if (!at.sun) { const g = x.createRadialGradient(at.moon.x, at.moon.y, mr * 0.9, at.moon.x, at.moon.y, mr * 6); g.addColorStop(0, `rgba(226,228,255,${0.05 + full * 0.24})`); g.addColorStop(0.3, `rgba(226,228,255,${0.02 + full * 0.08})`); g.addColorStop(0.65, `rgba(226,228,255,${full * 0.02})`); g.addColorStop(1, 'rgba(226,228,255,0)'); x.globalAlpha = over ? 0.6 : 1; x.fillStyle = g; x.fillRect(at.moon.x - mr * 6, at.moon.y - mr * 6, mr * 12, mr * 12) }
    x.globalAlpha = (at.sun ? 0.42 : 1) * (over || fog ? 0.35 : 1)
    if (!(at.sun && (over || fog))) x.drawImage(moonImg!, at.moon.x - mr, at.moon.y - mr, mr * 2, mr * 2)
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
    if (fog || wet || s.season === 'inverno') { const a = fog ? 0.8 : wet ? 0.24 : 0.14; for (let i = 0; i < 4; i++) { const w = W * 0.95, px = ((i * 0.31 * W + t * (3 + i) * u) % (W * 1.9)) - w; x.globalAlpha = a; x.drawImage(mist(c.low), px, hy - H * (0.34 - i * 0.07), w, H * 0.3) } x.globalAlpha = 1 }

    // na tela: o que está em cima e o reflexo no lago, ondulando
    const o = out; o.globalAlpha = 1; o.drawImage(up, 0, 0)
    const lh = H - hy, step = Math.max(1.5, 1.3 * u), calm = wet || storm ? 1.7 : 1
    for (let y = 0; y < lh; y += step) { const k = y / lh, sy = hy - 1 - (y / 0.62) - step, dx = Math.sin(y * 0.55 / u + t * 1.7) * (0.5 + k * 3.4) * u * calm + Math.sin(y * 0.19 / u - t * 1.1) * k * 2.6 * u; if (sy < 0) break; o.drawImage(up, 0, sy, W, step / 0.62, dx - 6 * u, hy + y, W + 12 * u, step + 0.6) }
    let g = o.createLinearGradient(0, hy, 0, H); g.addColorStop(0, rgba(c.low, 0.12)); g.addColorStop(0.5, rgba(mix(c.top, c.near, 0.4), 0.3)); g.addColorStop(1, rgba(mix(c.top, '#0b1026', 0.35), 0.6)); o.fillStyle = g; o.fillRect(0, hy, W, lh)
    g = o.createLinearGradient(0, hy - 3 * u, 0, hy + 5 * u); g.addColorStop(0, rgba(c.low, 0)); g.addColorStop(0.5, rgba(mix(c.low, '#ffffff', 0.25 * (1 - c.stars)), 0.4)); g.addColorStop(1, rgba(c.low, 0)); o.fillStyle = g; o.fillRect(0, hy - 3 * u, W, 8 * u)
    // brilho do sol ou da Lua na água
    const lx = (at.sun ?? at.moon).x, gl = (over || fog ? 0.12 : at.sun ? 0.75 : 0.15 + full * 0.6), gr = seeded(3)
    o.fillStyle = at.sun ? (s.hour < 7.6 || s.hour > 16.4 ? '#ffe0b0' : '#ffffff') : '#e9e9ff'
    for (let i = 0; i < 70; i++) { const k = gr(), w = (2 + gr() * 9) * u * (0.5 + k), px = lx + (gr() - 0.5) * (18 + k * 62) * u, b = Math.sin(t * (1 + gr() * 1.6) + i * 2.4); if (b < 0) continue; o.globalAlpha = b * gl * 0.62; o.beginPath(); o.ellipse(px, hy + (0.03 + k * 0.94) * lh, w, 0.55 * u, 0, 0, 7); o.fill() }
    o.globalAlpha = 1
    if (wet) { const rr = seeded(31); for (let i = 0; i < 46; i++) { const px = rr() * W, k = rr(), life = (t * 0.9 + rr()) % 1, R = (1 + life * 7) * u * (0.5 + k * 0.8); o.strokeStyle = `rgba(228,236,250,${(1 - life) * 0.34})`; o.lineWidth = 0.6 * u; o.beginPath(); o.ellipse(px, hy + (0.06 + k * 0.7) * lh, R, R * 0.28, 0, 0, 7); o.stroke() } }
    // o chalé, a fumaça da chaminé e o que se mexe nele
    const cabX = W * cabinAt(), cabY = homeY(), ck = cabK(), chx = cabX + 37.8 * ck, chy = cabY - 70 * ck
    for (let i = 0; i < 12; i++) { const k = (t / 9 + i / 12) % 1, a = chx + k * k * 30 * u + Math.sin(k * 6 + i) * 3 * u, b = chy - k * 52 * u, R = (4 + k * 15) * u, f = o.createRadialGradient(a, b, 0, a, b, R); f.addColorStop(0, `rgba(235,235,245,${Math.sin(k * Math.PI) * 0.2})`); f.addColorStop(1, 'rgba(235,235,245,0)'); o.fillStyle = f; o.fillRect(a - R, b - R, R * 2, R * 2) }
    o.drawImage(ground2, 0, 0)
    { const w0 = storm ? 0.02 : wet ? 0.009 : 0.004, q = Math.sin(t * (storm ? 2 : 0.8)) * w0 + Math.sin(t * 1.7) * w0 * 0.4; o.save(); o.transform(1, 0, -q, 1, q * cabY, 0); o.drawImage(tree, 0, 0); o.restore() }
    o.drawImage(near, 0, 0); witchLife(o, t, cabX, cabY, c)
    o.drawImage(fore, 0, 0)
        
    // folhas, pétalas ou vaga-lumes da estação
    const fr = seeded(61)
    if (!snow && (s.season === 'outono' || s.season === 'primavera')) {
      const cols = LEAF[s.season]
      for (let i = 0; i < 20; i++) { const sp = 0.045 + fr() * 0.04, k = (t * sp * (storm ? 2.4 : 1) + fr()) % 1, px = W * (1.02 - k * (0.35 + fr() * 0.7)), py = H * (0.22 + fr() * 0.2) + k * H * 0.62 + Math.sin(t * 1.4 + i) * 5 * u, z = (1.3 + fr() * 1.2) * u; o.globalAlpha = Math.min(1, Math.sin(k * Math.PI) * 2) * (1 - c.stars * 0.45); o.fillStyle = cols[1 + (i % 3)]!; o.beginPath(); o.ellipse(px, py, z * 1.5, z * Math.abs(Math.cos(t * 1.8 + i)) * 0.8 + 0.3, t * 0.8 + i, 0, 7); o.fill() }
      o.globalAlpha = 1
    }
    if (c.night && !over && !fog && (s.season === 'verao' || s.season === 'primavera')) for (let i = 0; i < 16; i++) { const a = fr() * W, b = shore() - fr() * H * 0.1, px = a + Math.sin(t * 0.35 + i * 2) * 22 * u, py = b + Math.cos(t * 0.5 + i) * 8 * u, on = Math.max(0, Math.sin(t * 0.9 + i * 1.9)); g = o.createRadialGradient(px, py, 0, px, py, 5 * u); g.addColorStop(0, `rgba(255,240,170,${on})`); g.addColorStop(0.25, `rgba(255,226,130,${on * 0.4})`); g.addColorStop(1, 'rgba(255,226,130,0)'); o.fillStyle = g; o.fillRect(px - 5 * u, py - 5 * u, 10 * u, 10 * u) }
    // chuva: véu ao longe e três distâncias de gotas finas
    if (wet) {
      g = o.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(190,203,224,0)'); g.addColorStop(0.55, `rgba(190,203,224,${storm ? 0.16 : 0.13})`); g.addColorStop(1, 'rgba(190,203,224,.03)'); o.fillStyle = g; o.fillRect(0, 0, W, H)
      const lean = storm ? 0.3 : 0.09
      ;([[300, 7, 0.45, 0.2, 420], [150, 13, 0.6, 0.24, 620], [50, 21, 0.85, 0.24, 860]] as const).forEach(([m, len, w, a, v], d) => {
        const rr = seeded(d * 71 + 9); o.strokeStyle = `rgba(226,235,250,${a})`; o.lineWidth = w * u; o.beginPath()
        for (let i = 0, k = Math.round((m * W) / (900 * u)); i < k; i++) { const y = ((rr() * 340 + t * v * (0.9 + rr() * 0.2)) % 340) - 25, px = rr() * W * 1.2 - lean * y * u, L = len * (0.7 + rr() * 0.6); o.moveTo(px, y * u); o.lineTo(px - lean * L * u, (y + L) * u) }
        o.stroke()
      })
    }
    if (snow) for (let i = 0, rr = seeded(19), m = Math.round((170 * W) / (900 * u)); i < m; i++) { const d = rr() ** 2, y = ((rr() * 320 + t * (11 + d * 26)) % 320) - 10, px = rr() * W + Math.sin(t * 0.7 + i) * (4 + d * 9) * u, R = (0.6 + d * 2) * u; g = o.createRadialGradient(px, y * u, 0, px, y * u, R * 1.5); g.addColorStop(0, `rgba(255,255,255,${0.9 - d * 0.25})`); g.addColorStop(1, 'rgba(255,255,255,0)'); o.fillStyle = g; o.fillRect(px - R * 1.5, y * u - R * 1.5, R * 3, R * 3) }
    if (fog) { o.globalAlpha = 0.5; for (let i = 0; i < 3; i++) o.drawImage(mist(c.low), ((i * 0.6 * W + t * 6 * u) % (W * 2)) - W, H * (0.5 + i * 0.1), W * 1.1, H * 0.32); o.globalAlpha = 1 }
    if (flash > 0) { o.fillStyle = `rgba(214,214,255,${flash * 0.13})`; o.fillRect(0, 0, W, H) }
  }
  /** O que se mexe no chalé: a chama das velas, a fumaça fina do incenso, a luz das janelas e o gato preto. */
  function witchLife(x: Ctx, t: number, cx: number, cy: number, c: ReturnType<typeof sceneColors>) {
    const k = cabK(), px = (v: number) => cx + v * k, py = (v: number) => cy + v * k
    const glow = (a: number, b: number, R: number, v: number) => { const g = x.createRadialGradient(px(a), py(b), 0, px(a), py(b), R * k); g.addColorStop(0, `rgba(255,200,110,${v})`); g.addColorStop(1, 'rgba(255,190,100,0)'); x.fillStyle = g; x.fillRect(px(a - R), py(b - R), R * 2 * k, R * 2 * k) }
    if (c.lit) for (const [a, b, R] of [[-3.4, -33, 14], [36, -10, 16], [9.2, -13.4, 10], [70, -1, 13]] as const) glow(a, b, R, 0.26 + 0.06 * Math.sin(t * 1.7 + a) + 0.03 * Math.sin(t * 5.3 + b))
    const al = altarPos(), ak = al.k, ax = (v: number) => al.x + v * ak, ay = (v: number) => al.y + v * ak
    const flame = (a: number, top: number, z: number, i: number) => {
      const f = 1 + 0.12 * Math.sin(t * 6.1 + i * 2) + 0.08 * Math.sin(t * 11.3 + i), dx = Math.sin(t * 2.7 + i) * 0.2, R = (c.lit ? 11 : 4.5) * z * ak, v = (c.lit ? 0.4 : 0.26) * f, g = x.createRadialGradient(ax(a), ay(top - 1), 0, ax(a), ay(top - 1), R)
      g.addColorStop(0, `rgba(255,200,110,${v})`); g.addColorStop(1, 'rgba(255,190,100,0)'); x.fillStyle = g; x.fillRect(ax(a) - R, ay(top - 1) - R, R * 2, R * 2)
      for (const [w, h, col] of [[0.72, 3.3, '#ffb95e'], [0.42, 2.1, '#fff0c2']] as const) { x.fillStyle = col; x.beginPath(); x.moveTo(ax(a), ay(top)); x.bezierCurveTo(ax(a - w * 1.5 * z), ay(top - 0.8 * z), ax(a - w * 0.5 * z + dx), ay(top - h * 0.7 * f * z), ax(a + dx * 1.6), ay(top - h * f * z)); x.bezierCurveTo(ax(a + w * 0.5 * z + dx), ay(top - h * 0.7 * f * z), ax(a + w * 1.5 * z), ay(top - 0.8 * z), ax(a), ay(top)); x.fill() }
    }
    CANDLES.forEach(([a, h], i) => { if (i < ALWAYS + (S!.practices ?? 0)) flame(a, -14.7 - h, 1, i) }); FLOOR.forEach(([a, h], i) => { if (i + CANDLES.length < ALWAYS + (S!.practices ?? 0)) flame(a, 1.1 - h, 0.8, i + 9) })
    // a fumaça do incenso sobe em fios; a do caldeirão grande, mais larga
    x.lineCap = 'round'; for (const [p, q0, z, alpha, K, ox, oy] of [[15.5, -28, 1, 0.3, ak, al.x, al.y], [17.9, -28, 1, 0.26, ak, al.x, al.y], [69.4, -9, 1.7, 0.13, k, cx, cy], [71.4, -9, 1.9, 0.11, k, cx, cy]] as const) for (let i = 0; i < 26; i++) { const q = i / 26, at = (v: number) => ox + (p + Math.sin(v * 7 - t * 0.9 + p) * v * 3.4 * z + v * 2) * K; x.strokeStyle = `rgba(236,234,246,${(1 - q) * alpha})`; x.lineWidth = (0.35 + q * 1.8) * z * K; x.beginPath(); x.moveTo(at(q), oy + (q0 - q * 24) * K); x.lineTo(at(q + 0.04), oy + (q0 - 0.96 - q * 24) * K); x.stroke() }
    // o gato, sentado no degrau, olhando o lago
    const f = mix('#1b1922', '#0c0a16', c.stars), g = 11.4, y = 1.6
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
  const repaint = () => { if (!S || !W) return; const k = [W, H, S.hour.toFixed(2), S.kind, S.phase, S.season, S.narrow].join(); if (k !== key) { key = k; paint() } }
  return {
    resize(w: number, h: number, dpr: number) { D = Math.min(dpr, 1.5); W = Math.round(w * D); H = Math.round(h * D); canvas.width = W; canvas.height = H; repaint() },
    set(s: SkyState) { S = s; repaint() },
    /** onde está o altar (em % da faixa), para ela poder tocar nele */
    altar() { if (!S || !W) return null; const a = altarPos(); return { left: ((a.x - 29 * a.k) / W) * 100, width: ((58 * a.k) / W) * 100, top: ((a.y - 37 * a.k) / H) * 100, height: ((41 * a.k) / H) * 100 } },
    frame,
  }
}
