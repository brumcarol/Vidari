import { describe, expect, it } from 'vitest'
import type { FoodItem, FoodMeal, StockMove } from './entities'
import { witchCatOf, avgUnitPrice, canMake, consolidate, dishAsRecipe, isProduct, portionsPer, portionsText, recipeRole, convertQty, isRecipe, madeWith, needsOf, needsOfMeals, restockQty, scaleQty, stockState, toBuy, videoOf, weekStart, sameProduct } from './food'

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

describe('receitas (23/12)', () => {
  it('converte g e kg, ml e L; unidade diferente não é adivinhada', () => {
    expect(convertQty(500, 'g', 'kg')).toBe(0.5)
    expect(convertQty(1.5, 'L', 'ml')).toBe(1500)
    expect(convertQty(2, 'un', 'g')).toBeNull()
  })
  it('só dá para fazer o que tem de tudo no estoque', () => {
    const arroz = item({ name: 'Arroz', unit: 'kg', stock: 1 })
    const r = item({ kind: 'preparo', category: 'receitas:principal', servings: 2, ingredients: [{ id: arroz.id, qty: 300, unit: 'g' }] })
    const byId = new Map([arroz, r].map((i) => [i.id, i]))
    const need = (n: number) => consolidate(needsOf(r, n, byId, { t: 'receita', id: r.id, label: r.name }))
    expect(canMake(need(2), byId)).toBe(true)
    expect(canMake(need(8), byId)).toBe(false)
    expect(canMake([], byId)).toBe(false)
    expect([isRecipe(r), isRecipe(arroz)]).toEqual([true, false])
  })
  it('reconhece o vídeo do YouTube, do Instagram e do TikTok, e mais nada', () => {
    expect(videoOf('https://youtu.be/dQw4w9WgXcQ')).not.toBeNull()
    expect(videoOf('https://www.instagram.com/reel/ABC123/')).not.toBeNull()
    expect(videoOf('https://www.tiktok.com/@alguem/video/7234567890123456789')).not.toBeNull()
    expect(videoOf('https://exemplo.com/video')).toBeNull()
    expect(videoOf('javascript:alert(1)')).toBeNull()
  })
})

describe('reconhecer o produto comprado', () => {
  it('mesmo produto com outras palavras, sem confundir os parecidos', () => {
    expect(sameProduct('Hidratante de rosto', 'Hidratante para o rosto Marca X')).toBe(true)
    expect(sameProduct('Sabão em pó', 'sabao em po')).toBe(true)
    expect(sameProduct('Leite', 'Leite de coco')).toBe(false)
    expect(sameProduct('Creme de leite', 'Creme de cabelo')).toBe(false)
  })
})

describe('produto da Biblioteca e Montar prato (29/12)', () => {
  const src = { t: 'receita', id: null, label: 'x' }
  const frango = item({ name: 'Frango', kind: 'preparo', category: 'proteinas', unit: 'kg', yieldText: portionsText(8, 'kg') })
  const molho = item({ name: 'Molho', kind: 'preparo', category: 'receitas:molho', servings: 4 })
  it('o que não é receita nem tem ingredientes é produto, e guarda as porções que rende', () => {
    expect(isProduct(frango)).toBe(true)
    expect(isProduct(molho)).toBe(false)
    expect(frango.yieldText).toBe('8 porções por kg')
    expect(portionsPer(frango)).toBe(8)
    expect(portionsPer(item({ yieldText: '1 forma' }))).toBeNull()
  })
  it('porções viram a medida da compra; sem rendimento, peso não é adivinhado', () => {
    expect(needsOf(frango, 2, new Map(), src)[0]).toMatchObject({ qty: 0.25, unit: 'kg' })
    expect(needsOf(item({ unit: 'kg' }), 2, new Map(), src)[0]!.qty).toBe(0)
    expect(needsOf(item({ unit: 'un' }), 2, new Map(), src)[0]!.qty).toBe(2)
  })
  it('a receita entra na parte do prato pelo tipo, e o prato vira receita com produto e receita juntos', () => {
    expect(['molho', 'salada', 'principal', 'suco', 'massa'].map((t) => recipeRole({ category: `receitas:${t}` }))).toEqual(['molho', 'legume', 'inteiro', null, 'massa'])
    const r = dishAsRecipe({ parts: [{ id: frango.id, role: 'proteina' }, { id: molho.id, role: 'molho' }], steps: [], servings: 4 }, new Map([[frango.id, frango], [molho.id, molho]]))
    expect(r.ingredients).toEqual([{ id: frango.id, qty: 0.5, unit: 'kg' }, { id: molho.id, qty: 4, unit: 'porções' }])
  })
  it('o que dá para fazer com o produto: os preparos e as receitas completas, também as que passam por um preparo', () => {
    const cubinhos = item({ name: 'Cubinhos', kind: 'preparo', category: 'receitas:proteina', ingredients: [{ id: frango.id }] })
    const estrogonofe = item({ name: 'Estrogonofe', kind: 'preparo', category: 'receitas:principal', ingredients: [{ id: cubinhos.id }] })
    const torta = item({ name: 'Torta', kind: 'preparo', category: 'receitas:principal', ingredients: [{ id: frango.id }] })
    const m = madeWith(frango.id, [frango, molho, cubinhos, estrogonofe, torta])
    expect(m.prep.map((p) => [p.it.name, p.into.map((x) => x.name)])).toEqual([['Cubinhos', ['Estrogonofe']]])
    expect(m.full.map((f) => [f.it.name, f.via?.name ?? null])).toEqual([['Estrogonofe', 'Cubinhos'], ['Torta', null]])
    // uma receita que usa a outra, e a outra ela, não prende a conta
    expect(madeWith(torta.id, [{ ...torta, ingredients: [{ id: cubinhos.id }] }, { ...cubinhos, ingredients: [{ id: torta.id }] }]).prep).toHaveLength(1)
  })
})

it('No Estoque de Espiritualidade, a prateleira segue o nome (30/12)', () => {
  expect(['Vela branca', 'Incenso de rosas', 'Quartzo rosa', 'Lavanda seca', 'Sal grosso', 'Caldeirão', 'Fita'].map(witchCatOf)).toEqual(['b-velas', 'b-incensos', 'b-cristais', 'b-ervas', 'b-sais', 'b-ferramentas', 'b-outros'])
})
