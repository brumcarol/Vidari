import { describe, expect, it } from 'vitest'
import { buyAs, buyText, intoStock, itemQty, learnedPer, packInfo, portionsPer, portionsToQty, unitFactor, withPortions, yieldLearned, yieldOf, yieldShown } from './food'

const rice = { unit: 'kg', yieldText: '10 porções por kg (pelo uso) · saco de 5 kg', stock: 1 }
describe('embalagem fechada e rendimento aprendido (30/12)', () => {
  it('escreve e lê o rendimento com a embalagem', () => {
    expect(yieldOf(10, 'kg', true, { name: 'saco', size: 5 })).toBe(rice.yieldText)
    expect(portionsPer(rice)).toBe(10)
    expect(yieldLearned(rice)).toBe(true)
    expect(packInfo(rice)).toEqual({ name: 'saco', size: 5 })
    expect(packInfo({ yieldText: yieldOf(null, 'L', false, { name: 'garrafa', size: 1.5 }) })).toEqual({ name: 'garrafa', size: 1.5 })
    expect(packInfo({ yieldText: '8 porções por kg' })).toBeNull()
    expect(yieldOf(null, 'kg', false, null)).toBeNull()
    expect(buyText(rice)).toBe('compro saco de 5 kg')
  })
  it('a compra do saco entra em kg, e a lista pede sacos inteiros', () => {
    expect(itemQty(2, 'saco', rice)).toBe(10)
    expect(itemQty(500, 'g', rice)).toBe(0.5)
    expect(intoStock(1, 'saco', rice)).toEqual({ qty: 5 })
    expect(buyAs(rice, 3, 'kg')).toEqual({ qty: 1, unit: 'saco' })
    expect(buyAs(rice, 5.5, 'kg')).toEqual({ qty: 2, unit: 'saco' })
    expect(buyAs({ unit: 'kg', yieldText: null }, 3, 'kg')).toEqual({ qty: 3, unit: 'kg' })
  })
  it('aprende pelas baixas em que ela disse quantas porções deu', () => {
    const use = (delta: number, p: number | null) => ({ itemId: 'a', reason: 'uso' as const, delta, ref: withPortions('item:x', p) })
    expect(learnedPer([use(-0.5, 4)], 'a')).toBe(8)
    expect(learnedPer([use(-0.5, 4), use(-0.5, 6), use(-3, null)], 'a')).toBe(10)
    expect(learnedPer([use(-3, null)], 'a')).toBeNull()
    const g = { unit: 'g', yieldText: yieldOf(learnedPer([use(-500, 4)], 'a'), 'g', true, null) }
    expect(portionsToQty(g, 4)).toBe(500)
    expect(yieldShown(g)).toEqual({ n: 8, unit: 'kg' })
  })
  it('trocar a medida leva o que já existe', () => {
    expect(unitFactor({ unit: 'kg', yieldText: null }, 'g', null)).toBe(1000)
    expect(unitFactor({ unit: 'pacote', yieldText: null }, 'kg', { name: 'pacote', size: 5 })).toBe(5)
    expect(unitFactor({ unit: 'un', yieldText: null }, 'kg', null)).toBe(1)
  })
})
