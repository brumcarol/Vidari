import { describe, expect, it } from 'vitest'
import { moonDay, moonLongitude, moonSign, moonDayLabel, moonIllumination, moonInfo, moonPhase, nextPhaseAt, phaseStartsBetween, principalPhasesBetween } from './moon'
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

describe('as 8 fases por dia', () => {
  it('dezembro de 2026: cada fase começa no dia exato; nova e cheia duram 1 dia', () => {
    expect(phaseStartsBetween('2026-12-01', '2026-12-31')).toEqual([
      { date: '2026-12-01', name: 'Quarto minguante' },
      { date: '2026-12-04', name: 'Lua minguante' },
      { date: '2026-12-08', name: 'Lua nova' },
      { date: '2026-12-09', name: 'Lua crescente' },
      { date: '2026-12-17', name: 'Quarto crescente' },
      { date: '2026-12-20', name: 'Crescente gibosa' },
      { date: '2026-12-23', name: 'Lua cheia' },
      { date: '2026-12-24', name: 'Minguante gibosa' },
      { date: '2026-12-30', name: 'Quarto minguante' },
    ])
  })
  it('horários exatos de dezembro de 2026 (Brasília), com erro de menos de 2 minutos', () => {
    const exact = principalPhasesBetween('2026-12-01', '2026-12-31', toISODateInTZ)
    const near = (iso: string, at: string) => expect(Math.abs((exact.get(iso)?.at.getTime() ?? 0) - Date.parse(at))).toBeLessThan(2 * 60_000)
    near('2026-12-08', '2026-12-08T21:52:00-03:00')
    near('2026-12-17', '2026-12-17T02:43:00-03:00')
    near('2026-12-23', '2026-12-23T22:28:00-03:00')
    near('2026-12-30', '2026-12-30T16:00:00-03:00')
  })
  it('conta o dia da fase e mostra o horário exato da fase principal', () => {
    const exact = principalPhasesBetween('2026-12-01', '2026-12-31', toISODateInTZ)
    const d = moonDay('2026-12-23', exact)
    expect(d).toMatchObject({ name: 'Lua cheia', dayOfPhase: 1, isStart: true })
    expect(moonDayLabel(d, () => '22:28')).toBe('Lua cheia · Lua cheia exata às 22:28 · 100% iluminada')
    expect(moonDay('2026-12-25')).toMatchObject({ name: 'Minguante gibosa', dayOfPhase: 2 })
    expect(moonDayLabel(moonDay('2026-12-20'), () => '')).toMatch(/^1º dia: Crescente gibosa · \d+% iluminada$/)
  })
})

describe('signo da Lua', () => {
  it('Lua nova de 6/1/2000 em Capricórnio (junto do Sol, ~285°)', () => {
    const lon = moonLongitude(new Date('2000-01-06T18:14:00Z'))
    expect(Math.abs(lon - 285.6)).toBeLessThan(1.5)
    expect(moonSign(new Date('2000-01-06T18:14:00Z')).name).toBe('Capricórnio')
  })
  it('Lua cheia de 23/4/2024 em Escorpião (~4°)', () => {
    expect(moonSign(new Date('2024-04-23T23:49:00Z')).name).toBe('Escorpião')
    expect(Math.abs(moonLongitude(new Date('2024-04-23T23:49:00Z')) - 214)).toBeLessThan(1.5)
  })
})
