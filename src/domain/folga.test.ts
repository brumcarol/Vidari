import { describe, expect, it } from 'vitest'
import { FOLGA_FALLBACK, folgaOn, toggleFolga, toggleFolgaWeekday } from './folga'

// 2026-12-06 é domingo
describe('folgas', () => {
  it('dia fixo da semana', () => {
    const p = { ...FOLGA_FALLBACK, ...toggleFolgaWeekday(FOLGA_FALLBACK, 0) }
    expect(folgaOn(p, '2026-12-06')).toBe('fixa')
    expect(folgaOn(p, '2026-12-07')).toBeNull()
  })
  it('marca e desmarca um dia comum', () => {
    const p = { ...FOLGA_FALLBACK, ...toggleFolga(FOLGA_FALLBACK, '2026-12-08') }
    expect(folgaOn(p, '2026-12-08')).toBe('marcada')
    const q = { ...p, ...toggleFolga(p, '2026-12-08') }
    expect(folgaOn(q, '2026-12-08')).toBeNull()
  })
  it('tira a folga de um dia fixo só naquela data e devolve depois', () => {
    const p = { ...FOLGA_FALLBACK, weekdays: [0] }
    const q = { ...p, ...toggleFolga(p, '2026-12-06') }
    expect(folgaOn(q, '2026-12-06')).toBeNull()
    expect(folgaOn(q, '2026-12-13')).toBe('fixa')
    const r = { ...q, ...toggleFolga(q, '2026-12-06') }
    expect(folgaOn(r, '2026-12-06')).toBe('fixa')
  })
})
