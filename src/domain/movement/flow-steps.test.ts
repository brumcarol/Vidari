import { expect, it } from 'vitest'
import { buildRun } from '../health'
import type { FitExercise, FitSession } from '../entities'
import { flowSteps, holdOf } from './flow-steps'
import { FLOWS, fillFlows } from './flows'

it('lê quanto tempo ficar na postura', () => {
  expect(holdOf('5 respirações')).toEqual({ breaths: 5, secs: 0 })
  expect(holdOf('1 min de cada lado')).toEqual({ breaths: 0, secs: 60 })
  expect(holdOf('1 min 30 s')).toEqual({ breaths: 0, secs: 90 })
  expect(holdOf('40s')).toEqual({ breaths: 0, secs: 40 })
  expect(holdOf('10 segundos')).toEqual({ breaths: 0, secs: 10 })
  expect(holdOf('8')).toEqual({ breaths: 8, secs: 0 })
  expect(holdOf(null)).toEqual({ breaths: 5, secs: 0 })
})

it('os treinos de yoga viram um fluxo inteiro, com desenho em todas as posturas e os dois lados', () => {
  for (const name of ['Saudação ao Sol', 'Saudação à Lua', 'Balance Flow']) {
    const s = { id: '00000000-0000-4000-8000-000000000001', name, modality: 'Yoga', items: [] } as unknown as FitSession
    const { keep, items } = fillFlows([s], [], {})
    const exs = new Map(keep.map(({ id, m }) => [id, { id, name: m.name, media: [], sets: null } as unknown as FitExercise]))
    const steps = flowSteps(buildRun({ ...s, items: items[0]!.items }, [...exs.values()]), exs)
    const flow = FLOWS.find((f) => f.match.test(name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')))!
    expect(new Set(steps.map((x) => x.entry)).size).toBe(flow.poses.length)
    expect(steps.every((x) => x.m)).toBe(true)
  }
  const run = [{ exerciseId: 'a', itemId: '1', name: 'Minha postura', sets: [{ reps: '', load: '', done: false }], done: false, skipped: false, notes: '', rx: { reps: '3 respirações de cada lado' } }] as never
  expect(flowSteps(run, new Map()).map((x) => [x.side, x.breaths, x.flip])).toEqual([['direito', 3, false], ['esquerdo', 3, true]])
})
