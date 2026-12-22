import { describe, expect, it } from 'vitest'
import type { FoodItem, FoodMeal, StockMove } from './entities'
import { avgUnitPrice, consolidate, needsOf, needsOfMeals, restockQty, scaleQty, stockState, toBuy, weekStart } from './food'

let n = 0
const id = () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`
const base = { createdAt: '2026-12-01', updatedAt: '2026-12-01' }
const item = (p: Partial<FoodItem>): FoodItem => ({ id: id(), ...base, kind: 'ingrediente', name: 'x', ingredients: [], parts: [], steps: [], servings: 2, links: [], uses: [], favorite: false, position: 0, ...p })

describe('alimentação: porções e compras', () => {
  const frango = item({ name: 'Peito de frango', unit: 'g', stock: 500, stockMin: 0 })
  const brocolis = item({ name: 'Brócolis', unit: 'g', stock: 0, stockMin: 100 })
  const receita = item({ kind: 'preparo', name: 'Frango com brócolis', servings: 2, ingredients: [{ id: frango.id, qty: 200, unit: 'g' }, { id: brocolis.id, qty: 150, unit: 'g' }] })
  const byId = new Map([frango, brocolis, receita].map((i) => [i.id, i]))

  it('200 g para duas pessoas viram 100 g para uma, sem mudar a receita', () => {
    expect(scaleQty(200, 2, 1)).toBe(100)
    expect(scaleQty(200, 2, 4)).toBe(400)
    const needs = needsOf(receita, 1, byId, { t: 'receita', id: receita.id, label: receita.name })
    expect(needs.find((x) => x.itemId === frango.id)?.qty).toBe(100)
    expect(receita.ingredients[0]!.qty).toBe(200)
  })

  it('soma o mesmo ingrediente de várias refeições numa linha só e guarda as origens', () => {
    const meal = (day: string): FoodMeal => ({ id: id(), ...base, day, slot: 'almoco', items: [{ id: receita.id }], done: false, stockDone: false, position: 0 })
    const c = consolidate(needsOfMeals([meal('2026-12-21'), meal('2026-12-22'), meal('2026-12-23')], byId))
    const b = c.find((x) => x.itemId === brocolis.id)!
    expect(b.need).toBe(450)
    expect(b.sources).toHaveLength(3)
    expect(c.filter((x) => x.itemId === brocolis.id)).toHaveLength(1)
  })

  it('compra = precisa + mínimo − o que tem (sem negativo e sem contar o mínimo duas vezes)', () => {
    expect(toBuy(450, 0, 100)).toBe(550)
    expect(toBuy(200, 500, 0)).toBe(0)
    expect(toBuy(200, 250, 100)).toBe(50)
  })

  it('montagem junta os ingredientes de cada componente', () => {
    const arroz = item({ name: 'Arroz cru', unit: 'g' })
    const arrozPronto = item({ kind: 'preparo', name: 'Arroz', servings: 2, ingredients: [{ id: arroz.id, qty: 120, unit: 'g' }] })
    const m = item({ kind: 'montagem', name: 'Prato', servings: 2, parts: [{ id: receita.id, role: 'proteina' }, { id: arrozPronto.id, role: 'acompanhamento' }] })
    const map = new Map([...byId, [arroz.id, arroz], [arrozPronto.id, arrozPronto], [m.id, m]])
    const needs = consolidate(needsOf(m, 1, map, { t: 'montagem', id: m.id, label: m.name }))
    expect(needs.find((x) => x.itemId === arroz.id)?.need).toBe(60)
    expect(needs.find((x) => x.itemId === frango.id)?.need).toBe(100)
  })

  it('estoque: situação, reposição e média real de preço', () => {
    expect(stockState({ stock: 0, stockMin: 2 })).toBe('acabou')
    expect(stockState({ stock: 1, stockMin: 2 })).toBe('acabando')
    expect(stockState({ stock: null, stockMin: 2 })).toBe('sem')
    expect(restockQty({ stock: 1, stockMin: 2, stockIdeal: 6 })).toBe(5)
    expect(restockQty({ stock: 3, stockMin: 2, stockIdeal: 6 })).toBe(0)
    const mv = (delta: number, price: number | null): StockMove => ({ id: id(), ...base, itemId: frango.id, day: '2026-12-01', delta, reason: 'compra', price })
    expect(avgUnitPrice([mv(2, 10), mv(2, 12), mv(1, null)], frango.id)).toBe(5.5)
    expect(avgUnitPrice([], frango.id)).toBeNull()
  })

  it('a semana começa no domingo', () => {
    expect(weekStart('2026-12-22')).toBe('2026-12-20')
    expect(weekStart('2026-12-20')).toBe('2026-12-20')
  })
})
