import { expect, it } from 'vitest'
import { scenePhase, seasonOf, sunPlace } from './sky-colors'

it('a estação segue o hemisfério sul', () => {
  expect(['2026-12-28', '2026-04-10', '2026-07-15', '2026-10-01'].map((d) => seasonOf(d))).toEqual(['verao', 'outono', 'inverno', 'primavera'])
  expect(seasonOf('2026-12-20')).toBe('primavera')
  expect(seasonOf('2026-12-28', false)).toBe('inverno')
})
it('o sol só aparece de dia', () => {
  expect(sunPlace(12, 880)).not.toBeNull()
  expect(sunPlace(22, 880)).toBeNull()
})
it('a paisagem nunca mostra a Lua fininha', () => {
  expect([0.02, 0.125, 0.3, 0.5, 0.7, 0.875, 0.97].map(scenePhase)).toEqual([0, 0.25, 0.3, 0.5, 0.7, 0.75, 0])
})
