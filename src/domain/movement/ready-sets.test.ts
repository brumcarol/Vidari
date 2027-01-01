import { expect, it } from 'vitest'
import type { FitExercise, FitSession } from '../entities'
import { missingSets, READY_SETS, setMoves } from './ready-sets'

const yoga = { id: 'a', name: 'Saudação ao Sol', modality: 'Yoga', items: [] } as unknown as FitSession
it('os dois treinos de postura usam exercícios que existem, sem repetir o que ela já tem', () => {
  for (const s of READY_SETS) expect(setMoves(s).every(Boolean)).toBe(true)
  const r = missingSets([yoga], [{ id: 'meu', name: 'Perdigueiro', modality: 'Postura', media: [], steps: [] } as unknown as FitExercise], {})
  expect(r.sets.map((x) => x.session.items.length)).toEqual([9, 9])
  expect(r.sets.every((x) => x.session.items.some((i) => i.exerciseId === 'meu'))).toBe(true)
  expect(new Set(r.keep.map((k) => k.id)).size).toBe(r.keep.length)
  expect(r.keep.some((k) => k.m.name === 'Perdigueiro')).toBe(false)
})
it('entra uma vez só, e só na conta com os treinos de yoga', () => {
  expect(missingSets([yoga], [], { coluna: true, lombar: true }).sets).toEqual([])
  expect(missingSets([{ ...yoga, name: 'Pernas', modality: 'Musculação' }], [], {}).sets).toEqual([])
})
