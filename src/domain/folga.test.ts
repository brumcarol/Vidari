import { describe, expect, it } from 'vitest'
import { FOLGA_FALLBACK, folgaOn, folgasInMonth, monthGrid, shiftMonth, toggleFolga } from './folga'

describe('folgas', () => {
  it('marca e desmarca um dia', () => {
    const p = { ...FOLGA_FALLBACK, ...toggleFolga(FOLGA_FALLBACK, '2026-12-08') }
    expect(folgaOn(p, '2026-12-08')).toBe(true)
    const q = { ...p, ...toggleFolga(p, '2026-12-08') }
    expect(folgaOn(q, '2026-12-08')).toBe(false)
  })
  it('dias fixos antigos não valem mais', () => {
    const p = { dates: [], weekdays: [0], removed: [] }
    expect(folgaOn(p, '2026-12-06')).toBe(false)
  })
  it('folgas do mês, grade do mês e mês vizinho', () => {
    expect(folgasInMonth({ dates: ['2026-11-30', '2026-12-01', '2026-12-25'] }, '2026-12')).toEqual(['2026-12-01', '2026-12-25'])
    const g = monthGrid('2026-12')
    expect(g.days).toHaveLength(31)
    expect(g.firstWeekday).toBe(2) // 01/12/2026 é terça
    expect(monthGrid('2028-02').days).toHaveLength(29)
    expect(shiftMonth('2026-12', 1)).toBe('2027-01')
    expect(shiftMonth('2026-01', -1)).toBe('2025-12')
  })
})
