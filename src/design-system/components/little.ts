import { kit } from '@/features/dashboard/sky-paint'
import { mix } from '@/features/dashboard/sky-colors'
export type Little = 'gato' | 'caldeirao' | 'livros' | 'ervas' | 'vassoura' | 'lampiao' | 'cristais' | 'vaso' | 'cogumelos' | 'chaleira'
const MO = ['#4d7a45', '#7da565', '#a9c98a']
/** Os desenhos pequenos dos lugares vazios, com os mesmos pincéis da cabana. 100 × 70 unidades. */
export function paintLittle(c: HTMLCanvasElement, name: Little, w: number, dpr = 2) {
  c.width = w * dpr; c.height = w * 0.7 * dpr; const x = c.getContext('2d')!, k = (w * dpr) / 100
  const { r, dot, line, shape, inside, glow, limb, moss, mushroom, bloom, herbs, crystal } = kit(x, 50 * k, 60 * k, k, 0, '#ffffff', 5)
  const bark = '#6a4f3e', hi = '#a5846a', ink = '#2a2432'
  if (name !== 'ervas') dot(0, 1, 34, 3, '#4a3a6a', 0.13)
  const flame = (a: number, b: number, z = 1) => { glow(a, b - 2, 11 * z, 0.45); shape('#f2a55c', [[a, b], [a - 2.4 * z, b - 3 * z, a, b - 7 * z], [a + 2.4 * z, b - 3 * z, a, b]]); shape('#fff0cf', [[a, b], [a - 1.2 * z, b - 2 * z, a, b - 4 * z], [a + 1.2 * z, b - 2 * z, a, b]]) }
  const candle = (a: number, b: number, h: number, z = 1) => { shape('#f4ecdd', [[a - 2.4 * z, b], [a - 2.3 * z, b - h], [a + 2.3 * z, b - h], [a + 2.4 * z, b]]); shape('#d9cbb8', [[a + 0.9 * z, b], [a + 0.9 * z, b - h], [a + 2.3 * z, b - h], [a + 2.4 * z, b]]); line('#f4ecdd', 1, a - 1.4 * z, b - h, a - 1.4 * z, b - h * 0.6); line(ink, 0.4, a, b - h, a, b - h - 1.4); flame(a, b - h - 1, z) }
  const smoke = (a: number, b: number, n = 2) => { for (let j = 0; j < n; j++) for (let i = 0; i < 24; i++) { const q = i / 24; x.globalAlpha = (1 - q) * 0.35; line('#b9aecb', 0.6 + q * 1.6, a + j * 3 + Math.sin(q * 6 + j) * 3 * q * 2, b - q * 24, a + j * 3 + Math.sin((q + 0.04) * 6 + j) * 3 * q * 2, b - 1 - q * 24) } x.globalAlpha = 1 }
  if (name === 'gato') {
    shape('#7b5a86', [[-30, 0], [-33, -7, -24, -8], [24, -8], [33, -7, 30, 0]]); line('#a07fae', 0.8, -27, -5.6, 27, -5.6); for (let i = -28; i < 30; i += 2.2) line('#a07fae', 0.4, i, 0, i, 1.8)
    shape(ink, [[-23, -7], [-26, -23, -4, -24], [20, -25, 22, -7]]); dot(-15, -13, 9, 7.6, ink); shape(ink, [[-22, -17], [-23.6, -25], [-16.6, -20.4]]); shape(ink, [[-13, -20.4], [-8.4, -25], [-7.4, -17]]); shape('#8a6f94', [[-21.4, -18.6], [-22.4, -23], [-18.4, -20.2]])
    line(ink, 4.2, 20, -9, 14, -6.6, 2, -6, -8, -7); line('#5c5268', 0.7, -20.6, -13, -19, -12.2, -17.4, -13); line('#5c5268', 0.7, -13, -13, -11.4, -12.2, -9.8, -13); dot(-15.2, -10.6, 0.8, 0.6, '#b98aa0'); for (const d of [-1, 1]) for (const e of [0, 1.4]) line('#6a6078', 0.25, -15 + d * 3, -10.4 + e, -15 + d * 9, -11 + e * 1.6)
    line('#4a4258', 0.8, 4, -22, 12, -20.4, 17, -14)
  }
  if (name === 'caldeirao') {
    for (let i = 0; i < 8; i++) line(i % 2 ? bark : hi, 2.2, -14 + i * 2, 0.6 - (i % 2) * 1.6, -2 + i * 2, -1.6 + (i % 3)); flame(-6, -1, 1); flame(0, -1.4, 1.35); flame(6, -1, 1)
    shape('#2e2937', [[-17, -30], [-24, -7, 0, -6], [24, -7, 17, -30]]); dot(0, -30, 18.6, 3.8, '#4a4356'); dot(0, -30, 15.6, 2.7, '#7da98a'); dot(-5, -30.4, 1.8, 0.8, '#b5d6b4'); dot(4, -29.6, 1.2, 0.6, '#b5d6b4'); dot(-11, -20, 1.8, 6, '#6a6379', 0.7, 0.25); for (const d of [-1, 1]) line('#2e2937', 1.8, d * 17, -27, d * 21, -25, d * 18, -21); smoke(-3, -33, 3)
    bloom(-28, -2, 3.4, '#c9aef0'); line(MO[0]!, 0.5, -28, -1, -28, 1.4); mushroom(27, 1, 2.6, '#b5533c')
  }
  if (name === 'livros') {
    for (const [a, b, w1, h, col] of [[-22, 0, 40, 6.4, '#7b4a63'], [-19, -6.6, 36, 5.6, '#5f7a63'], [-21, -12.4, 34, 6, '#6b5a94']] as const) { shape(col, [[a, b], [a - 1, b - h / 2, a, b - h], [a + w1, b - h], [a + w1, b]]); shape('#f0e6d5', [[a + 2, b - 0.8], [a + 2, b - h + 0.8], [a + w1 + 0.8, b - h + 0.8], [a + w1 + 0.8, b - 0.8]]); line(col, 0.9, a, b - h + 0.3, a + w1 + 1, b - h + 0.3); line(col, 0.9, a, b - 0.3, a + w1 + 1, b - 0.3); for (let i = 1; i < 4; i++) line('#d3c5b0', 0.2, a + 4, b - (h * i) / 4, a + w1, b - (h * i) / 4) }
    candle(-8, -18.6, 13, 1.1); shape('#efe3cf', [[4, -19], [9, -24, 16, -21.6], [16.6, -23.4], [9, -26, 4, -21.4]]); shape('#f8f0e2', [[4, -19], [-0.6, -23, -3, -21.4], [-3, -23], [0, -25, 4, -21.4]]); for (const [a, b] of [[24, 0], [28, 1]] as const) moss(a, b, 4, 1.4, MO); mushroom(26, -0.6, 2, '#b5533c')
  }
  if (name === 'ervas') {
    limb([-34, -47, -12, -49.5, 12, -48, 35, -50], 3, 2, bark, hi); for (const [a, c, L] of [[-24, '#8ea873', 17], [-12, '#a48fca', 21], [0, '#cf8a72', 15], [12, '#7da565', 19], [24, '#b46a86', 16]] as const) { for (let i = 0; i < 34; i++) { const o = (r() - 0.5) * 9, y = -45 + L * (0.65 + r() * 0.4); line(mix(c, '#55683f', r() * 0.5), 0.5, a, -44, a + o, y); dot(a + o, y, 0.9, 1.3, mix(c, '#ffffff', r() * 0.35), 0.95) } line('#b0604a', 1.1, a - 1.2, -43, a + 1.2, -43); line('#8a7455', 0.4, a, -48, a, -44) }
    void herbs
  }
  if (name === 'vassoura') {
    line('#8a6a4e', 2, 16, -50, -4, -14); line('#b08d6c', 0.6, 15.4, -50, -4.6, -14.6); for (let i = 0; i < 90; i++) { const o = r() - 0.5; line(mix('#c9a878', '#8a6848', r()), 0.55, -5 + o * 3, -14, -13 + o * 20, 1 - r() * 2 + Math.abs(o) * 2) } line('#b0604a', 1.5, -7.4, -12, -2, -9.4); line('#b0604a', 1.2, -8.8, -9.4, -2.4, -6.4)
    for (const [a, b, c] of [[18, -2, '#c9aef0'], [23, -5, '#f0b3cf'], [27, -1, '#ffffff']] as const) { line(MO[0]!, 0.5, a, b, 22, 1.4); bloom(a, b, 3.2, c) } moss(-24, 0, 5, 1.4, MO)
  }
  if (name === 'lampiao') {
    limb([24, 1, 25, -20, 20, -40, 4, -46, -4, -43], 3.2, 1.2, bark, hi); line(ink, 0.7, -3, -43, -3, -38); glow(-3, -26, 28, 0.42); shape(ink, [[-10, -34], [-8, -38, -3, -38.4], [2, -38, 4, -34]]); shape('#ffe0a6', [[-8.6, -34], [-9.4, -16], [3.4, -16], [2.6, -34]]); flame(-3, -17.4, 1.5); for (const a of [-9, -3, 3]) line(ink, 0.7, a, -34, a, -16); shape(ink, [[-11, -16], [5, -16], [4, -13], [-10, -13]]); moss(24, 0, 7, 1.8, MO); bloom(18, -1, 2.8, '#c9aef0'); mushroom(31, 1, 2, '#b5533c')
  }
  if (name === 'cristais') {
    moss(0, 0, 25, 2.4, MO); for (const [a, w1, h, l, c] of [[-15, 3.4, 15, -4, '#a48fd6'], [-7, 4.6, 27, -2, '#b9a5e6'], [2, 5.4, 35, 1, '#9d86d0'], [11, 4, 22, 3, '#c5b3ee'], [18, 3, 13, 4, '#e0b6d2']] as const) crystal(a, 0, w1, h, l, c); for (const [a, b] of [[-20, -26], [16, -36], [-12, -40]] as const) { line('#b9a5e6', 0.6, a - 2, b, a + 2, b); line('#b9a5e6', 0.6, a, b - 2, a, b + 2) } mushroom(26, 1, 2.2, '#b5533c')
  }
  if (name === 'vaso') {
    shape('#b07a62', [[-10, 0], [-17, -13, -8, -20], [8, -20], [17, -13, 10, 0]]); shape('#c9947a', [[-9.4, -19], [-9.4, -22], [9.4, -22], [9.4, -19]]); line('#8f5d48', 0.7, -13, -10, 13, -10); for (let i = 0; i < 26; i++) { const o = (r() - 0.5) * 40, h = 24 + r() * 24; line(MO[i % 2]!, 0.55, o * 0.12, -21, o * 0.6, -21 - h * 0.45, o, -h) ; if (i % 2) bloom(o, -h, 3.6 + r(), ['#c9aef0', '#f0b3cf', '#f7f2ff', '#e39a86'][i % 4]!); else dot(o * 0.8, -h * 0.86, 2.6, 1.1, MO[2]!, 1, r() * 3) }
  }
  if (name === 'cogumelos') { moss(0, 0, 27, 2.6, MO); mushroom(-13, 0, 6, '#b5533c'); mushroom(3, 0, 9.4, '#a5452f'); mushroom(17, 0, 4.6, '#c98a6c'); for (let i = 0; i < 40; i++) { const a = -28 + r() * 56; line(MO[i % 3]!, 0.5, a, 1, a + (r() - 0.5) * 3, -3 - r() * 5) } }
  if (name === 'chaleira') {
    shape('#5f7a63', [[-16, 0], [-22, -20, -8, -24], [8, -24], [22, -20, 16, 0]]); shape('#7f9c80', [[-14, -4], [-18, -18, -9, -21], [-11, -12, -10, -4]]); dot(0, -24, 9, 1.8, '#48604d'); dot(0, -26.6, 1.8, 1.6, '#48604d'); line('#5f7a63', 4, 16, -10, 25, -18, 28, -24); x.strokeStyle = '#6a4f3e'; x.lineWidth = 2 * k; x.beginPath(); x.arc(50 * k, (60 - 24) * k, 13 * k, Math.PI * 1.08, Math.PI * 1.92); x.stroke(); smoke(28, -27, 1); shape('#f4ecdd', [[-34, 0], [-36, -9], [-24, -9], [-26, 0]]); dot(-30, -9, 6, 1.3, '#a5764e'); inside([[-34, 0], [-36, -9], [-24, -9], [-26, 0]], () => bloom(-30, -4, 2.8, '#c9aef0'))
  }
}
