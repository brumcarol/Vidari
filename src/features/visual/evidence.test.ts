import { describe, expect, it } from 'vitest'
import type { VisualAnswer, VisualLibraryEntry } from '@/domain/entities'
import { allEvidence, colorTraits } from './evidence'
import { STAGES, TESTS, questionById, visibleQuestions } from './content/journey'
import { TRAITS } from './content/traits'
import { STYLES } from './content/styles'
import { TERMS } from './content/terms'

const ans = (question: string, p: Partial<VisualAnswer>): VisualAnswer =>
  ({ id: question, userId: 'u', createdAt: '', updatedAt: '', deletedAt: null, stage: 'x', question, choice: null, choices: [], text: null, data: {}, ...p }) as VisualAnswer

describe('conteúdo da Jornada', () => {
  it('tem mais de 7 etapas e ids únicos', () => {
    expect(STAGES.length).toBeGreaterThan(7)
    const ids = [...STAGES.flatMap((s) => s.questions.map((q) => q.id)), ...TESTS.map((t) => t.id)]
    expect(new Set(ids).size).toBe(ids.length)
  })
  it('todo traço usado nas perguntas tem frase de hipótese', () => {
    const keys = new Set<string>()
    for (const q of [...STAGES.flatMap((s) => s.questions), ...TESTS]) {
      if (q.kind === 'react') q.traits.forEach((t) => keys.add(t))
      if (q.kind === 'pick') q.options.forEach((o) => (o.traits ?? []).forEach((t) => keys.add(t)))
      if (q.kind === 'scale') [...q.lt, ...q.rt].forEach((t) => keys.add(t))
    }
    const missing = [...keys].filter((k) => !k.startsWith('st:') && !TRAITS[k])
    expect(missing).toEqual([])
  })
  it('estilos e termos têm chaves únicas', () => {
    expect(new Set(STYLES.map((s) => s.key)).size).toBe(STYLES.length)
    expect(new Set(TERMS.map((t) => t.key)).size).toBe(TERMS.length)
  })
  it('perguntas adaptativas aparecem só quando faz sentido', () => {
    const stage = STAGES.find((s) => s.questions.some((q) => q.showIf))!
    const all = stage.questions.length
    expect(visibleQuestions(stage, () => undefined).length).toBeLessThan(all)
  })
})

describe('pistas', () => {
  it('cores viram traços de temperatura e família', () => {
    expect(colorTraits('#e07a5f')).toContain('quentes')
    expect(colorTraits('#3a7bd5')).toContain('frias')
  })
  it('estilo marcado “Gostei” na Biblioteca conta a favor; “Quero explorar” não conta', () => {
    const lib = [
      { kind: 'estilo', builtinKey: 'romantico', mark: 'gostei' },
      { kind: 'estilo', builtinKey: 'boho', mark: 'explorar' },
    ] as VisualLibraryEntry[]
    expect(allEvidence([], lib)).toEqual([{ key: 'st:romantico', weight: 2, from: 'lib:romantico' }])
  })
  it('resposta de reação vira pista', () => {
    const react = [...STAGES.flatMap((s) => s.questions), ...TESTS].find((q) => q.kind === 'react')!
    expect(questionById(react.id)).toBeTruthy()
    const ev = allEvidence([ans(react.id, { choice: 'gosto' })], [])
    expect(ev.length).toBeGreaterThan(0)
    expect(ev.every((e) => e.weight === 2)).toBe(true)
  })
})
