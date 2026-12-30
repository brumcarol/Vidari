import { describe, expect, it } from 'vitest'
import type { FoodItem } from './entities'
import { canMake, consolidate, DEFAULT_FOOD_CATS, dishAsRecipe, isLoose, lacks, needsOf, portionsPer, recipeRole, stockText, yieldLabel, yieldOf } from './food'
import { findNamed, guessCats, guessMarket, parseIngredient, withPantry } from './kitchen'
import { partsFor, suggestPlaces, typesOf } from './meal-build'

const item = (id: string, name: string, p: Partial<FoodItem> = {}) => ({ id, name, kind: 'ingrediente', category: null, ingredients: [], parts: [], steps: [], servings: 2, links: [], uses: [], favorite: false, position: 0, createdAt: '', updatedAt: '', deletedAt: null, ...p }) as unknown as FoodItem
const src = { t: 'receita', id: null, label: '' }

describe('Biblioteca, receitas e prato (30/12)', () => {
  it('as categorias novas entram uma vez, sem repetir a dela', () => {
    const all = withPantry(DEFAULT_FOOD_CATS)
    for (const id of ['cafe-cha', 'farinhas', 'laticinios', 'frutas', 'coberturas']) expect(all.filter((c) => c.id === id)).toHaveLength(1)
    expect(withPantry(all)).toEqual(all)
    const own = [...DEFAULT_FOOD_CATS, { id: 'meu', label: 'frutas', color: '#000000', kind: 'ingrediente' as const }]
    expect(withPantry(own).some((c) => c.id === 'frutas')).toBe(false)
    expect(withPantry(DEFAULT_FOOD_CATS).filter((c) => DEFAULT_FOOD_CATS.some((d) => d.id === c.id))).toEqual(DEFAULT_FOOD_CATS)
  })
  it('a categoria que o nome indica', () => {
    expect(guessCats('Cebola Roxa')).toEqual(['legumes', 'temperos'])
    expect(guessCats('Tomate')).toEqual(['legumes', 'temperos'])
    const at: Record<string, string> = { 'Peito de frango': 'proteinas', 'Pó de café': 'cafe-cha', 'Café solúvel': 'cafe-cha', Leite: 'laticinios', 'Leite em pó': 'laticinios', 'Leite condensado': 'coberturas', Açúcar: 'farinhas', 'Farinha de trigo': 'farinhas', Fermento: 'farinhas', 'Molho de tomate': 'molhos', 'Pão de forma': 'paes', 'Pão de queijo': 'prontos', Chantilly: 'coberturas', Arroz: 'acompanhamentos', Alho: 'temperos', Salmão: 'proteinas', Limões: 'frutas', Maçã: 'frutas', Macarrão: 'massas', Mel: 'farinhas', Melancia: 'frutas' }
    for (const [n, c] of Object.entries(at)) expect([n, guessCats(n)[0]]).toEqual([n, c])
    expect(guessCats('Coisa qualquer')).toEqual([])
    expect([guessMarket('Presunto', ['laticinios']), guessMarket('Cebola', ['legumes', 'temperos']), guessMarket('Açúcar', ['farinhas'])]).toEqual(['frios', 'verduras', 'mercearia'])
  })
  it('entende o ingrediente escrito do jeito dela', () => {
    expect(parseIngredient('2 dentes de alho')).toEqual({ name: 'Alho', qty: 2, unit: 'dente' })
    expect(parseIngredient('500g de peito de frango')).toEqual({ name: 'Peito de frango', qty: 500, unit: 'g' })
    expect(parseIngredient('1/2 xícara de leite')).toEqual({ name: 'Leite', qty: 0.5, unit: 'xícara' })
    expect(parseIngredient('1 colher de sopa de açúcar')).toEqual({ name: 'Açúcar', qty: 1, unit: 'colher' })
    expect(parseIngredient('meia cebola')).toEqual({ name: 'Cebola', qty: 0.5, unit: 'un' })
    expect(parseIngredient('3 ovos')).toEqual({ name: 'Ovos', qty: 3, unit: 'un' })
    expect(parseIngredient('1,5 L de leite')).toEqual({ name: 'Leite', qty: 1.5, unit: 'L' })
    expect(parseIngredient('sal')).toEqual({ name: 'Sal', qty: null, unit: null })
    const lib = [{ name: 'Ovo' }, { name: 'Açúcar mascavo' }, { name: 'Pão' }]
    expect(findNamed('Ovos', lib).same?.name).toBe('Ovo')
    expect(findNamed('Pães', lib).same?.name).toBe('Pão')
    expect(findNamed('açucar', lib)).toEqual({ same: null, near: [{ name: 'Açúcar mascavo' }] })
  })
  it('só tem ou acabou: não desconta, mas avisa quando acabou', () => {
    const y = yieldOf(null, null, false, { name: 'saco', size: 5, unit: 'kg' } as never, true)
    const sal = item('sal', 'Sal', { unit: 'kg', stock: 1, yieldText: y })
    expect([isLoose(sal), stockText(sal), stockText({ ...sal, stock: 0 })]).toEqual([true, 'tem', 'acabou'])
    expect(lacks(sal, 50, 'kg')).toBe(false)
    expect(lacks({ ...sal, stock: 0 }, 1, 'colher')).toBe(true)
    expect(canMake([{ itemId: 'sal', need: 9, unit: 'kg', sources: [] }], new Map([['sal', sal]]))).toBe(true)
    expect(portionsPer({ yieldText: '8 porções por kg' })).toBe(8)
  })
  it('feito em casa: sai do pronto; sem nenhum pronto, precisa do que vai nele', () => {
    const po = item('po', 'Leite em pó', { unit: 'g', stock: 400 })
    const mix = item('mix', 'Mistura', { kind: 'preparo', category: 'receitas:caseiro', unit: 'colher', servings: 20, stock: 0, ingredients: [{ id: 'po', qty: 200, unit: 'g' }] })
    const cap = item('cap', 'Cappuccino', { kind: 'preparo', category: 'receitas:cafe-quente', servings: 1, ingredients: [{ id: 'mix', qty: 2, unit: 'colher' }] })
    const by = (m: FoodItem) => new Map([po, m, cap].map((x) => [x.id, x]))
    const need = (m: FoodItem, n = 1) => consolidate(needsOf(cap, n, by(m), src)).map((c) => [c.itemId, c.need, c.unit])
    expect(need(mix)).toEqual([['po', 20, 'g']])
    expect(need({ ...mix, stock: 10 }, 2)).toEqual([['mix', 4, 'colher']])
    expect(yieldLabel(mix)).toBe('rende 20 colheres')
    expect(yieldLabel(cap)).toBe('1 copo')
  })
  it('a cebola conta como legume e como tempero no mesmo prato', () => {
    const ceb = item('c', 'Cebola', { unit: 'un', stock: 5 })
    const parts = partsFor([{ id: 'c', role: 'legume' }, { id: 'c', role: 'tempero' }], (_, r) => ({ n: r === 'legume' ? 2 : 1, u: 'un' }), 2)
    const by = new Map([['c', ceb]])
    expect(consolidate(needsOf(item('d', 'Prato', { kind: 'montagem', parts }), 2, by, src))[0]!.need).toBe(6)
    expect(dishAsRecipe({ parts, steps: [], servings: 2 }, by).ingredients).toEqual([{ id: 'c', qty: 4, unit: 'un' }, { id: 'c', qty: 2, unit: 'un', spice: true }])
  })
  it('bolos, sanduíches e feitos em casa não são prato de almoço; a sobremesa tem os prontos', () => {
    for (const t of ['sanduiche', 'tapioca', 'bolo-um', 'bolo-varios', 'caseiro']) expect(recipeRole({ category: `receitas:${t}` })).toBeNull()
    expect(typesOf('sobremesa', 'comer')).toEqual(['Já pronto', 'Frutas e avulsos'])
    expect(suggestPlaces(item('x', 'Calda de caramelo'), undefined)).toContain('b-topo')
    expect(suggestPlaces(item('x', 'Gelo de café', { kind: 'preparo', category: 'receitas:caseiro' }), null, { slots: ['cafe'] })).toEqual(['b-cafe'])
  })
})
