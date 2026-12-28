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

/** as velas do altar: [lugar, altura] */
const CANDLES = [[-47.6, 4.2], [-45, 6], [-42.8, 3.2], [-35.6, 4.8]] as const

/** o altar é maior que o resto, para as velas, o cálice e os cristais aparecerem */
const altarScale = (x: Ctx, cx: number, base: number, k: number) => { x.translate(cx - 31 * k, base + 1.4 * k); x.scale(1.55, 1.55); x.translate(-(cx - 31 * k), -(base + 1.4 * k)) }

export function createSky(canvas: HTMLCanvasElement) {
  const out = canvas.getContext('2d')!
  let W = 0, H = 0, D = 1, S: SkyState | null = null
  let sky: HTMLCanvasElement, land: HTMLCanvasElement, near: HTMLCanvasElement, fore: HTMLCanvasElement, tree: HTMLCanvasElement, up: HTMLCanvasElement, u2: Ctx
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

  /** O chalé da bruxa: pedra antiga, telhado de palha com musgo, pentagrama na janela redonda, ervas secando e o altar com velas. A base é a beira do lago. */
  function cabin(x: Ctx, cx: number, base: number, k: number, lit: boolean, night: number, snow: boolean, season: Season, light: string, air: string) {
    // tudo recebe um pouco da cor do ar, para a casa pertencer à paisagem
    const r = seeded(29), n = (c: string) => mix(mix(c, air, 0.2), '#1d1936', night * 0.44), X = (v: number) => cx + v * k, Y = (v: number) => base + v * k
    const path = (pts: number[][]) => { x.beginPath(); pts.forEach((q, i) => (!i ? x.moveTo(X(q[0]!), Y(q[1]!)) : q.length === 2 ? x.lineTo(X(q[0]!), Y(q[1]!)) : x.quadraticCurveTo(X(q[0]!), Y(q[1]!), X(q[2]!), Y(q[3]!)))); x.closePath() }
    const shape = (fill: string | CanvasGradient, pts: number[][]) => { x.fillStyle = fill; path(pts); x.fill() }
    const inside = (pts: number[][], draw: () => void) => { x.save(); path(pts); x.clip(); draw(); x.restore(); x.globalAlpha = 1 }
    const dot = (px: number, py: number, w: number, h: number, c: string, a = 1, rot = 0) => { x.globalAlpha = a; x.fillStyle = c; x.beginPath(); x.ellipse(X(px), Y(py), w * k, h * k, rot, 0, 7); x.fill(); x.globalAlpha = 1 }
    const line = (c: string, w: number, ...p: number[]) => { x.strokeStyle = c; x.lineWidth = w * k; x.lineCap = 'round'; x.beginPath(); x.moveTo(X(p[0]!), Y(p[1]!)); for (let i = 2; i < p.length; i += 2) x.lineTo(X(p[i]!), Y(p[i + 1]!)); x.stroke() }
    const glow = (px: number, py: number, R: number, a: number) => { const g = x.createRadialGradient(X(px), Y(py), 0, X(px), Y(py), R * k); g.addColorStop(0, `rgba(255,186,96,${a})`); g.addColorStop(0.45, `rgba(255,186,96,${a * 0.3})`); g.addColorStop(1, 'rgba(255,186,96,0)'); x.fillStyle = g; x.fillRect(X(px - R), Y(py - R), 2 * R * k, 2 * R * k) }
    /** parede de pedra: pedras irregulares, cada uma num tom, com a luz por cima */
    const masonry = (x0: number, x1: number, y0: number, y1: number, shade: number) => { for (let y = y1; y > y0; y -= 2.3) for (let a = x0 + r() * 2; a < x1; a += 3 + r() * 1.6) { const c = mix(['#8d857b', '#9f968a', '#787068', '#a89c8c', '#6f6a66'][Math.floor(r() * 5)]!, '#1c1a2c', shade); dot(a, y, 1.75 + r() * 0.45, 1.05, n(mix(c, '#1c1a2c', 0.4))); dot(a - 0.1, y - 0.14, 1.6 + r() * 0.35, 0.86, n(c)); dot(a - 0.4, y - 0.42, 0.8, 0.26, n(mix(c, light, 0.5)), 0.6) } }
    const dark = n('#33261f'), beam = n('#5b4334'), glass = lit ? '#ffc876' : n('#7f949c'), leaf = snow ? ['#dfe7f0', '#f4f7fb', '#c5d0dd'] : (season === 'outono' ? ['#8c4a2c', '#a9662f', '#6f3b2a'] : season === 'inverno' ? ['#5e6a58', '#707b69', '#4c5749'] : ['#3f6438', '#5a8348', '#2f5033']).map(n)
    if (lit) glow(2, -14, 64, 0.3)
    dot(8, 1.2, 60, 3.4, '#0d1420', 0.28)
    // chaminé
    shape(n('#5d5854'), [[34, -36], [34, -57], [42, -57], [42, -34]]); inside([[34, -36], [34, -57], [42, -57], [42, -34]], () => masonry(33, 43, -58, -34, 0.12)); shape(n('#6f6964'), [[33, -56.5], [43, -56.5], [43, -58.6], [33, -58.6]])
    // parede de lado (na sombra) e de frente
    const wallS = [[17, 0], [55, 0], [55, -19], [17, -20]], wallF = [[-20, 0], [-20, -20], [-1.5, -45], [17, -20], [17, 0]]
    shape(n('#4b4541'), wallS); inside(wallS, () => masonry(16, 56, -20, 0, 0.26))
    shape(n('#6d645c'), wallF); inside(wallF, () => masonry(-21, 18, -21, 0, 0))
    const gable = [[-20, -20], [-1.5, -45], [17, -20]]
    shape(n('#6a4f3d'), gable); inside(gable, () => { for (let i = -20; i < 18; i += 2.4) { shape(n(mix('#6a4f3d', r() > 0.5 ? '#87694f' : '#4b382c', 0.35 + r() * 0.3)), [[i, -19], [i, -48], [i + 2.1, -48], [i + 2.1, -19]]); for (let j = 0; j < 5; j++) line(n('#3b2b22'), 0.16, i + 0.4 + r() * 1.4, -19 - r() * 22, i + 0.4 + r() * 1.4, -22 - r() * 24) } })
    line(beam, 1.5, -20, -20, 17, -20); line(n('#7c5f4a'), 0.4, -20, -20.6, 17, -20.6)
    // telhado de palha: centenas de fios no sentido da água, mais claros onde bate a luz
    const roof = [[-2.5, -49.5], [18, -46.6, 40, -49], [50, -33, 61, -15.5], [40, -13.6, 20.5, -15], [11, -32, -2.5, -49.5]], straw = snow ? ['#e7edf4', '#f7f9fc', '#ccd6e2', '#dbe3ec'] : ['#6f5f4c', '#8a765c', '#55483e', '#a08a6a'].map((c) => n(c))
    shape(snow ? n('#d3dce7') : n('#5b4d41'), roof)
    inside(roof, () => {
      for (let i = 0; i < 1500; i++) { const a = r(), b = r(), x0 = -3 + a * 43 + b * 21, y0 = -49.5 + b * 35, L = 1.6 + r() * 2.8; x.globalAlpha = 0.5; line(mix(straw[Math.floor(r() * 4)]!, light, (1 - b) * 0.2 * (1 - night)), 0.28 + r() * 0.2, x0, y0, x0 + L * 0.56 + (r() - 0.5) * 0.3, y0 + L) }
      if (!snow) for (let i = 0; i < 260; i++) { const b = Math.sqrt(r()), a = r() ** 1.5, m = fbm(a * 7 + 3, b * 5, 3); if (m < 0.46) continue; dot(-3 + a * 43 + b * 21, -49.5 + b * 35, 0.7 + r() * 1.3, 0.45 + r() * 0.5, mix(leaf[i % 3]!, straw[1]!, r() * 0.3), 0.6, 0.9) }
    })
    for (let i = 0; i < 120; i++) { const a = r() * 40; line(straw[Math.floor(r() * 3)]!, 0.35, 20.5 + a, -15.2 - (a * 0.4) / 40, 20.9 + a + r() * 0.5, -13.4 - r() * 0.8) }
    x.globalAlpha = 0.4; shape('#12101f', [[20, -14], [60, -14.2], [55, -11.4], [18, -11.6]]); x.globalAlpha = 1
    // beiral da frente, grosso, de palha
    const eave = [[-2.5, -50.5], [-14, -33, -25.5, -16.4], [-22.4, -14.9, -21, -15.2], [-11, -31, -1.6, -43.4], [9, -31, 18.6, -14.8], [20.4, -14.4, 22.4, -15.4], [12, -34, -2.5, -50.5]]
    shape(snow ? n('#e3eaf2') : n('#7a6750'), eave); inside(eave, () => { for (let i = 0; i < 420; i++) { const d = r() > 0.5 ? 1 : -1, b = r(); x.globalAlpha = 0.6; const a = -2.2 + d * (b * 22 + r() * 2.6 - 1), y0 = -49 + b * 34; line(straw[Math.floor(r() * 4)]!, 0.3, a, y0, a + d * 1.4, y0 + 2.3) } })
    // janela redonda com o pentagrama
    dot(-1.5, -30.4, 5.6, 5.6, dark); dot(-1.5, -30.4, 5.1, 5.1, n('#77593f')); dot(-1.5, -30.4, 4.3, 4.3, glass)
    const star = [0, 2, 4, 1, 3, 0].flatMap((i) => [-1.5 + Math.sin(i * 1.2566) * 4.2, -30.4 - Math.cos(i * 1.2566) * 4.2]); line(dark, 0.46, ...star)
    // porta de madeira em arco, com ferragens; janelas de lado, em arco, com caixilho
    const arch = (a: number, w: number, h: number, by: number) => [[a - w, by], [a - w, by - h * 0.62], [a - w, by - h, a, by - h], [a + w, by - h, a + w, by - h * 0.62], [a + w, by]]
    shape(n('#5a534d'), arch(-3, 6.7, 19, 0)); shape(dark, arch(-3, 5.5, 17.4, 0)); const door = arch(-3, 5, 16.8, 0); shape(n('#59402f'), door)
    inside(door, () => { for (let i = -8; i < 3; i += 2) { shape(n(mix('#59402f', '#7a5a42', r() * 0.7)), [[i, 0], [i, -18], [i + 1.75, -18], [i + 1.75, 0]]) } line(n('#2a2220'), 0.6, -8, -4, 1, -4); line(n('#2a2220'), 0.6, -8, -12, 1, -12) })
    dot(0.6, -7.6, 0.55, 0.55, n('#b59a6a'))
    for (const a of [29, 44]) { shape(dark, arch(a, 4.4, 9.6, -3.6)); shape(glass, arch(a, 3.7, 8.6, -4.1)); line(dark, 0.45, a, -12.7, a, -4.1); line(dark, 0.45, a - 3.7, -8.2, a + 3.7, -8.2); if (lit) dot(a + 1.6, -5.4, 1.2, 1, '#fff0c8', 0.8); shape(n('#4d392c'), [[a - 5, -3.8], [a + 5, -3.8], [a + 4.6, -2.2], [a - 4.6, -2.2]]); for (let i = 0; i < 16; i++) dot(a - 4.6 + r() * 9.2, -4.2 - r() * 1.6, 0.6, 0.5, i % 4 || snow || season === 'inverno' ? leaf[i % 3]! : n('#b79acb'), 0.95) }
    // hera subindo na quina e em volta da porta
    for (let i = 0; i < 260; i++) { const t = r() ** 1.3; dot(16.6 + (r() + r() - 1) * (5.4 - t * 3), -t * 21, 0.55 + r() * 0.65, 0.5 + r() * 0.3, leaf[Math.floor(r() * 3)]!, 0.92, r() * 3) }
    for (let i = 0; i < 90; i++) { const t = r(); dot(-19.4 + (r() + r() - 1) * 2.4, -t * 15, 0.55 + r() * 0.5, 0.45, leaf[Math.floor(r() * 3)]!, 0.9, r() * 3) }
    // ervas secando em ramos, de cabeça para baixo
    line(dark, 0.3, -17.5, -18.4, -9.8, -18.4)
    for (const [h, c] of [[-16.4, '#8a9a6c'], [-13.6, '#8e7ba6'], [-10.8, '#a28a5e'], [6.6, '#8a9a6c'], [9.4, '#8e7ba6'], [12.2, '#8a9a6c']] as const) { line(n('#7a6a52'), 0.25, h, -18.8, h, -16.6); for (let i = 0; i < 12; i++) { const a = (r() - 0.5) * 2.2; line(n(mix(c, '#4c5a3c', r() * 0.5)), 0.3, h, -16.8, h + a, -12.4 - r() * 1.8) } }
    // lanterna da porta e pedras do caminho
    line(dark, 0.4, 5.6, -14.6, 5.6, -12.8); shape(dark, [[4.4, -12.9], [6.8, -12.9], [6.6, -8.8], [4.6, -8.8]]); dot(5.6, -10.8, 0.75, 1.4, lit ? '#ffe2a4' : n('#b9b8aa')); if (lit) glow(5.6, -10.8, 14, 0.5)
    for (let i = 0; i < 7; i++) dot(-3 - i * 0.5 + (r() - 0.5), 1.2 + i * 0.75, 3.1 + i * 0.22, 0.55, n(['#8d857b', '#787068'][i % 2]!), 0.95)
    // altar: uma laje sobre pedras, velas, cálice, incenso e cristais
    x.save(); altarScale(x, cx, base, k); dot(-40, 1.4, 14, 1.5, '#0d1420', 0.3); for (const a of [-46, -34.6]) { shape(n('#6f6a66'), [[a - 2.2, 1], [a - 1.8, -5.6], [a + 1.8, -5.6], [a + 2.3, 1]]); dot(a - 0.5, -3, 0.9, 1.4, n('#938a80'), 0.7) }
    shape(n('#8b837a'), [[-51, -5.4], [-50, -8, -40, -8], [-31, -8.2, -29.6, -5.6], [-34, -4.6, -40, -4.8], [-48, -4.6, -51, -5.4]]); for (let i = 0; i < 36; i++) dot(-49 + r() * 18, -7.2 + r() * 1.8, 0.8, 0.25, i % 3 ? n(mix('#a79c90', light, 0.2)) : leaf[i % 3]!, 0.6)
    for (const [a, h] of CANDLES) { shape(n('#efe6d4'), [[a - 0.75, -7], [a - 0.7, -7 - h], [a + 0.7, -7 - h], [a + 0.75, -7]]); shape(n('#c9bda8'), [[a + 0.2, -7], [a + 0.2, -7 - h], [a + 0.7, -7 - h], [a + 0.75, -7]]) }
    shape(n('#8f8a94'), [[-41.4, -11.4], [-41, -9.2, -39.8, -8.8], [-39.8, -7.5, -41, -7], [-37.8, -7], [-39, -7.5, -39, -8.8], [-37.7, -9.2, -37.4, -11.4]])
    for (const [a, h] of [[-33.6, 3.4], [-32.4, 2.2]] as const) { shape(n('#b8a6d6'), [[a - 0.7, -6.6], [a - 0.5, -6.6 - h * 0.75], [a, -6.6 - h], [a + 0.6, -6.6 - h * 0.7], [a + 0.7, -6.6]]); line(n('#e4dbf4'), 0.2, a, -6.7, a, -6.4 - h) }
    x.restore()
    // mato em volta, para a casa nascer do chão
    for (let i = 0; i < 420; i++) { const a = -56 + r() * 122; if (a > -9 && a < 2) continue; const h = 1.2 + r() * 3; x.globalAlpha = 0.85; line(leaf[Math.floor(r() * 3)]!, 0.32, a, 1.6, a + (r() - 0.5) * 1.6, 1.6 - h) }
    x.globalAlpha = 1
    if (season === 'outono' && !snow) for (const [a, z] of [[21, 1.1], [24.4, 0.8]] as const) { for (const d of [-1.2, 1.2, 0]) dot(a + d * z, -0.6 * z, 1.4 * z, 1.7 * z, n(d ? '#9c5228' : '#b5652f')); line(n('#5b6b3a'), 0.5, a, -2.2 * z, a + 0.4, -3.1 * z) }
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
    if (!s.narrow) stones(x, cx - 98 * k, by + 4.2 * k, 0.9 * k, light, n, snow, mix(c.low, c.near, 0.5))
    cabin(x, cx, by, k, c.lit, n, snow, s.season, light, mix(c.low, c.near, 0.5))
    // à noite, a luz das velas e das janelas alcança a pedra, a grama e o altar
    if (c.lit) { x.globalCompositeOperation = 'soft-light'; for (const [dx, dy, R, a] of [[-47, -12, 44, 0.75], [4, -10, 46, 0.7], [37, -8, 40, 0.65]] as const) { g = x.createRadialGradient(cx + dx * k, by + dy * k, 0, cx + dx * k, by + dy * k, R * k); g.addColorStop(0, `rgba(255,206,140,${a})`); g.addColorStop(1, 'rgba(255,206,140,0)'); x.fillStyle = g; x.fillRect(cx + (dx - R) * k, by + (dy - R) * k, 2 * R * k, 2 * R * k) } x.globalCompositeOperation = 'source-over' }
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
  const cabinAt = () => (S!.narrow ? 0.52 : 0.62)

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
    const cabX = W * cabinAt(), cabY = homeY(), ck = cabK(), chx = cabX + 38 * ck, chy = cabY - 59 * ck
    for (let i = 0; i < 12; i++) { const k = (t / 9 + i / 12) % 1, a = chx + k * k * 30 * u + Math.sin(k * 6 + i) * 3 * u, b = chy - k * 52 * u, R = (4 + k * 15) * u, f = o.createRadialGradient(a, b, 0, a, b, R); f.addColorStop(0, `rgba(235,235,245,${Math.sin(k * Math.PI) * 0.2})`); f.addColorStop(1, 'rgba(235,235,245,0)'); o.fillStyle = f; o.fillRect(a - R, b - R, R * 2, R * 2) }
    o.drawImage(near, 0, 0); witchLife(o, t, cabX, cabY, c)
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
  /** O que se mexe no chalé: a chama das velas, a fumaça fina do incenso, a luz das janelas e o gato preto. */
  function witchLife(x: Ctx, t: number, cx: number, cy: number, c: ReturnType<typeof sceneColors>) {
    const k = cabK(), px = (v: number) => cx + v * k, py = (v: number) => cy + v * k
    const glow = (a: number, b: number, R: number, v: number) => { const g = x.createRadialGradient(px(a), py(b), 0, px(a), py(b), R * k); g.addColorStop(0, `rgba(255,200,110,${v})`); g.addColorStop(1, 'rgba(255,190,100,0)'); x.fillStyle = g; x.fillRect(px(a - R), py(b - R), R * 2 * k, R * 2 * k) }
    if (c.lit) for (const [a, b, R] of [[-1.5, -30.4, 13], [29, -8, 11], [44, -8, 11], [5.6, -10.8, 9]] as const) glow(a, b, R, 0.26 + 0.06 * Math.sin(t * 1.7 + a) + 0.03 * Math.sin(t * 5.3 + b))
    x.save(); altarScale(x, cx, cy, k)
    CANDLES.forEach(([a, h], i) => { const f = 1 + 0.12 * Math.sin(t * 6.1 + i * 2) + 0.08 * Math.sin(t * 11.3 + i), y = -7.3 - h, dx = Math.sin(t * 2.7 + i) * 0.16; glow(a, y - 1, c.lit ? 9 : 4, (c.lit ? 0.42 : 0.3) * f); x.fillStyle = '#ffd27c'; x.beginPath(); x.moveTo(px(a - 0.5), py(y)); x.quadraticCurveTo(px(a - 0.6 + dx), py(y - 1.2 * f), px(a + dx), py(y - 2.5 * f)); x.quadraticCurveTo(px(a + 0.6 + dx), py(y - 1.2 * f), px(a + 0.5), py(y)); x.fill(); x.fillStyle = '#fff6dc'; x.beginPath(); x.ellipse(px(a), py(y - 0.6), 0.26 * k, 0.6 * k, 0, 0, 7); x.fill() })
    x.lineCap = 'round'; for (let j = 0; j < 2; j++) for (let i = 0; i < 26; i++) { const q = i / 26, at = (v: number) => px(-37 + j * 0.5 + Math.sin(v * 7 - t * 0.9 + j) * v * 4.4 + v * 3); x.strokeStyle = `rgba(232,232,244,${(1 - q) * 0.2})`; x.lineWidth = (0.3 + q * 1.5) * k; x.beginPath(); x.moveTo(at(q), py(-8 - q * 26)); x.lineTo(at(q + 0.04), py(-9.04 - q * 26)); x.stroke() }
    x.restore()
    // o gato, sentado no degrau, olhando o lago
    const f = mix('#1b1922', '#0c0a16', c.stars), g = 9.6, y = 1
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
    frame,
  }
}
