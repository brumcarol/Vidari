import { drawSet, IMPROVE, LESSONS, PRACTICE } from './lab'
import { whenText } from './cards'

describe('Laboratório', () => {
  it('cada técnica e exercício tem id único e texto completo', () => {
    for (const list of [LESSONS, IMPROVE]) {
      expect(new Set(list.map((l) => l.id)).size).toBe(list.length)
      for (const l of list) for (const k of ['title', 'what', 'example', 'notice', 'try'] as const) expect(l[k].trim()).not.toBe('')
    }
    expect(new Set(PRACTICE.map((e) => e.id)).size).toBe(PRACTICE.length)
  })
  it('o sorteio traz tema, três palavras diferentes, imagem e sentimento', () => {
    let i = 0
    const seq = [0.1, 0.1, 0.1, 0.5, 0.9, 0.3, 0.7]
    const s = drawSet(() => seq[i++ % seq.length]!)
    expect(s.palavras).toHaveLength(3)
    expect(new Set(s.palavras).size).toBe(3)
    expect(s.tema && s.imagem && s.sentimento).toBeTruthy()
  })
})

describe('whenText', () => {
  it('diz hoje, ontem ou a data', () => {
    const now = new Date(2026, 11, 14, 15, 0)
    expect(whenText(new Date(2026, 11, 14, 9, 5).toISOString(), now)).toBe('hoje, 09:05')
    expect(whenText(new Date(2026, 11, 13, 23, 0).toISOString(), now)).toBe('ontem')
    expect(whenText(new Date(2026, 10, 2).toISOString(), now)).toBe('02/11')
    expect(whenText(new Date(2025, 10, 2).toISOString(), now)).toBe('02/11/2025')
  })
})
