/**
 * Paleta a partir de uma imagem (ex.: uma paleta salva do Pinterest).
 * Tudo acontece no aparelho: a imagem não é enviada a lugar nenhum.
 *
 * 1. extractColors: agrupa os pixels em até 6 cores principais (k-means).
 * 2. paletteFromColors: transforma essas cores em uma paleta CLARA do VIDARI,
 *    corrigindo luminosidade para manter textos e botões legíveis.
 *    Nunca gera cores de pilares nem de status.
 */
import { contrastRatio } from '@/design-system/theme/engine'
import type { TokenValues } from '@/design-system/tokens/definitions'

export type RGB = [number, number, number]
export interface Swatch {
  hex: string
  weight: number
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
export const toHex = ([r, g, b]: RGB) => '#' + [r, g, b].map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('')
export const fromHex = (hex: string): RGB => [0, 2, 4].map((i) => parseInt(hex.slice(1 + i, 3 + i), 16)) as RGB

export function rgbToHsl([r, g, b]: RGB): [number, number, number] {
  r /= 255
  g /= 255
  b /= 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  if (max === min) return [0, 0, l * 100]
  const d = max - min
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return [h * 60, s * 100, l * 100]
}

export function hslToHex(h: number, s: number, l: number): string {
  s = clamp(s, 0, 100) / 100
  l = clamp(l, 0, 100) / 100
  const k = (n: number) => (n + h / 30) % 12
  const a = s * Math.min(l, 1 - l)
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))
  return toHex([f(0) * 255, f(8) * 255, f(4) * 255])
}

/** k-means determinístico sobre pixels RGB. */
export function kmeans(pixels: RGB[], k = 6, iterations = 12): Swatch[] {
  if (pixels.length === 0) return []
  const dist = (a: RGB, b: RGB) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2
  // início k-means++ determinístico: o mais distante dos já escolhidos
  const centers: RGB[] = [pixels[Math.floor(pixels.length / 2)]!]
  while (centers.length < Math.min(k, pixels.length)) {
    let best = pixels[0]!
    let bestD = -1
    for (const p of pixels) {
      const d = Math.min(...centers.map((c) => dist(p, c)))
      if (d > bestD) {
        bestD = d
        best = p
      }
    }
    if (bestD <= 0) break
    centers.push(best)
  }
  let counts: number[] = []
  for (let it = 0; it < iterations; it++) {
    const sums = centers.map(() => [0, 0, 0] as RGB)
    counts = centers.map(() => 0)
    for (const p of pixels) {
      let bi = 0
      let bd = Infinity
      centers.forEach((c, i) => {
        const d = dist(p, c)
        if (d < bd) {
          bd = d
          bi = i
        }
      })
      sums[bi]![0] += p[0]
      sums[bi]![1] += p[1]
      sums[bi]![2] += p[2]
      counts[bi]!++
    }
    centers.forEach((c, i) => {
      if (counts[i]) centers[i] = [sums[i]![0] / counts[i]!, sums[i]![1] / counts[i]!, sums[i]![2] / counts[i]!]
      else centers[i] = c
    })
  }
  return centers
    .map((c, i) => ({ hex: toHex(c), weight: (counts[i] ?? 0) / pixels.length }))
    .filter((s) => s.weight > 0.01)
    .sort((a, b) => b.weight - a.weight)
}

/** Lê a imagem (arquivo ou colada) e devolve as cores principais. */
export async function extractColors(file: Blob, k = 6): Promise<Swatch[]> {
  const bmp = await createImageBitmap(file)
  const scale = Math.min(1, 120 / Math.max(bmp.width, bmp.height))
  const w = Math.max(1, Math.round(bmp.width * scale))
  const h = Math.max(1, Math.round(bmp.height * scale))
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('Não foi possível ler a imagem neste navegador.')
  ctx.drawImage(bmp, 0, 0, w, h)
  bmp.close?.()
  const data = ctx.getImageData(0, 0, w, h).data
  const pixels: RGB[] = []
  for (let i = 0; i < data.length; i += 4) if (data[i + 3]! > 128) pixels.push([data[i]!, data[i + 1]!, data[i + 2]!])
  return kmeans(pixels, k)
}

/** Ajusta a luminosidade (mantendo matiz e saturação) até atingir o contraste pedido contra `against`. */
export function ensureContrast(hex: string, against: string, min: number, direction: 'darker' | 'lighter' = 'darker'): string {
  const [h, s, l0] = rgbToHsl(fromHex(hex))
  let l = l0
  let out = hex
  for (let i = 0; i < 100 && contrastRatio(out, against) < min; i++) {
    l += direction === 'darker' ? -1 : 1
    if (l < 0 || l > 100) break
    out = hslToHex(h, s, l)
  }
  return out
}

/**
 * Monta a paleta clara a partir das cores da foto.
 * `brandIndex` permite escolher qual cor da foto vira a cor principal.
 */
export function paletteFromColors(swatches: Swatch[], brandIndex?: number): TokenValues {
  if (swatches.length === 0) throw new Error('Nenhuma cor encontrada.')
  const hsl = swatches.map((s) => ({ ...s, hsl: rgbToHsl(fromHex(s.hex)) }))
  // cor principal: a mais "colorida" com luminosidade média (ou a escolhida)
  const score = (x: (typeof hsl)[number]) => x.hsl[1] * (1 - Math.abs(x.hsl[2] - 50) / 60) + x.weight * 20
  const brandSrc = brandIndex != null && hsl[brandIndex] ? hsl[brandIndex] : [...hsl].sort((a, b) => score(b) - score(a))[0]!
  // fundo: matiz da cor mais clara da foto
  const lightest = [...hsl].sort((a, b) => b.hsl[2] - a.hsl[2])[0]!
  const [bh, bs] = lightest.hsl[1] > 6 ? lightest.hsl : brandSrc.hsl
  const tint = Math.min(bs, 38)
  const bg = hslToHex(bh, tint, 95)
  const surface2 = hslToHex(bh, tint * 0.8, 97.5)
  const line = hslToHex(bh, tint * 0.7, 88)
  const menuBg = hslToHex(bh, tint, 91.5)

  const brand = ensureContrast(brandSrc.hex, '#ffffff', 4.6)
  const [ph, ps] = rgbToHsl(fromHex(brand))
  // destaque forte: outra cor viva da foto, escurecida; senão, a principal mais escura
  const others = hsl.filter((x) => x !== brandSrc && x.hsl[1] > 18 && Math.abs(((x.hsl[0] - ph + 540) % 360) - 180) > 20)
  const strongSrc = others.sort((a, b) => b.hsl[1] - a.hsl[1])[0]
  const strong = ensureContrast(strongSrc ? strongSrc.hex : hslToHex(ph, ps, 30), bg, 7)
  // ornamento: cor mais quente/dourada disponível, legível como detalhe
  const warm = hsl.filter((x) => x.hsl[0] >= 25 && x.hsl[0] <= 60 && x.hsl[1] > 20)[0]
  const ornament = ensureContrast(warm ? warm.hex : hslToHex(ph, ps * 0.6, 40), bg, 3.2)
  const ink = ensureContrast(hslToHex(ph, Math.min(ps, 35), 14), bg, 12)
  const muted = ensureContrast(ensureContrast(hslToHex(ph, Math.min(ps, 18), 42), menuBg, 4.6), '#ffffff', 4.6)

  return {
    'color.bg': bg,
    'color.surface2': surface2,
    'color.ink': ink,
    'color.muted': muted,
    'color.line': line,
    'color.brand': brand,
    'color.brandInk': '#ffffff',
    'color.strong': strong,
    'color.ornament': ornament,
    'menu.bg': menuBg,
    'menu.ink': muted,
    'menu.active': '#ffffff',
    'card.bg': '#ffffff',
    'card.border': line,
  }
}
