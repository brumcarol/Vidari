import { describe, expect, it } from 'vitest'
import type { VisualAnswer } from '@/domain/entities'
import { answerChanges, currentCycle, cyclesOf, questionsFromLines, withHistory } from './journeyCycles'

const ans = (p: Partial<VisualAnswer>): VisualAnswer => ({ id: 'a', stage: 's', question: 'q', choice: null, choices: [], text: null, data: {}, createdAt: '2026-03-02T10:00:00Z', updatedAt: '2026-03-02T10:00:00Z', ...p }) as VisualAnswer

describe('ciclos da jornada', () => {
  it('sem ciclos guardados, o ciclo 1 começa na primeira resposta', () => {
    const c = cyclesOf({}, [ans({ createdAt: '2026-05-01T00:00:00Z' }), ans({ createdAt: '2026-02-10T00:00:00Z' })], '2026-12-20')
    expect(c).toEqual([{ n: 1, start: '2026-02-10' }])
    expect(currentCycle(c)?.n).toBe(1)
    expect(currentCycle([{ n: 1, start: '2026-01-01', end: '2026-03-01' }])).toBeNull()
  })
  it('compara só o que mudou', () => {
    expect(answerChanges({ a: 'x', b: 'y' }, { a: 'x', b: 'z', c: 'w' })).toEqual([
      { question: 'b', before: 'y', now: 'z' },
      { question: 'c', before: null, now: 'w' },
    ])
  })
  it('perguntas por linha mantêm o id das que já existiam', () => {
    let n = 0
    const q = questionsFromLines('Nova\n  Velha \n\n', [{ id: 'v1', prompt: 'Velha' }], () => `n${++n}`)
    expect(q).toEqual([
      { id: 'n1', prompt: 'Nova' },
      { id: 'v1', prompt: 'Velha' },
    ])
  })
  it('guarda a resposta anterior só quando muda em outro dia', () => {
    const old = ans({ text: 'antes', updatedAt: '2026-03-02T10:00:00Z' })
    const next = { choice: null, choices: [], text: 'depois', data: {} }
    expect(withHistory(old, next, '2026-12-20')).toEqual({ hist: [{ at: '2026-03-02', choice: null, choices: [], text: 'antes', value: null }] })
    expect(withHistory(old, next, '2026-03-02')).toEqual({})
    expect(withHistory(old, { ...next, text: 'antes' }, '2026-12-20')).toEqual({})
  })
})
