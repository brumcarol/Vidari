import { afterEach, describe, expect, it } from 'vitest'
import { dateShort, dayMonth, DEFAULT_REGION, formatHM, inWeekOrder, regionPrefs, setRegionPrefs, startOfWeekISO, weekLead } from './format'

afterEach(() => void setRegionPrefs(DEFAULT_REGION))

describe('preferências de horário e data (Configurações)', () => {
  it('padrão: 24 h, semana no domingo, data com números', () => {
    expect(regionPrefs()).toEqual(DEFAULT_REGION)
    expect(formatHM('08:05')).toBe('08:05')
    expect(formatHM('14:30:00')).toBe('14:30')
    expect(startOfWeekISO('2026-12-23')).toBe('2026-12-20') // quarta → domingo
    expect(dayMonth('2026-12-03')).toBe('03/12')
    expect(dateShort('2025-01-14', '2026-12-21')).toBe('14/01/2025')
  })
  it('12 horas', () => {
    setRegionPrefs({ ...DEFAULT_REGION, hour12: true })
    expect(formatHM('00:15')).toBe('12:15 am')
    expect(formatHM('09:00')).toBe('9:00 am')
    expect(formatHM('12:00')).toBe('12:00 pm')
    expect(formatHM('23:45')).toBe('11:45 pm')
  })
  it('semana começando na segunda', () => {
    expect(setRegionPrefs({ ...DEFAULT_REGION, weekStart: 1 })).toBe(true)
    expect(startOfWeekISO('2026-12-23')).toBe('2026-12-21')
    expect(startOfWeekISO('2026-12-27')).toBe('2026-12-21') // domingo é o último dia
    expect(weekLead('2026-12-01')).toBe(1) // 1º de dezembro de 2026 é terça
    expect(inWeekOrder(['D', 'S', 'T', 'Q', 'Q', 'S', 'Sa'])).toEqual(['S', 'T', 'Q', 'Q', 'S', 'Sa', 'D'])
  })
  it('data com o mês escrito', () => {
    setRegionPrefs({ ...DEFAULT_REGION, dateStyle: 'texto' })
    expect(dayMonth('2026-12-03')).toBe('3 dez')
    expect(dateShort('2025-01-14', '2026-12-21')).toBe('14 jan 2025')
  })
  it('ignora valores estranhos e não muda à toa', () => {
    expect(setRegionPrefs({ hour12: 'sim' as never, weekStart: 5 as never })).toBe(false)
  })
})
