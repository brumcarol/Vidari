import { describe, expect, it } from 'vitest'
import { autoPalette, DEFAULT_NIGHT, isNightHour, paletteChoices } from './auto-scheme'
import { isDarkColor, readableOn, resolveTokens, tokensToStyle } from './engine'
import { PRESETS } from '../tokens/presets'
import { FONT_OPTIONS, fontChoices } from '../tokens/fonts'

const preset = (id: string) => PRESETS.find((p) => p.id === id)!

describe('modo automático', () => {
  it('é noite das 18h às 5h59 (Brasília)', () => {
    expect([5, 6, 12, 17, 18, 23, 0].map(isNightHour)).toEqual([true, false, false, false, true, true, true])
  })

  it('desligado não muda nada; ligado usa a paleta do dia ou da noite', () => {
    const choices = paletteChoices([])
    expect(autoPalette({}, true, choices)).toBeUndefined()
    const global = { 'scheme.auto': 'on', 'scheme.day': 'nuvem', 'scheme.night': 'berinjela-escura' }
    expect(autoPalette(global, false, choices)).toEqual(preset('nuvem').tokens)
    expect(autoPalette(global, true, choices)).toEqual(preset('berinjela-escura').tokens)
  })

  it('paleta apagada volta para a padrão', () => {
    expect(autoPalette({ 'scheme.auto': 'on', 'scheme.night': 'nao-existe' }, true, paletteChoices([]))).toEqual(preset(DEFAULT_NIGHT).tokens)
  })

  it('reconhece paleta própria escura pela cor do fundo', () => {
    const [mine] = paletteChoices([{ id: 'x', name: 'Minha', tokens: { 'color.bg': '#101010', 'pillar.beleza': '#000000' } }]).filter((c) => c.mine)
    expect(mine!.scheme).toBe('dark')
    expect(mine!.tokens).toEqual({ 'color.bg': '#101010' })
  })

  it('a paleta automática fica entre a global e a exceção da página', () => {
    const layers: { scope: 'global' | 'page'; pageKey: string | null; tokens: Record<string, string> }[] = [
      { scope: 'global', pageKey: null, tokens: { 'color.bg': '#ffffff' } },
      { scope: 'page', pageKey: 'estudos', tokens: { 'color.brand': '#123456' } },
    ]
    const t = resolveTokens(layers, 'estudos', undefined, { 'color.bg': '#000000', 'color.brand': '#999999' })
    expect(t['color.bg']).toBe('#000000')
    expect(t['color.brand']).toBe('#123456')
  })
})

describe('paletas escuras', () => {
  it('há 21 escuras (10 clássicas + 11 temáticas) e todas têm fundo escuro; as claras têm fundo claro', () => {
    expect(PRESETS.filter((p) => p.scheme === 'dark')).toHaveLength(21)
    for (const p of PRESETS) expect(isDarkColor(p.tokens['color.bg']!)).toBe(p.scheme === 'dark')
  })

  it('no escuro, pilares e status ficam mais claros e legíveis', () => {
    const night = preset('noite-de-lua-escura').tokens
    const { vars, data } = tokensToStyle({ ...night, 'pillar.espiritualidade': '#9b3f96', 'status.atrasado': '#a3122e' })
    expect(data.scheme).toBe('dark')
    expect(vars['--v-pillar-espiritualidade']).not.toBe('#9b3f96')
    expect(vars['--v-status-atrasado']).toBe(readableOn('#a3122e', night['card.bg']!))
    const light = tokensToStyle({ ...preset('lilas').tokens, 'pillar.espiritualidade': '#9b3f96' })
    expect(light.data.scheme).toBe('light')
    expect(light.vars['--v-pillar-espiritualidade']).toBe('#9b3f96')
  })
})

describe('fontes', () => {
  it('têm ids únicos e listas separadas para títulos e textos', () => {
    expect(new Set(FONT_OPTIONS.map((f) => f.id)).size).toBe(FONT_OPTIONS.length)
    expect(fontChoices('title').length).toBeGreaterThanOrEqual(18)
    expect(fontChoices('text').length).toBeGreaterThanOrEqual(16)
    expect(fontChoices('title').some((f) => f.value === 'manrope')).toBe(false)
    expect(fontChoices('title', 'manrope').some((f) => f.value === 'manrope')).toBe(true)
  })
})
