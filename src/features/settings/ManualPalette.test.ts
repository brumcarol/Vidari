import { describe, expect, it } from 'vitest'
import { DEFAULT_TOKENS } from '@/design-system/tokens/definitions'
import { paletteContrast, PALETTE_ELEMENTS } from './ManualPalette'
import { PALETTE_KEYS } from '@/design-system/tokens/presets'

describe('paleta à mão', () => {
  it('as cores padrão são boas de ler e o texto claro no fundo claro avisa', () => {
    expect(paletteContrast(DEFAULT_TOKENS)).toEqual([])
    expect(paletteContrast({ ...DEFAULT_TOKENS, 'color.ink': '#eeeeee' }).length).toBeGreaterThan(0)
  })
  it('todo elemento guardado na paleta aparece no editor', () => {
    expect(PALETTE_ELEMENTS.map((e) => e.key).sort()).toEqual([...PALETTE_KEYS].sort())
  })
})
