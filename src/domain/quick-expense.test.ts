import { describe, expect, it } from 'vitest'
import { DEFAULT_CATS, DEFAULT_METHODS } from './finance'
import { guessExpenseCat, parseQuickExpense } from './quick-expense'

const p = (t: string) => parseQuickExpense(t, DEFAULT_METHODS, '2027-01-10')
describe('gasto rápido', () => {
  it('separa onde, o que foi, valor e forma', () => {
    expect(p('mercado da esquina, pão e leite, 23,50 pix')).toEqual({ amount: 23.5, where: 'Mercado da esquina', what: 'Pão e leite', method: 'Pix', date: '2027-01-10' })
    expect(p('almoço no restaurante novo R$ 45 no crédito ontem')).toEqual({ amount: 45, where: 'Restaurante novo', what: 'Almoço', method: 'Cartão de crédito', date: '2027-01-09' })
    expect(p('uber 18')).toMatchObject({ amount: 18, what: 'Uber', where: null })
    expect(p('3 pães na padaria 8,90')).toMatchObject({ amount: 8.9, what: '3 pães', where: 'Padaria' })
    expect(p('sofá, 1.299,90 débito')).toMatchObject({ amount: 1299.9, what: 'Sofá', method: 'Cartão de débito' })
    expect(p('23,50')).toMatchObject({ amount: 23.5, what: null, where: null })
    expect(p('livro 40 reais 05/01')).toMatchObject({ amount: 40, what: 'Livro', date: '2027-01-05' })
    expect(p('café')).toMatchObject({ amount: null, what: 'Café' })
  })
  it('sugere a categoria', () => {
    const cats = DEFAULT_CATS.variavel
    expect(guessExpenseCat({ what: 'Pão e leite', where: 'Mercado da esquina' }, cats, [])).toBe('alimentacao')
    expect(guessExpenseCat({ what: 'Coisa', where: null }, cats, [])).toBe('outros')
    expect(guessExpenseCat({ what: 'Coisa', where: null }, cats, [{ description: 'coisa', category: 'lazer' }])).toBe('lazer')
  })
})
