import type { SkyKind } from '@/domain/weather'
import { LOCALE } from '@/config/locale'
import { mix, moonPlace, sceneColors, sunPlace, type Season } from './sky-colors'

/**
 * O pintor da paisagem viva (28/12): tudo é pintado num canvas, em camadas, como num quadro.
 * As partes paradas (morros, árvores, cabana, margem) são pintadas uma vez por mudança de hora, tempo ou estação;
 * a cada quadro só se mexem nuvens, água, folhas, chuva, neve e estrelas.
 */
export interface SkyState { hour: number; kind: SkyKind | null; phase: number; season: Season; narrow: boolean }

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

export function createSky(canvas: HTMLCanvasElement) {
  const out = canvas.getContext('2d')!
  let W = 0, H = 0, D = 1, S: SkyState | null = null
  let sky: HTMLCanvasElement, land: HTMLCanvasElement, fore: HTMLCanvasElement, tree: HTMLCanvasElement, up: HTMLCanvasElement, u2: Ctx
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

  function pine(x: Ctx, r: () => number, px: number, base: number, h: number, dark: string, lit: string, snow: boolean) {
    const w = h * (0.23 + r() * 0.07), rows = Math.max(5, Math.round(h / (3.6 * U())))
    x.fillStyle = dark
    x.fillRect(px - h * 0.012, base - h * 0.2, h * 0.024, h * 0.2)
    for (let i = 0; i < rows; i++) {
      const t = i / rows, y = base - h + h * 0.94 * t, half = w * (0.1 + t * 0.95) * (0.8 + r() * 0.35), drop = (h / rows) * 1.9
      for (const [side, color] of [[-1, dark], [1, lit]] as const) {
        x.fillStyle = color
        x.beginPath(); x.moveTo(px, y - drop * 0.35)
        x.quadraticCurveTo(px + side * half * 0.45, y + drop * 0.45, px + side * half, y + drop * (0.75 + r() * 0.3))
        x.quadraticCurveTo(px + side * half * 0.4, y + drop * 0.8, px, y + drop * 0.95); x.fill()
      }
      if (snow) { x.fillStyle = 'rgba(255,255,255,.75)'; x.beginPath(); x.ellipse(px + half * 0.3, y + drop * 0.4, half * 0.5, drop * 0.14, 0.5, 0, 7); x.fill() }
    }
  }

  /** A cabana de madeira na outra margem, pequena, entre os pinheiros. */
  function cabin(x: Ctx, cx: number, base: number, k: number, lit: boolean, night: number, snow: boolean) {
    const p = (pts: number[][], fill: string | CanvasGradient) => { x.fillStyle = fill; x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(cx + a! * k, base + b! * k) : x.moveTo(cx + a! * k, base + b! * k))); x.closePath(); x.fill() }
    const n = (c: string) => mix(c, '#17142f', night * 0.72)
    p([[-13, 0], [13, 0], [13, -15], [0, -29], [-13, -15]], n('#7a523d'))
    p([[13, 0], [43, -1.5], [43, -15], [13, -15]], n('#5d3d30'))
    x.strokeStyle = rgba(n('#3b261f'), 0.55); x.lineWidth = 0.45 * k
    for (let i = 1; i < 6; i++) { x.beginPath(); x.moveTo(cx - 13 * k, base - i * 2.6 * k); x.lineTo(cx + 13 * k, base - i * 2.6 * k); x.lineTo(cx + 43 * k, base - (i * 2.45 + 1.1) * k); x.stroke() }
    p([[31, -27], [31, -40], [36, -40], [36, -24]], n('#8a7f7c'))
    const roof = snow ? '#eef3f8' : n('#4a3b45'), roof2 = snow ? '#cfd9e4' : n('#362b36')
    p([[0, -32], [32, -31], [47, -13.5], [15.5, -13.5]], roof)
    p([[0, -32], [-17, -13.2], [-14.6, -12], [0, -28.4], [14, -12.4], [16, -13.6]], roof2)
    p([[-16, 0], [47, -1.4], [47, 0.8], [-16, 2.2]], n('#4b352b'))
    const glass = lit ? '#ffc977' : n('#a9bccb')
    if (lit) { const g = x.createRadialGradient(cx + 8 * k, base - 8 * k, 0, cx + 8 * k, base - 8 * k, 46 * k); g.addColorStop(0, 'rgba(255,190,105,.42)'); g.addColorStop(1, 'rgba(255,190,105,0)'); x.fillStyle = g; x.fillRect(cx - 50 * k, base - 56 * k, 120 * k, 100 * k) }
    p([[-9.5, -11.5], [-3.5, -11.5], [-3.5, -5], [-9.5, -5]], glass); p([[-2.6, -23], [2.6, -23], [2.6, -18], [-2.6, -18]], glass)
    p([[18.5, -10.8], [26, -11], [26, -5], [18.5, -4.8]], glass); p([[31, -11.1], [38.5, -11.3], [38.5, -5.4], [31, -5.2]], glass)
    p([[1.5, 0], [1.5, -11], [8, -11], [8, 0]], n('#3a251f'))
    x.strokeStyle = n('#3a251f'); x.lineWidth = 0.6 * k
    for (const [a, b, c, d] of [[-6.5, -11.5, -6.5, -5], [-9.5, -8.2, -3.5, -8.2], [22.2, -11, 22.2, -5], [34.7, -11, 34.7, -5]] as const) { x.beginPath(); x.moveTo(cx + a * k, base + b * k); x.lineTo(cx + c * k, base + d * k); x.stroke() }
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
        const many = Math.round((W / u) * [0, 0, 0.36, 0.26, 0.15][i]!), dark = mix(snow ? mix('#5f7488', '#1b2044', n) : ground(mix(c.near, '#123026', 0.45 * day)), c.low, [0, 0, 0.34, 0.17, 0.04][i]! + haze), lit = mix(dark, light, dull ? 0.1 : 0.2)
        for (let j = 0; j < many; j++) {
          const px = r() * W; if (noise(px / (40 * u), i * 5) < [0, 0, 0.38, 0.4, 0.42][i]!) continue
          if (i === 4 && Math.abs(px - W * cabinAt()) < 34 * u) continue
          pine(x, r, px, Math.min(hy, yOf(px) + (4 + r() * 8) * u), (i === 2 ? 9 : i === 3 ? 17 : 27) * u * (0.7 + r() * 0.65), dark, lit, snow && i > 2)
        }
        if (i < 4) { g = x.createLinearGradient(0, hy - H * 0.11, 0, hy); g.addColorStop(0, rgba(c.low, 0)); g.addColorStop(1, rgba(c.low, 0.34 + haze)); x.fillStyle = g; x.fillRect(0, hy - H * 0.11, W, H * 0.11) }
      }
    }
    const cx = W * cabinAt(), rr = seeded(8)
    x.fillStyle = ground(mix(c.near, c.hill, 0.35)); x.beginPath(); x.ellipse(cx + 8 * u, hy + 1 * u, 74 * u, 7 * u, 0, 0, 7); x.fill()
    const wood = (v: string) => (snow ? mix(v, mix('#5f7488', '#1b2044', n), 0.75) : v)
    const pd = wood(mix(ground(mix(c.near, '#123026', 0.5 * day)), c.low, haze)), pl = mix(pd, light, 0.24)
    for (const [dx, h] of [[-42, 40], [-29, 55], [-19, 36], [46, 50], [58, 38]] as const) pine(x, rr, cx + dx * u, hy - 1 * u, h * u, pd, pl, snow)
    cabin(x, cx, hy - 3 * u, 0.86 * u, c.lit, n, snow)
    for (const [dx, h] of [[-52, 26], [70, 25]] as const) pine(x, rr, cx + dx * u, hy, h * u, pd, pl, snow)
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
    // a árvore: galhos que se dividem e centenas de folhas, mais claras do lado da luz
    ;[tree, x] = make(W, H); const z = seeded(12), tx = W * (s.narrow ? 0.95 : 0.93), ty = bank(tx) + 4 * u, tips: [number, number][] = [], bark = mix('#4e3a35', '#110f26', n * 0.75)
    const branch = (a: number, b: number, ang: number, len: number, w: number, d: number) => {
      const ex = a + Math.cos(ang) * len, ey = b + Math.sin(ang) * len
      x.strokeStyle = bark; x.lineCap = 'round'; x.lineWidth = w; x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo((a + ex) / 2 + (z() - 0.5) * len * 0.3, (b + ey) / 2, ex, ey); x.stroke()
      if (d < 4) tips.push([ex, ey]); if (!d) return
      for (let j = 0, m = z() > 0.55 ? 3 : 2; j < m; j++) branch(ex, ey, ang + (j - (m - 1) / 2) * (0.5 + z() * 0.26) + (z() - 0.5) * 0.2 + Math.sign(-Math.PI / 2 - ang) * 0.09, len * (0.7 + z() * 0.14), w * 0.66, d - 1)
    }
    branch(tx, ty, -Math.PI / 2 - 0.12, 42 * u, 7.5 * u, 6)
    const bare = s.season === 'inverno', per = bare ? 0.35 : s.season === 'outono' ? 6 : 9
    const leaf = LEAF[s.season].map((v) => mix(snow ? mix(v, '#e8eef6', 0.5) : v, c.near, n * 0.72 + (wet ? 0.34 : dull ? 0.16 : 0)))
    for (let pass = 0; pass < 4; pass++) for (const [a, b] of tips) for (let j = 0; j < per / 2; j++) {
      if (bare && z() > 0.12) continue
      const ox = (z() + z() - 1) * 15 * u, oy = (z() + z() - 1) * 12 * u, tone = clamp(pass / 3 + ((glow.x < tx ? -ox : ox) - oy) / (60 * u) + (z() - 0.5) * 0.3)
      x.fillStyle = leaf[Math.round(tone * 3)]!; x.globalAlpha = 0.88
      x.beginPath(); x.ellipse(a + ox, b + oy - pass * u, (1.5 + z() * 1.5) * u, (0.9 + z() * 0.8) * u, z() * 3.1, 0, 7); x.fill()
    }
    x.globalAlpha = 1
    // nuvens com a cor da hora
    const heavy = dull && s.kind !== 'neve', base = mix(heavy ? (s.kind === 'temporal' ? '#4a5268' : '#8a95a8') : '#a9bcd6', c.low, heavy ? 0.12 : 0.36), under = mix(base, '#1a1840', n * 0.8), lite = mix(mix(heavy ? '#c3cbd8' : '#ffffff', warm, heavy ? 0.1 : 0.38), '#5a578f', n * 0.86)
    clouds = cloudShapes().map(({ shape, light: l }) => { const a = tint(shape, under); a.getContext('2d')!.drawImage(tint(l, lite), 0, 0); return a })
    if (moonKey !== s.phase) { moonImg = moonTexture(s.phase); moonKey = s.phase }
    const st = seeded(5); stars = Array.from({ length: 170 }, () => ({ x: st() * W, y: st() ** 1.25 * hy * 0.86, r: (0.35 + st() ** 5 * 1.25) * Math.max(1, u), p: st() * 6.28 }))
    ;[up, u2] = make(W, hy)
  }
  const cabinAt = () => (S!.narrow ? 0.56 : 0.6)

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
      x.fillStyle = low ? '#fff0d2' : '#fffdf4'; x.beginPath(); x.arc(at.sun.x, at.sun.y, r, 0, 7); x.fill()
    }
    const mr = (at.sun ? 10 : 21) * u, full = (1 - Math.cos(2 * Math.PI * s.phase)) / 2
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
    // fumaça da chaminé
    const chx = W * cabinAt() + 33.5 * 0.86 * u, chy = hy - 38 * 0.86 * u
    for (let i = 0; i < 7; i++) { const k = (t / 7 + i / 7) % 1; x.fillStyle = `rgba(235,235,245,${Math.sin(k * Math.PI) * 0.16})`; x.beginPath(); x.arc(chx + k * k * 26 * u + Math.sin(k * 6 + i) * 2 * u, chy - k * 34 * u, (1.6 + k * 7) * u, 0, 7); x.fill() }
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
    o.drawImage(fore, 0, 0)
    const wind = storm ? 0.024 : wet ? 0.011 : 0.005, sk = Math.sin(t * (storm ? 2 : 0.8)) * wind + Math.sin(t * 1.7) * wind * 0.4, ty = H * 0.86
    o.save(); o.transform(1, 0, -sk, 1, sk * ty, 0); o.drawImage(tree, 0, 0); o.restore()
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
    frame,
  }
}
