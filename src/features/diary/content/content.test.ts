import { describe, expect, it } from 'vitest'
import { loadJourney, LOADERS } from './index'
import { JOURNEYS } from './journeys'
import { promptsOf, STEPS } from './types'
import { REFLECTION_THEMES, reflectionOf } from './reflections'

describe('Diário: conteúdo das jornadas', () => {
  it('tem 20 jornadas, cada uma com 14 a 16 capítulos e um arquivo de texto', () => {
    expect(JOURNEYS).toHaveLength(20)
    expect(new Set(JOURNEYS.map((j) => j.key)).size).toBe(20)
    for (const j of JOURNEYS) {
      expect(j.chapters.length, j.title).toBeGreaterThanOrEqual(14)
      expect(j.chapters.length, j.title).toBeLessThanOrEqual(16)
      expect(LOADERS[j.key], j.key).toBeTypeOf('function')
    }
    expect(JOURNEYS[0]!.chapters).toHaveLength(16)
  })

  for (const j of JOURNEYS)
    it(`${j.n}. ${j.title}: todos os capítulos com as 6 etapas`, async () => {
      const chapters = await loadJourney(j.key)
      expect(chapters.map((c) => c.title)).toEqual(j.chapters)
      for (const c of chapters) {
        const where = `${j.title} › ${c.title}`
        expect(c.prep.length, where).toBeGreaterThan(0)
        expect(c.context.length, where).toBeGreaterThanOrEqual(2)
        expect(c.questions.length, where).toBeGreaterThanOrEqual(5)
        expect(c.exercise.length, where).toBeGreaterThan(0)
        expect(c.exercisePrompts.length, where).toBeGreaterThan(0)
        expect(c.integration.length, where).toBeGreaterThan(0)
        expect(c.closing.length, where).toBeGreaterThan(0)
        for (const s of STEPS) if (s.id !== 'ctx') expect(promptsOf(c, s.id).length, `${where} › ${s.label}`).toBeGreaterThan(0)
        expect([...c.questions, ...c.integration].every((q) => q.length > 10), where).toBe(true)
      }
    })
})

describe('Diário: reflexão do dia', () => {
  it('tem os 12 temas e muda de tema a cada dia', () => {
    expect(REFLECTION_THEMES).toHaveLength(12)
    expect(reflectionOf('2026-12-14').theme.key).not.toBe(reflectionOf('2026-12-15').theme.key)
    expect(reflectionOf('2026-12-14')).toEqual(reflectionOf('2026-12-14'))
    expect(reflectionOf('2026-12-14', 1).q).not.toBe(reflectionOf('2026-12-14').q)
  })
})
