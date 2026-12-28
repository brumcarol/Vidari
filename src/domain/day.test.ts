import { describe, expect, it } from 'vitest'
import { todayISO, addDaysISO } from '@/lib/format'
import { dailyCatchUp, hasOwnBlock, inBeautyBlock, inSpiritBlock, isBeautyRoutine, isOwnModuleRoutine } from './day'
import { routineLate } from './house'
import { lateItemsOn, type CalendarData } from './calendar'
import type { RoutineBlock } from './entities'

describe('Rotina geral sem Casa e Beleza (13/12)', () => {
  it('Casa e Beleza saem da Rotina; Beleza com mini rotina fica', () => {
    expect(isOwnModuleRoutine({ houseTaskId: '00000000-0000-4000-8000-000000000001', pillar: null })).toBe(true)
    expect(isBeautyRoutine({ pillar: 'beleza' })).toBe(true)
    expect(isOwnModuleRoutine({ pillar: 'beleza', steps: [{ id: 'a', title: '', miniId: '00000000-0000-4000-8000-000000000002' }] })).toBe(false)
    expect(isOwnModuleRoutine({ pillar: 'saude' })).toBe(false)
    // na página inicial, cada coisa só num bloco (28/12)
    expect(hasOwnBlock({ pillar: 'saude', spiritual: false })).toBe(false)
    expect(inBeautyBlock({ pillar: 'beleza', spiritual: true })).toBe(true)
    expect(inSpiritBlock({ pillar: 'beleza', spiritual: true })).toBe(false)
    expect(inSpiritBlock({ pillar: null, spiritual: true })).toBe(true)
    expect(hasOwnBlock({ pillar: 'espiritualidade', spiritual: false })).toBe(true)
  })
})

describe('atrasadas da rotina (28/12)', () => {
  const today = todayISO()
  const ontem = addDaysISO(today, -1)
  const b = (more: Partial<RoutineBlock>) => ({ id: 'b', title: 'Louça', weekdays: [], position: 0, spiritual: false, createdAt: '2026-01-01T12:00:00Z', updatedAt: '', ...more }) as RoutineBlock
  it('a de todo dia não vira outra linha: fazer hoje marca ontem também', () => {
    expect(dailyCatchUp(b({}), [], today)).toBe(ontem)
    expect(dailyCatchUp(b({}), [{ routineBlockId: 'b', date: ontem, done: true }], today)).toBeNull()
    expect(dailyCatchUp(b({}), [], ontem)).toBeNull()
    expect(dailyCatchUp(b({ frequency: 'semanal' }), [], today)).toBeNull()
    expect(dailyCatchUp(b({ createdAt: new Date().toISOString() }), [], today)).toBeNull()
  })
  it('semanal com o dia passado sem check fica atrasada até ser feita', () => {
    // 16/12/2026 é quarta; terça = 2
    const ter = b({ frequency: 'semanal', weekdays: [2] })
    expect(routineLate([ter], [], '2026-12-16').map((l) => l.date)).toEqual(['2026-12-15'])
    const log = { id: 'l', routineBlockId: 'b', date: '2026-12-16', done: true, createdAt: '', updatedAt: '' }
    expect(routineLate([ter], [log], '2026-12-16')).toEqual([])
    expect(lateItemsOn({ routine: [ter], routineLogs: [] } as unknown as CalendarData, '2026-12-16')[0]).toMatchObject({ origin: 'Rotina', lateLabel: 'era terça' })
  })
})
