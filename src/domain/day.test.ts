import { describe, expect, it } from 'vitest'
import { isBeautyRoutine, isOwnModuleRoutine } from './day'

describe('Rotina geral sem Casa e Beleza (13/12)', () => {
  it('Casa e Beleza saem da Rotina; Beleza com mini rotina fica', () => {
    expect(isOwnModuleRoutine({ houseTaskId: '00000000-0000-4000-8000-000000000001', pillar: null })).toBe(true)
    expect(isBeautyRoutine({ pillar: 'beleza' })).toBe(true)
    expect(isOwnModuleRoutine({ pillar: 'beleza', steps: [{ id: 'a', title: '', miniId: '00000000-0000-4000-8000-000000000002' }] })).toBe(false)
    expect(isOwnModuleRoutine({ pillar: 'saude' })).toBe(false)
  })
})
