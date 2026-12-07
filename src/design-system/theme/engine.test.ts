import { describe, expect, it } from 'vitest'
import { DEFAULT_TOKENS } from '../tokens/definitions'
import { PRESETS } from '../tokens/presets'
import { contrastRatio, findConflicts, menuColor, planSave, resolveTokens, tokensToStyle } from './engine'
import type { AppearanceLayer } from './types'

const layer = (scope: 'global' | 'page', pageKey: string | null, tokens: Record<string, string>): AppearanceLayer => ({
  id: `${scope}-${pageKey}`, scope, pageKey, tokens, createdAt: '', updatedAt: '',
})

describe('motor de aparência', () => {
  it('aplica camadas na ordem padrão → global → página → rascunho', () => {
    const layers = [layer('global', null, { 'font.body': 'inter', 'color.bg': '#000000' }), layer('page', 'estudos', { 'font.body': 'lora' })]
    expect(resolveTokens(layers, null)['font.body']).toBe('inter')
    expect(resolveTokens(layers, 'estudos')['font.body']).toBe('lora')
    expect(resolveTokens(layers, 'estudos')['color.bg']).toBe('#000000')
    expect(resolveTokens(layers, 'estudos', { 'font.body': 'cinzel' })['font.body']).toBe('cinzel')
    expect(resolveTokens([], 'casa')).toEqual(DEFAULT_TOKENS)
  })

  it('alteração global detecta exceções de página e as mantém por padrão', () => {
    const layers = [layer('page', 'estudos', { 'font.body': 'lora' })]
    const changes = { 'font.body': 'inter' }
    expect(findConflicts(layers, changes, { mode: 'global' })).toEqual([{ pageKey: 'estudos', keys: ['font.body'] }])
    const keep = planSave(layers, changes, { mode: 'global' }, 'keep')
    expect(keep).toEqual([{ scope: 'global', pageKey: null, tokens: { 'font.body': 'inter' } }])
  })

  it('com "substituir", remove o token das páginas em conflito', () => {
    const layers = [layer('page', 'estudos', { 'font.body': 'lora', 'color.bg': '#111111' })]
    const writes = planSave(layers, { 'font.body': 'inter' }, { mode: 'global' }, 'replace')
    expect(writes).toContainEqual({ scope: 'page', pageKey: 'estudos', tokens: { 'color.bg': '#111111' } })
  })

  it('salva em várias páginas sem tocar nas outras', () => {
    const writes = planSave([], { 'menu.bg': '#ffeeff' }, { mode: 'pages', pages: ['casa', 'beleza'] })
    expect(writes.map((w) => w.pageKey)).toEqual(['casa', 'beleza'])
    expect(writes.every((w) => w.scope === 'page' && w.tokens['menu.bg'] === '#ffeeff')).toBe(true)
  })

  it('remove da camada valores iguais ao herdado', () => {
    const writes = planSave([], { 'color.bg': DEFAULT_TOKENS['color.bg']! }, { mode: 'global' })
    expect(writes[0]!.tokens).toEqual({})
  })

  it('paletas prontas nunca alteram cores dos pilares ou status', () => {
    for (const p of PRESETS) {
      expect(Object.keys(p.tokens).some((k) => k.startsWith('pillar.') || k.startsWith('status.'))).toBe(false)
    }
  })

  it('converte tokens em variáveis CSS e atributos', () => {
    const { vars, data } = tokensToStyle({ 'color.brand': '#b04a82', 'button.style': 'outline', 'font.display': 'cormorant' })
    expect(vars['--v-brand']).toBe('#b04a82')
    expect(vars['--font-display']).toContain('Cormorant')
    expect(data.buttons).toBe('outline')
  })

  it('calcula contraste', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 0)
    expect(contrastRatio(DEFAULT_TOKENS['color.ink']!, DEFAULT_TOKENS['color.bg']!)).toBeGreaterThan(7)
  })
})

describe('cor do menu (Branco, Lavanda, Escuro, Cor livre)', () => {
  it('Branco acompanha os blocos; Cor livre usa o fundo escolhido', () => {
    expect(menuColor('#ffffff', '#000000', false, 'branco')).toBe('#ffffff')
    expect(menuColor('#ffffff', '#000000', false, undefined)).toBe('#ffffff')
    expect(menuColor('#ffffff', '#000000', false, 'livre', '#abcdef')).toBe('#abcdef')
  })
  it('Lavanda é um tom clarinho da cor principal e Escuro deixa o texto claro legível', () => {
    const lav = menuColor('#ffffff', '#000000', false, 'lavanda', undefined, '#6b4c9a')
    expect(lav).not.toBe('#ffffff')
    expect(contrastRatio('#231a33', lav)).toBeGreaterThan(10)
    const dark = menuColor('#ffffff', '#000000', false, 'escuro', undefined, '#6b4c9a')
    expect(contrastRatio('#f3eff8', dark)).toBeGreaterThan(10)
  })
  it('vira a variável --v-menu', () => {
    const { vars, data } = tokensToStyle({ ...DEFAULT_TOKENS, 'menu.tone': 'escuro' })
    expect(data.menutone).toBe('escuro')
    expect(vars['--v-menu']).not.toBe(DEFAULT_TOKENS['card.bg'])
  })
})
