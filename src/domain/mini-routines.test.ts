import { describe, expect, it } from 'vitest'
import type { MiniRoutine } from './entities'
import { durationLabel, leafKeys, miniStepCount, nestableMinis, nodeDone, routineMinutes, stepTree, toggleStep } from './mini-routines'

const base = { createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z', position: 0 }
const skin: MiniRoutine = {
  id: '11111111-1111-4111-8111-111111111111',
  title: 'Skincare da manhã',
  pillar: 'beleza',
  steps: [
    { id: 's1', title: 'Lavar o rosto', product: 'sabonete', minutes: 2 },
    { id: 's2', title: 'Hidratante', product: 'gel-creme', minutes: 3 },
  ],
  ...base,
}
const manha: MiniRoutine = {
  id: '22222222-2222-4222-8222-222222222222',
  title: 'Manhã',
  steps: [
    { id: 'm1', title: 'Escovar os dentes', minutes: 3 },
    { id: 'm2', title: '', miniId: skin.id },
  ],
  ...base,
}
const minis = [skin, manha]

describe('árvore de passos', () => {
  it('abre as mini rotinas e soma os minutos', () => {
    const t = stepTree([{ id: 'a', title: 'Meditar', minutes: 10 }, { id: 'b', title: '', miniId: manha.id }], minis)
    expect(t.map((n) => n.title)).toEqual(['Meditar', 'Manhã'])
    expect(t[1]!.minutes).toBe(8)
    expect(leafKeys(t)).toEqual(['a', 'b/m1', 'b/m2/s1', 'b/m2/s2'])
  })
  it('para no limite de 2 níveis e corta voltas', () => {
    const loop: MiniRoutine = { ...manha, id: '33333333-3333-4333-8333-333333333333', steps: [{ id: 'x', title: '', miniId: '33333333-3333-4333-8333-333333333333' }, { id: 'y', title: 'Passo', minutes: 1 }] }
    const t = stepTree([{ id: 'a', title: '', miniId: loop.id }], [loop])
    expect(leafKeys(t)).toEqual(['a/y'])
    const deep = stepTree([{ id: 'a', title: '', miniId: manha.id }], minis, 1)
    expect(leafKeys(deep)).toEqual(['a/m1'])
  })
  it('mini rotina apagada e passo sem nome somem', () => {
    expect(stepTree([{ id: 'a', title: '', miniId: '44444444-4444-4444-8444-444444444444' }, { id: 'b', title: '  ' }], minis)).toEqual([])
  })
})

describe('check dos passos', () => {
  const t = stepTree([{ id: 'a', title: 'Meditar', minutes: 10 }, { id: 'b', title: '', miniId: skin.id }], minis)
  it('marcar a mini rotina marca todos os passos dela', () => {
    const r = toggleStep(t, ['a'], t[1]!, true)
    expect(r.stepsDone).toEqual(['a', 'b/s1', 'b/s2'])
    expect(r.done).toBe(true)
    expect(nodeDone(t[1]!, new Set(r.stepsDone))).toBe(true)
  })
  it('desmarcar um passo tira o feito da atividade', () => {
    const r = toggleStep(t, ['a', 'b/s1', 'b/s2'], t[1]!.children[0]!, false)
    expect(r.stepsDone).toEqual(['a', 'b/s2'])
    expect(r.done).toBe(false)
  })
})

describe('duração e aninhamento', () => {
  it('fim − início, ou a soma dos passos', () => {
    const t = stepTree([{ id: 'b', title: '', miniId: skin.id }], minis)
    expect(routineMinutes({ startTime: '07:00', endTime: '07:40' }, t)).toBe(40)
    expect(routineMinutes({ startTime: '07:00' }, t)).toBe(5)
    expect(durationLabel(5)).toBe('5 min')
    expect(durationLabel(60)).toBe('1 h')
    expect(durationLabel(70)).toBe('1 h 10')
    expect(durationLabel(0)).toBe('')
  })
  it('dentro de uma mini rotina só entram as que têm apenas passos, e nunca ela mesma', () => {
    expect(nestableMinis(minis, skin).map((m) => m.title)).toEqual([])
    expect(nestableMinis(minis, manha).map((m) => m.title)).toEqual(['Skincare da manhã'])
    expect(nestableMinis(minis).length).toBe(2)
    expect(miniStepCount(manha, minis)).toBe(3)
  })
})
