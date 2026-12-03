import { describe, expect, it } from 'vitest'
import { effectiveStatus } from './statuses'

describe('status efetivo', () => {
  const today = '2026-12-03'
  it('pendente com prazo vencido vira atrasado', () => {
    expect(effectiveStatus({ status: 'pendente', dueDate: '2026-12-01' }, today)).toBe('atrasado')
    expect(effectiveStatus({ status: 'em_andamento', dueDate: '2026-12-02' }, today)).toBe('atrasado')
  })
  it('prazo de hoje ainda não está atrasado', () => {
    expect(effectiveStatus({ status: 'pendente', dueDate: today }, today)).toBe('pendente')
  })
  it('concluído, cancelado e pausado nunca ficam atrasados', () => {
    expect(effectiveStatus({ status: 'concluido', dueDate: '2026-01-01' }, today)).toBe('concluido')
    expect(effectiveStatus({ status: 'cancelado', dueDate: '2026-01-01' }, today)).toBe('cancelado')
    expect(effectiveStatus({ status: 'pausado', dueDate: '2026-01-01' }, today)).toBe('pausado')
  })
  it('sem prazo mantém o status', () => {
    expect(effectiveStatus({ status: 'pendente' }, today)).toBe('pendente')
  })
})
