import { expect, it } from 'vitest'
import { goodDays } from './good-days'
import type { DayMark } from './day-marks'

const day = (n: number) => `2026-12-${String(n).padStart(2, '0')}`
it('mostra só o que aparece mais nos dias bons, com dias suficientes dos dois lados', () => {
  const best = new Map(Array.from({ length: 12 }, (_, i) => [day(i + 1), { emotion: i < 6 ? 'Calma' : i === 6 ? 'Alegria' : 'Ansiedade' }]))
  const marks = (iso: string): DayMark[] => (iso <= day(6) ? [{ kind: 'treino', items: [] }] : iso === day(12) ? [{ kind: 'filme', items: [] }] : [])
  const r = goodDays(best, marks, [], [], day(1), day(31))
  expect(r).toEqual([{ key: 'treino', label: 'Treino', withDays: 6, withGood: 100, withoutDays: 6, withoutGood: 17 }])
  expect(goodDays(new Map([...best].slice(0, 8)), marks, [], [], day(1), day(31))).toEqual([])
})
