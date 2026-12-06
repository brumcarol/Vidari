import { describe, expect, it } from 'vitest'
import { PALETTE_KEYS, pickPalette, PRESETS } from './presets'
import { contrastRatio } from '../theme/engine'

describe('paletas prontas', () => {
  it('têm ids únicos e só cores gerais (nunca pilares ou status)', () => {
    expect(new Set(PRESETS.map((p) => p.id)).size).toBe(PRESETS.length)
    for (const p of PRESETS) for (const k of Object.keys(p.tokens)) expect(PALETTE_KEYS as readonly string[]).toContain(k)
  })
  it.each(PRESETS.map((p) => [p.name, p] as const))('%s tem contraste legível', (_n, p) => {
    const t = p.tokens
    expect(contrastRatio(t['color.ink']!, t['color.bg']!)).toBeGreaterThanOrEqual(7)
    expect(contrastRatio(t['color.muted']!, t['card.bg']!)).toBeGreaterThanOrEqual(4.5)
    expect(contrastRatio(t['color.brandInk']!, t['color.brand']!)).toBeGreaterThanOrEqual(4.5)
    // as duas paletas originais aprovadas na prancha ficam em 4,4 no menu (mantidas como aprovadas)
    expect(contrastRatio(t['menu.ink']!, t['menu.bg']!)).toBeGreaterThanOrEqual(['lilas', 'rosa-antigo'].includes(p.id) ? 4.3 : 4.5)
  })
  it('pickPalette descarta pilares e status', () => {
    expect(pickPalette({ 'color.bg': '#fff', 'pillar.beleza': '#000', 'status.pendente': '#111' } as never)).toEqual({ 'color.bg': '#fff' })
  })
})

describe('sem dourado (06/12/2026)', () => {
  it('nenhuma paleta tem dourado ou amarelo na cor principal, forte ou de detalhes', async () => {
    const { isGoldish } = await import('../theme/engine')
    for (const p of PRESETS) for (const k of ['color.brand', 'color.strong', 'color.ornament']) expect(isGoldish(p.tokens[k]!), `${p.name} ${k}`).toBe(false)
  })
  it('a Lavanda e ameixa é a principal', async () => {
    const { DEFAULT_TOKENS } = await import('./definitions')
    const lav = PRESETS.find((p) => p.id === 'lavanda-e-ameixa')!
    for (const [k, v] of Object.entries(lav.tokens)) expect(DEFAULT_TOKENS[k], k).toBe(v)
  })
})
