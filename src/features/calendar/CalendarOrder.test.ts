import { describe, expect, it } from 'vitest'
import { keepOrder } from './CalendarOrder'
import { originColor } from '@/domain/pillars'

describe('ordem do Calendário (13/12)', () => {
  const k = (x: string) => x
  it('só os arrastados mudam de lugar; os outros ficam onde estavam', () => {
    expect(keepOrder(['a', 'b', 'c', 'd'], k, ['d', 'b'])).toEqual(['a', 'd', 'c', 'b'])
    expect(keepOrder(['a', 'b'], k, [])).toEqual(['a', 'b'])
  })
})

describe('cor de quem vem de uma página', () => {
  it('com pilar: a cor escolhida para a página do pilar, senão a do pilar', () => {
    expect(originColor('casa', 'beleza')).toBe('var(--v-page-beleza, var(--v-pillar-beleza))')
  })
  it('sem pilar: a cor escolhida para a página de origem, senão a neutra', () => {
    expect(originColor('casa', null)).toBe('var(--v-page-casa, var(--v-np))')
    expect(originColor(null, null)).toBe('var(--v-no-pillar)')
  })
})
