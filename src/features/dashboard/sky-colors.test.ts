import { expect, it } from 'vitest'
import { sceneHour, scenePhase, seasonOf, sunPlace } from './sky-colors'

it('a estação segue o hemisfério sul', () => {
  expect(['2026-12-28', '2026-04-10', '2026-07-15', '2026-10-01'].map((d) => seasonOf(d))).toEqual(['verao', 'outono', 'inverno', 'primavera'])
  expect(seasonOf('2026-12-20')).toBe('primavera')
  expect(seasonOf('2026-12-28', false)).toBe('inverno')
})
it('o sol só aparece de dia', () => {
  expect(sunPlace(12, 880)).not.toBeNull()
  expect(sunPlace(22, 880)).toBeNull()
})
it('a Lua da paisagem é sempre uma das 8 fases, a mesma do nome', () => {
  expect([0.02, 0.11, 0.26, 0.4, 0.5, 0.6, 0.74, 0.88, 0.97].map(scenePhase)).toEqual([0, 0.16, 0.25, 0.365, 0.5, 0.635, 0.75, 0.84, 0])
})
it('o pôr do sol da paisagem é na hora do sol de verdade', () => {
  expect(sceneHour(19, '2026-12-28T05:20', '2026-12-28T19:00')).toBeCloseTo(18.4)
  expect(sceneHour(17.5, '2026-06-20T06:40', '2026-06-20T17:30')).toBeCloseTo(18.4)
  expect(sceneHour(14, null, null)).toBe(14)
})
