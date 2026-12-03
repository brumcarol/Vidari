import { describe, expect, it } from 'vitest'
import { moonIllumination, moonInfo, moonPhase, nextPhaseAt, principalPhasesBetween } from './moon'
import { toISODateInTZ } from './format'

describe('fase da Lua', () => {
  it('Lua cheia do eclipse lunar de 3/3/2026 está ~100% iluminada', () => {
    expect(moonIllumination(moonPhase(new Date('2026-03-03T11:33:00Z')))).toBeGreaterThanOrEqual(99)
    expect(moonInfo(new Date('2026-03-03T11:33:00Z')).name).toBe('Lua cheia')
  })
  it('Lua nova do eclipse solar de 12/8/2026 está ~0% iluminada', () => {
    expect(moonIllumination(moonPhase(new Date('2026-08-12T17:46:00Z')))).toBeLessThanOrEqual(1)
  })
  it('crescente antes da cheia, minguante depois', () => {
    expect(moonInfo(new Date('2026-02-25T12:00:00Z')).waxing).toBe(true)
    expect(moonInfo(new Date('2026-03-08T12:00:00Z')).waxing).toBe(false)
  })
  it('encontra o horário da próxima cheia com precisão de minutos', () => {
    const at = nextPhaseAt(180, new Date('2026-02-20T00:00:00Z'))
    expect(Math.abs(at.getTime() - Date.parse('2026-03-03T11:38:00Z'))).toBeLessThan(30 * 60_000)
  })
  it('lista as fases principais de um mês no fuso de Brasília', () => {
    const m = principalPhasesBetween('2026-03-01', '2026-03-31', toISODateInTZ)
    expect(m.get('2026-03-03')?.name).toBe('Lua cheia')
    expect([...m.values()].map((x) => x.name)).toEqual(['Lua cheia', 'Quarto minguante', 'Lua nova', 'Quarto crescente'])
  })
})
