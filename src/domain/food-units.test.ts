import { describe, expect, it } from 'vitest'
import { dishAsRecipe, intoStock } from './food'
import type { FoodItem } from './entities'

describe('quanto uma compra soma no Estoque', () => {
  it('converte para a medida em que o produto conta', () => {
    expect(intoStock(500, 'g', { unit: 'kg', stock: 1 })).toEqual({ qty: 0.5 })
    expect(intoStock(2, 'kg', { unit: 'g', stock: 100 })).toEqual({ qty: 2000 })
    expect(intoStock(3, '', { unit: 'un', stock: 1 })).toEqual({ qty: 3 })
  })
  it('produto sem medida e vazio passa a contar na da compra', () => {
    expect(intoStock(500, 'g', { unit: null, stock: 0 })).toEqual({ qty: 500, unit: 'g' })
  })
  it('medidas que não conversam somam as embalagens', () => {
    expect(intoStock(500, 'g', { unit: 'pacote', stock: 2 }, 1)).toEqual({ qty: 1 })
  })
})
it('prato montado vira receita: as partes viram ingredientes e os passos se juntam', () => {
  const part = (id: string, name: string, servings: number | null, steps: string[]) => ({ id, name, servings, steps }) as unknown as FoodItem
  const byId = new Map([part('a', 'Arroz', 4, ['Refogar']), part('b', 'Frango', null, [])].map((p) => [p.id, p]))
  const r = dishAsRecipe({ parts: [{ id: 'a' }, { id: 'b' }] as never, steps: [] }, byId)
  expect(r).toMatchObject({ kind: 'preparo', parts: [], steps: ['Arroz: Refogar'], ingredients: [{ id: 'a', qty: 4, unit: 'porções' }, { id: 'b', qty: 2, unit: 'porções' }] })
})
