import { describe, expect, it } from 'vitest'
import type { FoodItem } from './entities'
import { consolidate, DEFAULT_FOOD_CATS, dishAsRecipe, foodEmoji, fmtQty, lacks, needsOf, withSpices } from './food'
import { autoName, defaultMeasure, partsFor, sidesOf, suggestPlaces } from './meal-build'

const item = (id: string, name: string, p: Partial<FoodItem> = {}) => ({ id, name, kind: 'ingrediente', category: null, ingredients: [], parts: [], steps: [], servings: 2, links: [], uses: [], favorite: false, position: 0, createdAt: '', updatedAt: '', ...p }) as FoodItem
describe('Montar prato por horário (30/12)', () => {
  it('só o café e o lanche têm comer e beber', () => {
    expect(sidesOf('cafe')).toEqual(['comer', 'beber'])
    expect(sidesOf('jantar')).toEqual(['prato'])
  })
  it('sugere onde aparece pelo começo do nome', () => {
    const at = (n: string, p: Partial<FoodItem> = {}, role?: string) => suggestPlaces(item('x', n, p), role)
    expect(at('Linguiça', {}, 'proteina')).toEqual(['proteina', 'c-recheio'])
    expect(at('Pão de forma')).toEqual(['c-pao'])
    expect(at('Pão de queijo')).toEqual(['c-pronto'])
    expect(at('Banana')).toEqual(['c-trecheio', 'c-fruta', 'b-fruta'])
    expect(at('Bolo de banana')).toEqual(['c-pronto'])
    expect(at('Melancia')).not.toContain('b-adocar')
    expect(at('Leite')).toEqual(['b-base', 'b-leite'])
    expect(at('Leite condensado')).not.toContain('b-base')
    expect(at('Arroz', {}, 'acompanhamento')).toEqual(['acompanhamento'])
    expect(suggestPlaces(item('x', 'Frango com batata', { kind: 'preparo', category: 'receitas:principal' }), 'inteiro')).toEqual(['inteiro'])
    expect(suggestPlaces(item('x', 'Vitamina de aveia', { kind: 'preparo' }), null, { drink: true })).toEqual(['b-pronto'])
  })
  it('a medida de começar', () => {
    expect(defaultMeasure(item('x', 'Linguiça', { unit: 'un' }))).toEqual({ n: 1, u: 'un' })
    expect(defaultMeasure(item('x', 'Pão de forma', { unit: 'pacote' }))).toEqual({ n: 2, u: 'fatia' })
    expect(defaultMeasure(item('x', 'Leite', { unit: 'L' }))).toEqual({ n: 200, u: 'ml' })
    expect(defaultMeasure(item('x', 'Arroz', { unit: 'kg', yieldText: '10 porções por kg' }))).toEqual({ n: 1, u: 'porção' })
  })
  it('a quantidade de cada parte vira o que sai do estoque, na medida dele', () => {
    const list = [item('ling', 'Linguiça', { unit: 'un', yieldText: 'bandeja de 2 un', stock: 6 }), item('leite', 'Leite', { unit: 'L', stock: 1 }), item('pao', 'Pão', { unit: 'pacote', stock: 1 }), item('arroz', 'Arroz', { unit: 'kg', yieldText: '10 porções por kg' })]
    const byId = new Map(list.map((x) => [x.id, x]))
    const m = { ling: { n: 1, u: 'un' }, leite: { n: 200, u: 'ml' }, pao: { n: 2, u: 'fatia' }, arroz: { n: 1, u: 'porção' } } as Record<string, { n: number; u: string }>
    const dish = item('d', 'Prato', { kind: 'montagem', servings: 2, parts: partsFor(Object.keys(m).map((id) => ({ id, role: 'x' })), (id) => m[id]!, 2) })
    const need = Object.fromEntries(consolidate(needsOf(dish, 1, byId, { t: 'x', id: null, label: '' })).map((n) => [n.itemId, [n.need, n.unit]]))
    expect(need).toEqual({ ling: [1, 'un'], leite: [0.2, 'L'], pao: [2, 'fatia'], arroz: [0.1, 'kg'] })
    expect(lacks(byId.get('pao'), 2, 'fatia')).toBe(false)
    expect(lacks({ ...byId.get('pao')!, stock: 0 }, 2, 'fatia')).toBe(true)
    expect(dishAsRecipe(dish, byId).ingredients).toContainEqual({ id: 'ling', qty: 2, unit: 'un' })
    expect(dishAsRecipe(dish, byId).ingredients).toContainEqual({ id: 'arroz', qty: 0.2, unit: 'kg' })
    expect(fmtQty(2, 'fatia')).toBe('2 fatias')
  })
  it('o nome que ganha sozinho', () => {
    expect(autoName('comer', 'Sanduíche', [{ name: 'Pão', role: 'c-pao' }, { name: 'Linguiça', role: 'c-recheio' }, { name: 'Queijo', role: 'c-creme' }])).toBe('Sanduíche de linguiça e queijo')
    expect(autoName('beber', 'Café', [{ name: 'Café solúvel', role: 'b-cafe' }, { name: 'Leite', role: 'b-leite' }])).toBe('Café com leite')
  })
  it('temperos: categoria nova, sugestão e o tempero que vira ingrediente', () => {
    const old = DEFAULT_FOOD_CATS.filter((c) => c.id !== 'temperos')
    expect(withSpices(old).map((c) => c.id)).toEqual(DEFAULT_FOOD_CATS.map((c) => c.id))
    expect(foodEmoji('Tomate', '')).toBe('🍅')
    const own = [...old, { id: 'meu', label: 'Tempero', color: '#000000', kind: 'ingrediente' as const }]
    expect(withSpices(own).filter((c) => c.role === 'tempero').map((c) => c.id)).toEqual(['meu'])
    expect(suggestPlaces(item('x', 'Alho'), undefined)).toContain('tempero')
    expect(suggestPlaces(item('x', 'Salmão'), undefined)).not.toContain('tempero')
    expect(suggestPlaces(item('x', 'Tomate'), ['acompanhamento', 'tempero'])).toEqual(expect.arrayContaining(['acompanhamento', 'tempero']))
    expect(defaultMeasure(item('x', 'Alho', { unit: 'un' }))).toEqual({ n: 1, u: 'dente' })
    const byId = new Map([item('a', 'Alho', { unit: 'un' })].map((x) => [x.id, x]))
    expect(dishAsRecipe({ parts: [{ id: 'a', role: 'tempero', qty: 2, unit: 'dente' }], steps: [], servings: 2 }, byId).ingredients).toEqual([{ id: 'a', qty: 2, unit: 'dente', spice: true }])
  })
})
