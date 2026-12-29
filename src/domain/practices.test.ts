import { describe, expect, it } from 'vitest'
import type { RoutineBlock } from './entities'
import { flipMoon, isAutomatic, moonsOf, nextDates, periodsOn, slotOfTime, whenOf } from './practices'
import { newRoutine } from './spirit'

const b = (p: Partial<RoutineBlock>) => ({ id: 'a', ...newRoutine({ title: 'x', ...p }) }) as RoutineBlock

describe('práticas', () => {
  it('conta quando acontece, em palavras', () => {
    expect(whenOf(b({ weekdays: [6], moonPhases: flipMoon([], 'Minguante') }))).toBe('todo sábado, na Lua minguante')
    expect(whenOf(b({ weekdays: [1, 5] }))).toBe('toda segunda e sexta')
    expect(whenOf(b({ frequency: 'diario' }))).toBe('todo dia')
    expect(whenOf(b({ frequency: 'mensal', monthDays: [1, 15] }))).toBe('dias 1 e 15 do mês')
    expect(whenOf(b({ frequency: 'mensal', moonPhases: ['Lua cheia'] }))).toBe('na Lua cheia')
  })
  it('liga e desliga a Lua inteira e sabe o que é automático', () => {
    const on = flipMoon([], 'Crescente')
    expect(on).toHaveLength(3)
    expect(moonsOf({ moonPhases: on })).toEqual(['Crescente'])
    expect(flipMoon(on, 'Crescente')).toEqual([])
    expect(isAutomatic(b({ frequency: 'diario' }))).toBe(false)
    expect(isAutomatic(b({ weekdays: [2] }))).toBe(true)
  })
  it('as próximas vezes respeitam o dia e a Lua juntos', () => {
    const dates = nextDates(b({ weekdays: [6], moonPhases: flipMoon([], 'Minguante') }), 3, '2026-12-28')
    expect(dates).toHaveLength(3)
    expect(dates.every((d) => new Date(`${d}T12:00:00`).getDay() === 6)).toBe(true)
  })
  it('o turno do dia passa na frente do turno de sempre, também para a casa e as mini rotinas', () => {
    expect(slotOfTime('11:59')).toBe('manha')
    expect(slotOfTime('18:00')).toBe('noite')
    const casa = b({ houseTaskId: 'h1' })
    // 28/12/2026 é segunda
    expect(periodsOn({ 'r:a': 'manha', 'r:a@1': 'noite' }, '2026-12-28', [b({})])['r:a']).toBe('noite')
    expect(periodsOn({ 'r:a': 'manha', 'r:a@1': 'noite' }, '2026-12-29', [b({})])['r:a']).toBe('manha')
    expect(periodsOn({ 'tarefa:h1@1': 'tarde' }, '2026-12-28', [casa])['r:a']).toBe('tarde')
  })
})
