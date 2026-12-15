import { describe, expect, it } from 'vitest'
import { colorName, compareSnapshots, contrastRatio, describePalette, harmony, hexToHsl, hslToHex, hypotheses, inkOn, isHex, leanings, lightnessScale, matches, normHex, reactionEvidence, temperature } from './visual'

describe('cores', () => {
  it('lê e normaliza HEX', () => {
    expect(isHex('#a1b2c3')).toBe(true)
    expect(isHex('a1b2c3')).toBe(false)
    expect(normHex('abc')).toBe('#aabbcc')
    expect(normHex('#B5838D')).toBe('#b5838d')
    expect(normHex('nada')).toBeNull()
  })
  it('HEX ↔ HSL volta para a mesma cor', () => {
    for (const h of ['#b5838d', '#1f3a5f', '#ffffff', '#000000', '#2a9d8f']) expect(hslToHex(hexToHsl(h))).toBe(h)
  })
  it('contraste e cor do texto', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 0)
    expect(inkOn('#ffffff')).not.toBe('#ffffff')
    expect(inkOn('#000000')).toBe('#ffffff')
  })
  it('temperatura', () => {
    expect(temperature('#e07a5f')).toBe('quente')
    expect(temperature('#3a7bd5')).toBe('fria')
    expect(temperature('#808080')).toBe('neutra')
  })
  it('harmonias: complementar fica do outro lado da roda', () => {
    const [a, b] = harmony('#ff0000', 'complementar')
    expect(a).toBe('#ff0000')
    expect(Math.round(hexToHsl(b!).h)).toBe(180)
    expect(harmony('#ff0000', 'triade')).toHaveLength(3)
  })
  it('escala de claridade vai do escuro ao claro', () => {
    const sc = lightnessScale('#b5838d', 5).map((h) => hexToHsl(h).l)
    expect(sc).toEqual([...sc].sort((a, b) => a - b))
  })
  it('nome aproximado em português', () => {
    expect(colorName('#000000')).toBe('preto')
    expect(colorName('#1f3a5f')).toBe('azul-marinho')
  })
  it('descrição da paleta é neutra (nada de "fica bem")', () => {
    const d = describePalette(['#e07a5f', '#c9a227', '#f28c5b']).join(' ')
    expect(d).toContain('quentes')
    expect(d).not.toMatch(/fica bem|combina com você/i)
    expect(describePalette([])).toEqual([])
  })
})

describe('hipóteses', () => {
  it('só aparece com peso ≥ 3 vindo de pelo menos 2 respostas diferentes', () => {
    const one = reactionEvidence('gosto', ['curvas'], 'q1')
    expect(hypotheses([...one, ...reactionEvidence('gosto', ['curvas'], 'q1')], new Set())).toEqual([])
    const two = [...one, ...reactionEvidence('talvez', ['curvas'], 'q2')]
    expect(hypotheses(two, new Set()).map((h) => h.key)).toEqual(['curvas'])
  })
  it('“não gosto” pesa contra e o que ela já respondeu não volta', () => {
    const ev = [...reactionEvidence('gosto', ['a'], 'q1'), ...reactionEvidence('gosto', ['a'], 'q2'), ...reactionEvidence('nao_gosto', ['a'], 'q3')]
    expect(hypotheses(ev, new Set())).toEqual([])
    const ev2 = [...reactionEvidence('gosto', ['b'], 'q1'), ...reactionEvidence('gosto', ['b'], 'q2')]
    expect(hypotheses(ev2, new Set(['b']))).toEqual([])
  })
  it('"Não sei" e "Pulei" não contam', () => {
    expect(reactionEvidence('nao_sei', ['x'], 'q')).toEqual([])
    expect(reactionEvidence('pulei', ['x'], 'q')).toEqual([])
  })
  it('tendências: gostos e recusas', () => {
    const l = leanings([...reactionEvidence('gosto', ['a'], 'q1'), ...reactionEvidence('nao_gosto', ['b'], 'q2')])
    expect(l.likes).toEqual(['a'])
    expect(l.dislikes).toEqual(['b'])
  })
})

describe('evolução', () => {
  it('compara dois momentos: o que entrou, saiu e ficou', () => {
    const c = compareSnapshots(
      { profile: [{ topic: 'cores', text: 'Gosto de verde' }], palettes: [{ name: 'A', colors: ['#111111', '#222222'] }], styles: [{ name: 'Boho', mark: 'gostei' }] },
      { profile: [{ topic: 'cores', text: 'Gosto de verde' }, { topic: 'formas', text: 'Curvas' }], palettes: [{ name: 'B', colors: ['#222222', '#333333'] }], styles: [] },
    )
    expect(c.profile.added.map((x) => x.text)).toEqual(['Curvas'])
    expect(c.profile.kept).toHaveLength(1)
    expect(c.colors.added).toEqual(['#333333'])
    expect(c.colors.removed).toEqual(['#111111'])
    expect(c.styles.removed.map((x) => x.name)).toEqual(['Boho'])
  })
})

describe('busca', () => {
  it('sem acento e sem maiúsculas', () => {
    expect(matches('romantico', 'Romântico')).toBe(true)
    expect(matches('', 'x')).toBe(true)
    expect(matches('azul', null, 'verde')).toBe(false)
  })
})
