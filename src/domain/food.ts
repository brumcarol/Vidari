import type { FoodItem, FoodMeal, MealSlot, StockMove } from './entities'

/**
 * Alimentação e Compras (22/12): as contas, sem tela. Porções, juntar ingredientes de várias receitas,
 * descontar o estoque, completar o mínimo e a média de preço (só de compras registradas).
 */

export const MEAL_SLOT_LABELS: Record<MealSlot, string> = { cafe: 'Café da manhã', almoco: 'Almoço', lanche: 'Lanche da tarde', jantar: 'Jantar', sobremesa: 'Sobremesa', extra: 'Extra' }
export const MEAL_SLOT_ICONS: Record<MealSlot, string> = { cafe: '☕', almoco: '🍽', lanche: '🥪', jantar: '🌙', sobremesa: '🍰', extra: '✨' }
export const PLAN_SLOTS: MealSlot[] = ['cafe', 'almoco', 'lanche', 'jantar', 'sobremesa']
/** café e lanche separam comer e beber */
export const SPLIT_SLOTS: MealSlot[] = ['cafe', 'lanche']

/** Categorias da Biblioteca (editáveis). `kind` = o que se cadastra nela; `drink` = aparece em “beber”. */
export interface FoodCat { id: string; label: string; color: string; kind: 'preparo' | 'ingrediente'; drink?: boolean; role?: string }
export const DEFAULT_FOOD_CATS: FoodCat[] = [
  { id: 'receitas', label: 'Receitas completas', color: '#4f6fb0', kind: 'preparo' },
  { id: 'proteinas', label: 'Proteínas', color: '#b8901e', kind: 'preparo', role: 'proteina' },
  { id: 'acompanhamentos', label: 'Acompanhamentos', color: '#b4533f', kind: 'preparo', role: 'acompanhamento' },
  { id: 'legumes', label: 'Legumes e vegetais', color: '#4e8a6a', kind: 'preparo', role: 'legume' },
  { id: 'molhos', label: 'Molhos', color: '#3f8f8f', kind: 'preparo', role: 'molho' },
  { id: 'massas', label: 'Massas', color: '#b0703a', kind: 'preparo', role: 'massa' },
  { id: 'extras', label: 'Extras', color: '#7d7790', kind: 'preparo', role: 'extra' },
  { id: 'sobremesas', label: 'Sobremesas', color: '#c2577f', kind: 'preparo' },
  { id: 'sucos', label: 'Sucos naturais', color: '#8b6bb8', kind: 'preparo', drink: true },
  { id: 'cafes', label: 'Cafés', color: '#8a6248', kind: 'preparo', drink: true },
  { id: 'vitaminas', label: 'Vitaminas', color: '#b0507a', kind: 'preparo', drink: true },
  { id: 'ideias-cafe', label: 'Ideias de café da manhã', color: '#a0623a', kind: 'preparo' },
  { id: 'ideias-lanche', label: 'Ideias de lanches', color: '#6a7a3a', kind: 'preparo' },
  { id: 'ingredientes', label: 'Ingredientes', color: '#5a6fa0', kind: 'ingrediente' },
]

/** Os nomes que ela pediu para começar (só o nome: o resto ela completa). */
export const STARTER_ITEMS: { cat: string; names: string[] }[] = [
  { cat: 'proteinas', names: ['Frango grelhado', 'Frango desfiado', 'Frango em cubinhos', 'Carne moída', 'Carne de panela', 'Hambúrguer artesanal', 'Peixe grelhado', 'Peixe empanado', 'Linguiça na air fryer', 'Frango empanado'] },
  { cat: 'acompanhamentos', names: ['Arroz', 'Aipim', 'Batata frita', 'Batata-doce', 'Purê de batata', 'Purê de batata-doce', 'Purê de abóbora', 'Batata palha', 'Batata rösti'] },
  { cat: 'legumes', names: ['Cenoura', 'Brócolis', 'Abobrinha', 'Abóbora', 'Milho', 'Tomate'] },
  { cat: 'molhos', names: ['Molho branco', 'Molho vermelho', 'Molho béchamel'] },
  { cat: 'massas', names: ['Macarrão espaguete', 'Nhoque', 'Rondelli'] },
  { cat: 'extras', names: ['Queijo ralado', 'Batata palha', 'Batata frita'] },
  { cat: 'cafes', names: ['Café coado', 'Expresso', 'Café com leite', 'Cappuccino', 'Café gelado', 'Café cremoso', 'Mocha'] },
  { cat: 'vitaminas', names: ['Vitamina de morango', 'Vitamina de banana', 'Vitamina de mamão', 'Vitamina de abacate', 'Vitamina de frutas'] },
]

/** Categorias do Mercado (editáveis): Alimentação aparece nas duas portas; Casa só em Finanças › Compras. */
export interface MarketCat { id: string; label: string; group: 'alimentacao' | 'casa'; emoji: string }
const mk = (group: MarketCat['group'], rows: string[][]): MarketCat[] => rows.map(([id, label, emoji]) => ({ id: id!, label: label!, emoji: emoji!, group }))
export const DEFAULT_MARKET_CATS: MarketCat[] = [...mk('alimentacao', [
  ['proteinas', 'Proteínas', '🥩'], ['laticinios', 'Laticínios', '🥛'], ['frios', 'Frios', '🧀'], ['frutas', 'Frutas', '🍎'], ['verduras', 'Verduras e legumes', '🥦'], ['mercearia', 'Mercearia', '🥫'], ['massas', 'Massas', '🍝'], ['graos', 'Grãos e cereais', '🍚'], ['temperos', 'Temperos', '🧂'], ['molhos', 'Molhos', '🥣'], ['bebidas', 'Bebidas', '🧃'], ['doces', 'Sobremesas e ingredientes', '🍫'], ['padaria', 'Padaria', '🥖'],
]), ...mk('casa', [['limpeza', 'Limpeza', '🧽'], ['banheiro', 'Banheiro e higiene', '🧻'], ['lavanderia', 'Lavanderia', '🧺'], ['casa', 'Produtos para casa', '🏠'], ['gatos', 'Gatos (ração e areia)', '🐈'], ['outros', 'Outros', '📦']])]

/** Categorias das Compras gerais (editáveis). */
export const DEFAULT_SHOP_CATS = ['Beleza', 'Roupas', 'Acessórios', 'Casa', 'Eletrônicos', 'Organização', 'Estudos', 'Espiritualidade', 'Presentes', 'Gatos', 'Outros']

export const round = (n: number, d = 2) => Math.round(n * 10 ** d) / 10 ** d
/** A quantidade para outro número de porções (a receita guardada não muda). */
export const scaleQty = (qty: number | null | undefined, base: number, servings: number) => (qty == null ? null : round((qty * servings) / (base > 0 ? base : 1), 3))

export function fmtQty(n: number | null | undefined, unit?: string | null) {
  if (n == null) return '—'
  const s = round(n, 2).toLocaleString('pt-BR', { maximumFractionDigits: 2 })
  return unit ? `${s} ${unit}` : s
}
export const fmtMoney = (n: number | null | undefined) => (n == null ? '—' : n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }))

/** Uma necessidade: quanto de uma coisa e para quê. */
export interface Need { itemId: string; qty: number; unit: string | null; source: { t: string; id: string | null; label: string } }

/**
 * Os ingredientes de uma coisa para N porções. Receita/preparo: os ingredientes dela (e os de um preparo usado dentro, até 4 níveis);
 * montagem: os de cada componente; ingrediente/produto escolhido direto: ele mesmo (N unidades).
 */
export function needsOf(item: FoodItem, servings: number, byId: Map<string, FoodItem>, source: Need['source'], depth = 0): Need[] {
  if (depth > 4) return []
  if (item.kind === 'ingrediente' || item.kind === 'produto') return [{ itemId: item.id, qty: servings, unit: item.unit ?? null, source }]
  if (item.kind === 'montagem') {
    const factor = servings / (item.servings || 2)
    return item.parts.flatMap((p) => {
      const part = byId.get(p.id)
      return part ? needsOf(part, (part.servings || 2) * factor, byId, source, depth + 1) : []
    })
  }
  return item.ingredients.flatMap((ing) => {
    const it = byId.get(ing.id)
    if (!it || ing.qty == null) return []
    const qty = scaleQty(ing.qty, item.servings || 2, servings) ?? 0
    if (it.kind === 'preparo' || it.kind === 'montagem') return needsOf(it, qty, byId, source, depth + 1)
    return [{ itemId: it.id, qty, unit: ing.unit ?? it.unit ?? null, source }]
  })
}

/** As necessidades das refeições planejadas (cada item com as porções dele; sem porções, as da receita). */
export function needsOfMeals(meals: FoodMeal[], byId: Map<string, FoodItem>, slotLabel = (m: FoodMeal) => MEAL_SLOT_LABELS[m.slot]): Need[] {
  return meals.flatMap((m) =>
    m.items.flatMap((mi) => {
      const it = byId.get(mi.id)
      if (!it) return []
      const servings = mi.servings ?? (it.kind === 'ingrediente' || it.kind === 'produto' ? 1 : it.servings || 2)
      return needsOf(it, servings, byId, { t: 'refeicao', id: m.id, label: `${it.name} (${slotLabel(m)} ${m.day.slice(8, 10)}/${m.day.slice(5, 7)})` })
    }),
  )
}

export interface Consolidated { itemId: string; unit: string | null; need: number; sources: Need['source'][] }
/** Soma o mesmo ingrediente (na mesma unidade) vindo de várias receitas: aparece uma vez só, com todas as origens. */
export function consolidate(needs: Need[]): Consolidated[] {
  const map = new Map<string, Consolidated>()
  for (const n of needs) {
    const key = `${n.itemId}|${(n.unit ?? '').toLowerCase()}`
    const c = map.get(key) ?? { itemId: n.itemId, unit: n.unit, need: 0, sources: [] }
    c.need = round(c.need + n.qty, 3)
    if (!c.sources.some((s) => s.t === n.source.t && s.id === n.source.id && s.label === n.source.label)) c.sources.push(n.source)
    map.set(key, c)
  }
  return [...map.values()]
}

/**
 * Quanto comprar: o que a receita pede + o mínimo que deve sobrar − o que já tem (nunca negativo).
 * Assim o mínimo não é contado duas vezes e o que tem em casa é descontado.
 */
export function toBuy(need: number, stock: number | null | undefined, min: number | null | undefined) {
  return round(Math.max(0, need + (min ?? 0) - Math.max(0, stock ?? 0)), 3)
}

/** Só a reposição: o que falta para chegar ao ideal (ou ao mínimo, sem ideal), quando está abaixo do mínimo. */
export function restockQty(item: Pick<FoodItem, 'stock' | 'stockMin' | 'stockIdeal'>) {
  const stock = Math.max(0, item.stock ?? 0)
  if (item.stockMin == null || stock >= item.stockMin) return 0
  return round((item.stockIdeal ?? item.stockMin) - stock, 3)
}

export type StockState = 'tem' | 'pouco' | 'acabando' | 'acabou' | 'sem'
export function stockState(item: Pick<FoodItem, 'stock' | 'stockMin'>): StockState {
  if (item.stock == null) return 'sem'
  if (item.stock <= 0) return 'acabou'
  if (item.stockMin == null) return 'tem'
  if (item.stock < item.stockMin) return 'acabando'
  if (item.stock < item.stockMin * 1.5) return 'pouco'
  return 'tem'
}
export const STOCK_STATE_LABELS: Record<StockState, string> = { tem: 'Tem', pouco: 'Pouco', acabando: 'Acabando', acabou: 'Acabou', sem: 'Sem controle' }
export const STOCK_STATE_COLORS: Record<StockState, string> = { tem: '#4e8a6a', pouco: '#b0703a', acabando: '#b4533f', acabou: '#a33a2e', sem: '#8a8399' }

/** As compras registradas de uma coisa (mais recente primeiro). */
export const purchasesOf = (moves: StockMove[], itemId: string) => moves.filter((m) => m.itemId === itemId && m.reason === 'compra').sort((a, b) => b.day.localeCompare(a.day) || b.createdAt.localeCompare(a.createdAt))

/** Média real do preço por unidade: soma do que pagou ÷ soma do que comprou, só nas compras com preço. Sem compra, null. */
export function avgUnitPrice(moves: StockMove[], itemId: string) {
  const ps = purchasesOf(moves, itemId).filter((m) => m.price != null && m.delta > 0)
  const qty = ps.reduce((s, m) => s + m.delta, 0)
  if (!ps.length || qty <= 0) return null
  return round(ps.reduce((s, m) => s + (m.price ?? 0), 0) / qty, 4)
}

/** Para a semana começar no domingo. */
export function weekStart(iso: string) {
  const d = new Date(`${iso}T12:00:00`)
  d.setDate(d.getDate() - d.getDay())
  return d.toISOString().slice(0, 10)
}
export function addDays(iso: string, n: number) {
  const d = new Date(`${iso}T12:00:00`)
  d.setDate(d.getDate() + n)
  return d.toISOString().slice(0, 10)
}
export const daysBetween = (from: string, to: string) => {
  const out: string[] = []
  for (let d = from; d <= to && out.length < 400; d = addDays(d, 1)) out.push(d)
  return out
}
