import { describe, expect, it } from 'vitest'
import { kmeans, paletteFromColors, type RGB } from './palette-from-image'
import { contrastRatio } from '@/design-system/theme/engine'
import { PALETTE_KEYS } from '@/design-system/tokens/presets'

const fill = (rgb: RGB, n: number) => Array.from({ length: n }, () => rgb)

describe('paleta a partir de foto', () => {
  it('encontra as cores principais da imagem', () => {
    const px = [...fill([240, 228, 232], 500), ...fill([176, 74, 130], 300), ...fill([60, 110, 82], 200)]
    const sw = kmeans(px, 3)
    expect(sw.map((s) => s.hex)).toEqual(['#f0e4e8', '#b04a82', '#3c6e52'])
    expect(sw[0]!.weight).toBeCloseTo(0.5)
  })
  it.each([
    ['rosas', ['#f7d6e0', '#f2b5d4', '#eff7f6', '#7bdff2', '#b2f7ef']],
    ['outono', ['#582f0e', '#7f4f24', '#936639', '#a68a64', '#b6ad90']],
    ['neon', ['#ff00ff', '#00ffff', '#ffff00', '#000000', '#ffffff']],
    ['cinzas', ['#111111', '#555555', '#999999', '#dddddd']],
  ])('gera paleta clara e legível (%s)', (_n, hexes) => {
    const p = paletteFromColors(hexes.map((hex) => ({ hex, weight: 1 / hexes.length })))
    expect(Object.keys(p).sort()).toEqual([...PALETTE_KEYS].sort())
    expect(contrastRatio(p['color.ink']!, p['color.bg']!)).toBeGreaterThanOrEqual(7)
    expect(contrastRatio('#ffffff', p['color.brand']!)).toBeGreaterThanOrEqual(4.5)
    expect(contrastRatio(p['menu.ink']!, p['menu.bg']!)).toBeGreaterThanOrEqual(4.5)
    expect(contrastRatio(p['color.muted']!, '#ffffff')).toBeGreaterThanOrEqual(4.5)
    // fundo sempre claro
    expect(contrastRatio(p['color.bg']!, '#000000')).toBeGreaterThan(15)
  })
  it('respeita a cor escolhida como principal', () => {
    const sw = [{ hex: '#f0e4e8', weight: 0.5 }, { hex: '#b04a82', weight: 0.3 }, { hex: '#3c6e52', weight: 0.2 }]
    expect(paletteFromColors(sw, 2)['color.brand']).toBe('#3c6e52')
  })
})
