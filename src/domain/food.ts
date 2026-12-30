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
/** Temperos chegou em 30/12: entra uma vez nas categorias que ela já tinha (depois de Molhos). Se ela já tem uma com esse nome, vale a dela. */
export function withSpices(list: FoodCat[]): FoodCat[] {
  const own = list.find((c) => /^temperos?$/i.test(c.label.trim()))
  if (own) return own.role ? list : list.map((c) => (c === own ? { ...c, role: 'tempero' } : c))
  const at = list.findIndex((c) => c.id === 'molhos') + 1 || list.length
  return [...list.slice(0, at), DEFAULT_FOOD_CATS.find((c) => c.id === 'temperos')!, ...list.slice(at)]
}
export const DEFAULT_FOOD_CATS: FoodCat[] = [
  { id: 'receitas', label: 'Receitas completas', color: '#4f6fb0', kind: 'preparo' },
  { id: 'proteinas', label: 'Proteínas', color: '#9a4a5c', kind: 'preparo', role: 'proteina' },
  { id: 'acompanhamentos', label: 'Acompanhamentos', color: '#b4533f', kind: 'preparo', role: 'acompanhamento' },
  { id: 'legumes', label: 'Legumes e vegetais', color: '#4e8a6a', kind: 'preparo', role: 'legume' },
  { id: 'molhos', label: 'Molhos', color: '#3f8f8f', kind: 'preparo', role: 'molho' },
  { id: 'temperos', label: 'Temperos', color: '#5f7f4a', kind: 'ingrediente', role: 'tempero' },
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
export interface MarketCat { id: string; label: string; group: 'alimentacao' | 'casa' | 'bruxaria'; emoji: string; /** as compras dela vão para Compras gerais (no estoque ela continua) */ gerais?: boolean }
const mk = (group: MarketCat['group'], rows: string[][]): MarketCat[] => rows.map(([id, label, emoji]) => ({ id: id!, label: label!, emoji: emoji!, group }))
export const DEFAULT_MARKET_CATS: MarketCat[] = [...mk('alimentacao', [
  ['proteinas', 'Proteínas', '🥩'], ['laticinios', 'Laticínios', '🥛'], ['frios', 'Frios', '🧀'], ['frutas', 'Frutas', '🍎'], ['verduras', 'Verduras e legumes', '🥦'], ['mercearia', 'Mercearia', '🥫'], ['massas', 'Massas', '🍝'], ['graos', 'Grãos e cereais', '🍚'], ['temperos', 'Temperos', '🧂'], ['molhos', 'Molhos', '🥣'], ['bebidas', 'Bebidas', '🧃'], ['doces', 'Sobremesas e ingredientes', '🍫'], ['padaria', 'Padaria', '🥖'],
]), ...mk('casa', [['limpeza', 'Limpeza', '🧽'], ['banheiro', 'Higiene', '🧻'], ['lavanderia', 'Lavanderia', '🧺'], ['casa', 'Produtos para casa', '🏠'], ['gatos', 'Gatos (ração e areia)', '🐈'], ['outros', 'Outros', '📦']])]

/** As categorias do Estoque de Espiritualidade (29/12). Quem já tem as suas categorias salvas recebe estas junto. */
export const WITCH_CATS: MarketCat[] = mk('bruxaria', [['b-ervas', 'Ervas', '🌿'], ['b-incensos', 'Incensos', '♨️'], ['b-velas', 'Velas', '🕯️'], ['b-cristais', 'Cristais', '💎'], ['b-oleos', 'Óleos e banhos', '🫧'], ['b-sais', 'Sais e pós', '🧂'], ['b-ferramentas', 'Ferramentas do altar', '🔔'], ['b-outros', 'Outras coisas de bruxaria', '🌙']])
export const withWitchCats = (list: MarketCat[]) => (list.some((c) => c.group === 'bruxaria') ? list : [...list, ...WITCH_CATS])

/** No Estoque de Espiritualidade, a prateleira que o nome indica (vela → Velas); sem pista, Outras coisas (30/12). */
export const witchCatOf = (name: string): string => {
  const n = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  const cats: [RegExp, string][] = [
    [/\bvelas?\b/, 'b-velas'], [/\bincensos?\b|\bdefumador/, 'b-incensos'], [/\boleos?\b|\bbanhos?\b|\bessencia/, 'b-oleos'], [/\bsal\b|\bsais\b|\bpos?\b/, 'b-sais'],
    [/\b(cristal|cristais|pedras?|quartzo|ametista|turmalina|obsidiana|citrino|selenita)\b/, 'b-cristais'], [/\b(caldeirao|athame|calice|punhal|sino|pentagrama|castical|incensario|taca)\b/, 'b-ferramentas'],
    [/\b(ervas?|folhas?|flor(es)?|petalas?|alecrim|arruda|lavanda|louro|manjericao|canela|cravo|anis|camomila|guine|artemisia|salvia|hortela|rosas?)\b/, 'b-ervas'],
  ]
  return cats.find(([r]) => r.test(n))?.[1] ?? 'b-outros'
}

const HOME_CATS: [RegExp, string][] = [
  [/\b(amaciante|sabao em po|sabao liquido|alvejante|tira manchas|prendedor)/, 'lavanderia'],
  [/\b(racao|petisco para gato|areia)/, 'gatos'],
  [/\b(sabonete|shampoo|xampu|condicionador|pasta de dente|creme dental|escova de dente|fio dental|enxaguante|absorvente|desodorante|papel higienico|algodao|cotonete|lenco umedecido|aparelho de barbear)/, 'banheiro'],
  [/\b(detergente|sabao|desinfetante|agua sanitaria|esponja|saco de lixo|sacos de lixo|limpador|limpa |multiuso|lustra|vassoura|rodo|pano|luva|alcool|inseticida|escova|cloro)/, 'limpeza'],
  [/\b(papel toalha|papel aluminio|papel filme|guardanapo|lampada|pilha|vela|fosforo|isqueiro)/, 'casa'],
]
/** A categoria da casa que o nome indica (detergente → Limpeza, sabonete → Higiene); null quando parece comida. Só vale para o que está sem categoria. */
export const homeCatOf = (name: string): string | null => {
  const n = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  return HOME_CATS.find(([r]) => r.test(n))?.[1] ?? null
}

/** Categorias das Compras gerais (editáveis). */
/** O desenho das categorias que já vêm prontas. */
export const SHOP_CAT_EMOJI: Record<string, string> = { Beleza: '💄', Roupas: '👗', Acessórios: '👜', Casa: '🛋️', Eletrônicos: '💻', Organização: '🗂️', Estudos: '📚', Espiritualidade: '🕯️', Presentes: '🎁', Gatos: '🐈', Outros: '🛍️' }
export const DEFAULT_SHOP_CATS = ['Beleza', 'Roupas', 'Acessórios', 'Casa', 'Eletrônicos', 'Organização', 'Estudos', 'Espiritualidade', 'Presentes', 'Gatos', 'Outros']

export const round = (n: number, d = 2) => Math.round(n * 10 ** d) / 10 ** d
/** A quantidade para outro número de porções (a receita guardada não muda). */
export const scaleQty = (qty: number | null | undefined, base: number, servings: number) => (qty == null ? null : round((qty * servings) / (base > 0 ? base : 1), 3))

const PLURALS: Record<string, string> = { fatia: 'fatias', colher: 'colheres', folha: 'folhas', pitada: 'pitadas', porção: 'porções', dente: 'dentes', xícara: 'xícaras', copo: 'copos', pacote: 'pacotes', saco: 'sacos', bandeja: 'bandejas', caixa: 'caixas', pote: 'potes', lata: 'latas', garrafa: 'garrafas', dúzia: 'dúzias', maço: 'maços' }
/** 2 fatias, 3 sacos, 1 lata: kg, g, ml, L e un ficam como estão. */
export const unitWord = (n: number, unit: string) => (n > 1 ? (PLURALS[unit] ?? unit) : unit)
export function fmtQty(n: number | null | undefined, unit?: string | null) {
  if (n == null) return '—'
  const s = round(n, 2).toLocaleString('pt-BR', { maximumFractionDigits: 2 })
  return unit ? `${s} ${unitWord(n, unit)}` : s
}
export const fmtMoney = (n: number | null | undefined) => (n == null ? '—' : n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }))

/* ── Receitas (23/12): a página própria. O tipo fica na categoria (“receitas:sobremesa-gelada”), sem coluna nova. ── */

export interface RecipeType { id: string; label: string; group: string; groupLabel: string; sub?: string; color: string; slots: MealSlot[]; drink?: boolean }
export const RECIPE_COLOR = '#8a4a36'
export const RECIPE_TYPES: RecipeType[] = [
  { id: 'entrada', label: 'Entrada', group: 'entrada', groupLabel: 'Entradas', color: '#7a5a34', slots: ['almoco', 'jantar'] },
  { id: 'principal', label: 'Prato principal', group: 'principal', groupLabel: 'Pratos principais', color: '#8a4a36', slots: ['almoco', 'jantar'] },
  { id: 'salada', label: 'Salada', group: 'salada', groupLabel: 'Saladas', color: '#3d6b45', slots: ['almoco', 'jantar'] },
  { id: 'proteina', label: 'Proteína', group: 'proteina', groupLabel: 'Proteínas', color: '#8a5a2e', slots: ['almoco', 'jantar'] },
  { id: 'acompanhamento', label: 'Acompanhamento', group: 'acompanhamento', groupLabel: 'Acompanhamentos', color: '#8f4436', slots: ['almoco', 'jantar'] },
  { id: 'massa', label: 'Massa', group: 'massa', groupLabel: 'Massas', color: '#8a5a34', slots: ['almoco', 'jantar'] },
  { id: 'sobremesa-gelada', label: 'Sobremesa gelada', group: 'sobremesa', groupLabel: 'Sobremesas', sub: 'Geladas', color: '#96406a', slots: ['sobremesa'] },
  { id: 'sobremesa-quente', label: 'Sobremesa quente', group: 'sobremesa', groupLabel: 'Sobremesas', sub: 'Quentes', color: '#8c3f50', slots: ['sobremesa'] },
  { id: 'vitamina', label: 'Vitamina', group: 'vitamina', groupLabel: 'Vitaminas', color: '#a8446c', slots: ['cafe', 'lanche'], drink: true },
  { id: 'cafe-quente', label: 'Café quente', group: 'cafe', groupLabel: 'Cafés', sub: 'Quentes', color: '#6b4636', slots: ['cafe', 'lanche'], drink: true },
  { id: 'cafe-gelado', label: 'Café gelado', group: 'cafe', groupLabel: 'Cafés', sub: 'Gelados', color: '#75543f', slots: ['cafe', 'lanche'], drink: true },
  { id: 'lanche', label: 'Lanche', group: 'lanche', groupLabel: 'Lanches', color: '#4d3377', slots: ['lanche', 'cafe'] },
  { id: 'molho', label: 'Molho', group: 'molho', groupLabel: 'Molhos', color: '#93402f', slots: ['almoco', 'jantar'] },
  { id: 'sanduiche', label: 'Sanduíche', group: 'sanduiche', groupLabel: 'Sanduíches', color: '#7a4f3a', slots: ['cafe', 'lanche'] },
  { id: 'tapioca', label: 'Tapioca', group: 'tapioca', groupLabel: 'Tapiocas', color: '#5c5f7a', slots: ['cafe', 'lanche'] },
  { id: 'bolo-um', label: 'Bolo ou cookie só para mim', group: 'bolo', groupLabel: 'Bolos e cookies', sub: 'Só para mim', color: '#8a4a5e', slots: ['lanche', 'cafe', 'sobremesa'] },
  { id: 'bolo-varios', label: 'Bolo ou cookies para dividir', group: 'bolo', groupLabel: 'Bolos e cookies', sub: 'Para dividir', color: '#7c4452', slots: ['lanche', 'cafe', 'sobremesa'] },
  { id: 'caseiro', label: 'Feito em casa', group: 'caseiro', groupLabel: 'Feitos em casa', color: '#4a5f7a', slots: ['cafe', 'lanche'] },
  { id: 'suco', label: 'Suco', group: 'suco', groupLabel: 'Sucos', color: '#a04d2c', slots: ['cafe', 'lanche'], drink: true },
  { id: 'legume', label: 'Legume ou vegetal', group: 'legume', groupLabel: 'Legumes e vegetais', color: '#2f6a5a', slots: ['almoco', 'jantar'] },
]
/** os filtros da página, sem repetir (Sobremesas e Cafés têm quentes e gelados dentro) */
export const RECIPE_GROUPS = [...new Map(RECIPE_TYPES.map((t) => [t.group, { id: t.group, label: t.groupLabel }])).values()]
/**
 * Feito em casa (30/12): o que ela prepara, guarda e usa depois em outra receita (a mistura de cappuccino, o gelo de café).
 * `unit` e `servings` dizem quanto a receita rende (20 colheres); o que está pronto fica no `stock`, como um produto.
 */
export const isHomemade = (it: Pick<FoodItem, 'kind' | 'category'>) => it.kind === 'preparo' && it.category === 'receitas:caseiro'
/** “Só tem ou acabou” (30/12): sal, açúcar, fermento. O estoque não desconta colher por colher. Fica escrito no começo do rendimento. */
const LOOSE = 'só tem ou acabou'
export const isLoose = (it: Pick<FoodItem, 'yieldText'>) => !!it.yieldText?.startsWith(LOOSE)
/** O que tem em casa, para ler: “2,5 kg” ou, no que não se mede, “tem”. */
export const stockText = (it: Pick<FoodItem, 'stock' | 'unit' | 'yieldText'>) => (isLoose(it) && it.stock != null ? (it.stock > 0 ? 'tem' : 'acabou') : fmtQty(it.stock, it.unit))
/** Para quanto dá, na medida de cada tipo: pessoas, copos, unidades ou colheres. */
export function yieldLabel(it: Pick<FoodItem, 'kind' | 'category' | 'servings' | 'unit'>) {
  const n = it.servings || 2
  const t = recipeTypeOf(it as FoodItem)
  if (isHomemade(it)) return (it.servings ?? 0) > 1 ? `rende ${fmtQty(n, it.unit === 'un' ? 'unidades' : it.unit)}` : 'falta pôr quanto rende'
  const [one, many] = t?.drink ? ['copo', 'copos'] : t?.group === 'bolo' ? ['unidade', 'unidades'] : ['pessoa', 'pessoas']
  return `${fmtQty(n)} ${n === 1 ? one : many}`
}
export const isRecipe = (it: Pick<FoodItem, 'kind' | 'category'>) => it.kind === 'preparo' && !!it.category && (it.category === 'receitas' || it.category.startsWith('receitas:'))
/** As categorias de receita do jeito dela (28/12): nome, cor, ordem e as novas. Fica na preferência `receitas-categorias`. */
export type RecipeCat = { id: string; label: string; color?: string }
const BASE_CATS: RecipeCat[] = RECIPE_GROUPS.map((g) => ({ ...g, color: RECIPE_TYPES.find((t) => t.group === g.id)!.color }))
let ownCats: RecipeCat[] = []
/** Quem lê a preferência avisa aqui; assim a cor e o nome valem em qualquer lugar que mostre uma receita. */
export const applyRecipeCats = (list: RecipeCat[]) => void (ownCats = list)
export const isBaseRecipeCat = (id: string) => BASE_CATS.some((b) => b.id === id)
export const recipeCats = (): RecipeCat[] => (ownCats.length ? [...ownCats, ...BASE_CATS.filter((b) => !ownCats.some((o) => o.id === b.id))] : BASE_CATS)
/** Os tipos para escolher: os prontos, com o nome e a cor que ela pôs, e os dela, na ordem das categorias. */
export const recipeTypes = (): RecipeType[] =>
  recipeCats().flatMap((c) => {
    const base = RECIPE_TYPES.filter((t) => t.group === c.id)
    if (!base.length) return [{ id: c.id, label: c.label, group: c.id, groupLabel: c.label, color: c.color ?? RECIPE_COLOR, slots: ['almoco', 'jantar'] }]
    const was = BASE_CATS.find((b) => b.id === c.id)!
    return base.map((t) => ({ ...t, groupLabel: c.label, label: c.label === was.label ? t.label : t.sub ? `${c.label}: ${t.sub.toLowerCase()}` : c.label, color: c.color && c.color !== was.color ? c.color : t.color }))
  })
export const recipeTypeOf = (it: Pick<FoodItem, 'category'>) => (it.category?.startsWith('receitas:') ? recipeTypes().find((t) => `receitas:${t.id}` === it.category) : undefined)

/** 200 g para um produto guardado em kg: 0,2. Unidades que não conversam (g e xícara) voltam null. */
export function convertQty(qty: number, from: string | null | undefined, to: string | null | undefined): number | null {
  const f = (from ?? '').trim().toLowerCase()
  const t = (to ?? '').trim().toLowerCase()
  if (!f || !t || f === t) return qty
  const mass: Record<string, number> = { mg: 0.001, g: 1, kg: 1000 }
  const vol: Record<string, number> = { ml: 1, l: 1000 }
  for (const m of [mass, vol]) if (m[f] && m[t]) return round((qty * m[f]) / m[t], 4)
  return null
}

/** As medidas para escolher (28/12). */
export const UNITS = ['un', 'g', 'kg', 'ml', 'L', 'pacote', 'saco', 'bandeja', 'caixa', 'pote', 'lata', 'garrafa', 'dúzia', 'maço']

/** As medidas que são embalagem fechada: dá para dizer quanto vem dentro (saco de 5 kg). */
export const PACK_UNITS = ['pacote', 'saco', 'bandeja', 'caixa', 'pote', 'lata', 'garrafa']
/** A medida ao entrar numa receita: a da compra, menos no tempero comprado em saco ou pote, que vai em colher (ela troca se quiser). */
export const cookUnit = (unit: string | null | undefined, spice: boolean) => (spice && unit && PACK_UNITS.includes(unit) ? 'colher' : (unit ?? null))
export interface PackInfo { name: string; size: number }
/** A embalagem em que ele é comprado (30/12). O estoque conta pelo que vem dentro (kg); fica escrita no fim do rendimento: “… · saco de 5 kg”. */
export function packInfo(it: Pick<FoodItem, 'yieldText'>): PackInfo | null {
  const m = /(?:^|· )(pacote|saco|bandeja|caixa|pote|lata|garrafa) de ([\d.,]+) (?:mg|g|kg|ml|l|un)$/i.exec(it.yieldText ?? '')
  const size = Number(m?.[2]?.replace(',', '.'))
  return m && size > 0 ? { name: m[1]!, size } : null
}
const sameUnit = (a: string | null | undefined, b: string | null | undefined) => (a ?? '').trim().toLowerCase() === (b ?? '').trim().toLowerCase()
/** Uma quantidade na medida do estoque do produto: g vira kg, e 1 saco vira o que vem nele. Sem conta possível, null. */
export function itemQty(qty: number, unit: string | null | undefined, it: Pick<FoodItem, 'unit' | 'yieldText'>): number | null {
  const pack = packInfo(it)
  return pack && sameUnit(unit, pack.name) ? round(qty * pack.size, 4) : convertQty(qty, unit, it.unit)
}
/** Quanto pôr na lista: quem é comprado em embalagem fechada vai em embalagens inteiras (faltam 3 kg = 1 saco de 5 kg). */
export function buyAs(it: Pick<FoodItem, 'unit' | 'yieldText'>, qty: number, unit: string | null): { qty: number; unit: string | null } {
  const pack = packInfo(it)
  return pack && sameUnit(unit, it.unit) ? { qty: Math.ceil(round(qty / pack.size, 4)), unit: pack.name } : { qty, unit }
}
/** Quanto vale uma medida antiga na nova, quando ela troca “Compro por” (kg → g, ou pacote → pacote de 5 kg). Sem conta possível, 1. */
export function unitFactor(old: Pick<FoodItem, 'unit' | 'yieldText'>, unit: string | null, pack: PackInfo | null): number {
  if (!old.unit || !unit || sameUnit(old.unit, unit)) return 1
  return pack && sameUnit(old.unit, pack.name) ? pack.size : (convertQty(1, old.unit, unit) ?? 1)
}

/**
 * Quanto uma compra soma no Estoque, na medida em que ele conta (500 g num produto em kg = 0,5).
 * Produto ainda sem medida e sem quantidade passa a contar na medida da compra; medidas que não conversam (500 g num que conta em pacote) somam as embalagens.
 */
export function intoStock(qty: number, unit: string | null | undefined, item: Pick<FoodItem, 'unit' | 'stock' | 'yieldText'>, packs = 1): { qty: number; unit?: string } {
  const u = (unit ?? '').trim()
  if (!u) return { qty }
  if (!item.unit && !((item.stock ?? 0) > 0)) return { qty, unit: u }
  const c = itemQty(qty, u, { ...item, unit: item.unit || 'un' })
  return { qty: c ?? (/^(mg|g|kg|ml|l)$/i.test(u) ? packs : qty) }
}

/** Produto ou ingrediente (29/12): o que se compra. Não é receita nem tem ingredientes ou modo de fazer, mesmo o que foi cadastrado antes como preparo. */
export const isProduct = (it: Pick<FoodItem, 'kind' | 'category' | 'ingredients' | 'parts' | 'steps'>) => it.kind === 'ingrediente' || it.kind === 'produto' || (it.kind === 'preparo' && !isRecipe(it) && !it.ingredients.length && !it.parts.length && !it.steps.length)

/** Quantas porções rende cada unidade comprada (1 kg de frango = 8 porções). Fica escrito no rendimento: “8 porções por kg”. */
export function portionsPer(it: Pick<FoodItem, 'yieldText'>): number | null {
  const n = Number(/(?:^|· )([\d.,]+) porç(?:ão|ões) por /.exec(it.yieldText ?? '')?.[1]?.replace(',', '.'))
  return n > 0 ? n : null
}
export const portionsText = (n: number, unit: string | null | undefined) => `${String(round(n, 4)).replace('.', ',')} ${n === 1 ? 'porção' : 'porções'} por ${unit || 'un'}`
const BY_USE = ' (pelo uso)'
/** O rendimento veio da conta do app (e não do que ela escreveu)? */
export const yieldLearned = (it: Pick<FoodItem, 'yieldText'>) => !!it.yieldText?.includes(BY_USE)
/** O texto do rendimento de um produto: as porções (escritas por ela ou aprendidas pelo uso) e a embalagem. */
export function yieldOf(per: number | null, unit: string | null | undefined, learned: boolean, pack: PackInfo | null, loose = false): string | null {
  return [loose ? LOOSE : null, per ? portionsText(per, unit) + (learned ? BY_USE : '') : null, pack ? `${pack.name} de ${String(round(pack.size, 3)).replace('.', ',')} ${unit || 'un'}` : null].filter(Boolean).join(' · ') || null
}
/** “compro por kg” ou “compro saco de 5 kg”. */
export function buyText(it: Pick<FoodItem, 'yieldText' | 'unit'>): string | null {
  const pack = packInfo(it)
  return pack ? `compro ${pack.name} de ${fmtQty(pack.size, it.unit)}` : it.unit ? `compro por ${{ un: 'unidade', g: 'grama', L: 'litro' }[it.unit] ?? it.unit}` : null
}
/** Para quantas porções foi a refeição: a maior conta entre as coisas dela. */
export const mealPortions = (m: Pick<FoodMeal, 'items'>, byId: Map<string, FoodItem>) =>
  Math.max(0, ...m.items.map((x) => { const it = byId.get(x.id); return it ? (x.servings ?? (isProduct(it) ? 1 : it.servings || 2)) : 0 })) || null
/** O rendimento para ler: de g e ml em kg e L, porque “0,008 porção por g” não diz nada. */
export function yieldShown(it: Pick<FoodItem, 'yieldText' | 'unit'>): { n: number; unit: string } | null {
  const n = portionsPer(it)
  if (!n) return null
  const big = n < 1 ? { g: 'kg', ml: 'L' }[(it.unit ?? '').toLowerCase()] : undefined
  return big ? { n: round(n * 1000, 1), unit: big } : { n, unit: it.unit ?? 'un' }
}
/** As porções feitas ficam na baixa do estoque, no fim da origem: “item:<id>|p4”. */
export const withPortions = (ref: string, portions: number | null | undefined) => (portions && portions > 0 ? `${ref}|p${round(portions, 2)}` : ref)
const usedPortions = (ref: string | null | undefined) => Number(/\|p([\d.]+)$/.exec(ref ?? '')?.[1] ?? 0)
/** Quantas porções 1 unidade rende de verdade: tudo o que ela disse que fez ÷ tudo o que usou nessas vezes. */
export function learnedPer(moves: Pick<StockMove, 'itemId' | 'reason' | 'delta' | 'ref'>[], itemId: string): number | null {
  const us = moves.filter((m) => m.itemId === itemId && m.reason === 'uso' && m.delta < 0 && usedPortions(m.ref) > 0)
  const qty = us.reduce((s, m) => s - m.delta, 0)
  return qty > 0 ? round(us.reduce((s, m) => s + usedPortions(m.ref), 0) / qty, 4) : null
}
/** N porções de um produto na medida em que ele é comprado. Sem o rendimento, o que é por peso ou volume não é adivinhado (0). */
export function portionsToQty(it: Pick<FoodItem, 'yieldText' | 'unit'>, portions: number): number {
  const per = portionsPer(it)
  if (per) return round(portions / per, 3)
  return /^(mg|g|kg|ml|l)$/i.test(it.unit ?? '') ? 0 : portions
}

/** Que parte do prato uma receita pode ser: pelo tipo dela (molho, legume, massa…). Prato principal e os tipos dela valem o prato inteiro. */
export function recipeRole(it: Pick<FoodItem, 'category'>): string | null {
  const t = recipeTypeOf(it)
  if (!t) return 'inteiro'
  if (['proteina', 'acompanhamento', 'legume', 'molho', 'massa'].includes(t.group)) return t.group
  if (t.group === 'salada') return 'legume'
  if (t.group === 'entrada') return 'extra'
  return t.drink || ['sobremesa', 'lanche', 'vitamina', 'cafe', 'suco', 'sanduiche', 'tapioca', 'bolo', 'caseiro'].includes(t.group) ? null : 'inteiro'
}

const PREP_TYPES = ['proteina', 'acompanhamento', 'legume', 'molho', 'massa']
const PREP_BY_MARKET: Record<string, string> = { proteinas: 'proteina', verduras: 'legume', legumes: 'legume' }
/** O tipo de receita que vira jeito de preparar de um produto: a parte do prato em que ele entra. */
export const prepCategory = (role: string | null | undefined, marketCat?: string | null) => `receitas:${role && PREP_TYPES.includes(role) ? role : (PREP_BY_MARKET[marketCat ?? ''] ?? 'acompanhamento')}`

/** Uma necessidade: quanto de uma coisa e para quê. */
export interface Need { itemId: string; qty: number; unit: string | null; source: { t: string; id: string | null; label: string } }

/** Usar um feito em casa: sai do que está pronto; sem nenhum pronto, precisa do que vai nele, na proporção do que rende. */
function homemadeNeeds(it: FoodItem, qty: number, unit: string | null | undefined, byId: Map<string, FoodItem>, source: Need['source'], depth: number): Need[] {
  const own = !unit || unit === 'porção' || unit === 'porções' ? qty : convertQty(qty, unit, it.unit)
  if ((it.stock ?? 0) > 0) return [{ itemId: it.id, qty: round(own ?? qty, 3), unit: own != null ? (it.unit ?? null) : (unit ?? null), source }]
  return own == null ? [] : needsOf(it, own, byId, source, depth + 1)
}
/**
 * Os ingredientes de uma coisa para N porções. Receita/preparo: os ingredientes dela (e os de um preparo usado dentro, até 4 níveis);
 * montagem: os de cada componente; ingrediente/produto escolhido direto: ele mesmo (N unidades).
 */
export function needsOf(item: FoodItem, servings: number, byId: Map<string, FoodItem>, source: Need['source'], depth = 0): Need[] {
  if (depth > 4) return []
  if (item.kind === 'ingrediente' || item.kind === 'produto' || (isProduct(item) && (item.stock != null || portionsPer(item)))) return [{ itemId: item.id, qty: portionsToQty(item, servings), unit: item.unit ?? null, source }]
  if (item.kind === 'montagem') {
    const factor = servings / (item.servings || 2)
    return item.parts.flatMap((p) => {
      const part = byId.get(p.id)
      if (!part) return []
      if (isHomemade(part)) return homemadeNeeds(part, p.qty != null ? p.qty * factor : servings, p.qty != null ? p.unit : null, byId, source, depth)
      if (p.qty != null) {
        const qty = p.qty * factor
        if (!isProduct(part)) return needsOf(part, qty, byId, source, depth + 1)
        if (p.unit === 'porção') return [{ itemId: part.id, qty: portionsToQty(part, qty), unit: part.unit ?? null, source }]
        const own = part.unit ? itemQty(qty, p.unit, part) : null
        return [own != null ? { itemId: part.id, qty: round(own, 3), unit: part.unit ?? null, source } : { itemId: part.id, qty: round(qty, 3), unit: p.unit ?? null, source }]
      }
      return needsOf(part, isProduct(part) ? servings : (part.servings || 2) * factor, byId, source, depth + 1)
    })
  }
  return item.ingredients.flatMap((ing) => {
    const it = byId.get(ing.id)
    if (!it || ing.qty == null) return []
    const qty = scaleQty(ing.qty, item.servings || 2, servings) ?? 0
    if (isHomemade(it)) return homemadeNeeds(it, qty, ing.unit, byId, source, depth)
    if ((it.kind === 'preparo' && !isProduct(it)) || it.kind === 'montagem') return needsOf(it, qty, byId, source, depth + 1)
    // na unidade do estoque (200 g de um produto guardado em kg = 0,2 kg), para comparar e dar baixa certo
    const own = it.unit ? itemQty(qty, ing.unit, it) : null
    return [own != null ? { itemId: it.id, qty: own, unit: it.unit ?? null, source } : { itemId: it.id, qty, unit: ing.unit ?? it.unit ?? null, source }]
  })
}

/**
 * O que dá para fazer com uma coisa (29/12): os preparos (frango em cubinhos) e as receitas completas, direto ou passando por um preparo
 * (o estrogonofe que usa os cubinhos). Preparo é o que vira parte de um prato ou entra em outra receita.
 */
export function madeWith(id: string, items: FoodItem[]) {
  const using = (x: string) => items.filter((r) => r.id !== x && !isProduct(r) && (r.ingredients.some((i) => i.id === x) || r.parts.some((p) => p.id === x)))
  const prep: { it: FoodItem; into: FoodItem[] }[] = []
  const full = new Map<string, { it: FoodItem; via: FoodItem | null }>()
  const seen = new Set([id])
  const walk = (x: string, via: FoodItem | null) => {
    for (const r of using(x)) {
      if (seen.has(r.id)) continue
      seen.add(r.id)
      const into = using(r.id).filter((u) => u.id !== id)
      const role = r.kind === 'montagem' ? 'inteiro' : recipeRole(r)
      if (into.length || (role && role !== 'inteiro')) {
        prep.push({ it: r, into })
        walk(r.id, r)
      } else full.set(r.id, { it: r, via })
    }
  }
  walk(id, null)
  return { prep, full: [...full.values()] }
}

/** O prato montado como receita (28/12): cada parte vira um ingrediente, com as porções dela, e o preparo junta o de cada uma. */
export function dishAsRecipe(it: Pick<FoodItem, 'parts' | 'steps'> & { servings?: number }, byId: Map<string, FoodItem>): Pick<FoodItem, 'kind' | 'category' | 'parts' | 'ingredients' | 'steps'> {
  // a cebola pode ser legume e tempero no mesmo prato: cada parte é uma linha
  const said = it.parts.filter((p) => byId.has(p.id))
  const parts = said.map((p) => byId.get(p.id)!)
  return {
    kind: 'preparo',
    category: 'receitas:principal',
    parts: [],
    ingredients: parts.map((p, i) => {
      const s = said[i]
      const as = s?.role === 'tempero' ? { spice: true } : {}
      if (s?.qty != null && !(isProduct(p) && s.unit === 'porção')) return { ...as, id: p.id, qty: s.qty, unit: isProduct(p) || isHomemade(p) ? (s.unit ?? null) : 'porções' }
      return isProduct(p) ? { ...as, id: p.id, qty: portionsToQty(p, s?.qty ?? (it.servings || 2)) || null, unit: p.unit ?? null } : { id: p.id, qty: p.servings || 2, unit: 'porções' }
    }),
    steps: it.steps.length ? it.steps : [...new Set(parts)].filter((p) => !isHomemade(p)).flatMap((p) => p.steps.map((s) => `${p.name}: ${s}`)),
  }
}

/** Dá para fazer com o que tem? Só diz que sim quando a quantidade de tudo está no Estoque; o que não tem controle não é adivinhado. */
export function canMake(needs: Consolidated[], byId: Map<string, FoodItem>) {
  return needs.length > 0 && needs.every((n) => {
    const it = byId.get(n.itemId)
    if (it?.stock == null || it.stock <= 0) return false
    if (isLoose(it)) return true
    const q = itemQty(n.need, n.unit, it)
    return q != null && q <= it.stock
  })
}

/** Falta no estoque? Medida que não vira a do estoque (2 fatias de um pacote) só falta quando acabou. Sem controle, não se sabe. */
export function lacks(it: Pick<FoodItem, 'stock' | 'unit' | 'yieldText'> | undefined, need: number, unit: string | null | undefined): boolean {
  if (it?.stock == null) return false
  const q = isLoose(it) ? null : itemQty(need, unit, it)
  return q == null ? it.stock <= 0 : it.stock < q
}

/** A que horas uma coisa combina: receitas pelo tipo, o resto pela categoria. */
export function slotsFor(it: FoodItem, cat?: { id: string; role?: string; drink?: boolean }): MealSlot[] {
  const t = recipeTypeOf(it)
  if (t) return t.slots
  if (cat?.id === 'sobremesas') return ['sobremesa']
  if (cat?.id === 'ideias-lanche') return ['lanche', 'cafe']
  if (cat?.id === 'ideias-cafe' || cat?.drink) return ['cafe', 'lanche']
  return ['almoco', 'jantar']
}

/* ── o desenho de cada comida pelo nome ── */
const FOOD_EMOJI: [RegExp, string][] = [
  [/^(linguica|salsicha)/, '🌭'],
  [/pao frances|baguete/, '🥖'],
  [/suco|limonada/, '🧃'], [/vitamina|smoothie|milk ?shake/, '🥤'], [/bolo de caneca|cupcake|muffin/, '🧁'], [/bolo|torta doce|cheesecake|brownie/, '🍰'], [/sorvete|gelato|picole/, '🍨'], [/pudim|flan|mousse|gelatina/, '🍮'],
  [/panqueca|crepioca|waffle/, '🥞'], [/pizza/, '🍕'], [/hamburguer|burger/, '🍔'], [/cachorro.quente|hot ?dog/, '🌭'], [/sanduiche|misto|toast/, '🥪'], [/wrap|burrito/, '🌯'], [/taco/, '🌮'], [/sopa|caldo de|caldo\b|canja|creme de abobora/, '🍲'],
  [/salada/, '🥗'], [/macarrao|espaguete|massa|lasanha|nhoque|rondelli|penne|talharim/, '🍝'], [/tapioca/, '🫓'], [/omelete|ovo mexido|ovos mexidos|ovo frito/, '🍳'], [/ovo/, '🥚'], [/iogurte|coalhada/, '🥣'], [/aveia|granola|cereal|mingau|chia|linhaca/, '🥣'],
  [/gelo de cafe|^gelos?\b|pedras? de cafe/, '🧊'], [/cafe gelado|iced coffee|frappe/, '🧋'], [/chantill?y/, '🍦'], [/calda|cobertura|caramelo/, '🍯'],
  [/cafe|cappuccino|capuccino|expresso|espresso|mocha|latte/, '☕'], [/\bcha\b|matcha|\bmate\b/, '🍵'], [/leite condensado|leite em po/, '🥫'], [/leite|creme de leite|nata/, '🥛'], [/manteiga|margarina/, '🧈'], [/queijo|mucarela|mussarela|parmesao|ricota|requeijao|cream cheese/, '🧀'],
  [/frango|peru|galinha|coxa/, '🍗'], [/bacon|presunto|linguica|calabresa|salame|peito de peru/, '🥓'], [/carne|bife|patinho|alcatra|costela|picanha|acem/, '🥩'], [/camarao/, '🦐'], [/peixe|atum|salmao|tilapia|sardinha|bacalhau/, '🐟'],
  [/batata.doce/, '🍠'], [/batata frita|batata palha/, '🍟'], [/batata/, '🥔'], [/arroz/, '🍚'], [/feijao|lentilha|grao.de.bico|ervilha/, '🫘'], [/pao|torrada|baguete/, '🍞'], [/farinha|fuba|amido|maizena|fermento|trigo/, '🌾'], [/biscoito|bolacha|cookie/, '🍪'],
  [/tomate/, '🍅'], [/cebola/, '🧅'], [/alho/, '🧄'], [/cenoura/, '🥕'], [/brocolis|couve.flor/, '🥦'], [/abobora|moranga/, '🎃'], [/abobrinha|pepino/, '🥒'], [/berinjela/, '🍆'], [/milho|pipoca/, '🌽'], [/pimentao/, '🫑'], [/pimenta/, '🌶️'], [/cogumelo|champignon/, '🍄'],
  [/alface|couve|espinafre|rucula|repolho|agriao|folha/, '🥬'], [/salsinha|cebolinha|coentro|manjericao|oregano|alecrim|hortela|tempero|louro|tomilho|chimichurri|lemon pepper|moscada|colorau|paprica|cominho|acafrao|curry|orega/, '🌿'], [/gengibre/, '🫚'], [/aipim|mandioca|inhame|beterraba|chuchu/, '🥔'], [/azeitona/, '🫒'], [/abacate/, '🥑'],
  [/banana/, '🍌'], [/maca\b|macas\b/, '🍎'], [/morango|frutas vermelhas|framboesa/, '🍓'], [/mirtilo|blueberry|acai/, '🫐'], [/limao/, '🍋'], [/laranja|tangerina|mexerica/, '🍊'], [/uva|passas/, '🍇'], [/manga|mamao/, '🥭'], [/abacaxi/, '🍍'], [/melancia/, '🍉'], [/melao/, '🍈'], [/pera\b/, '🍐'], [/pessego/, '🍑'], [/kiwi/, '🥝'], [/coco/, '🥥'], [/cereja/, '🍒'],
  [/chocolate|cacau|nutella/, '🍫'], [/\bmel\b/, '🍯'], [/acucar|adocante/, '🥄'], [/\bsal\b/, '🧂'], [/azeite|oleo|vinagre/, '🫙'], [/amendoim|castanha|nozes|amendoa/, '🥜'], [/molho|extrato|ketchup|mostarda|maionese/, '🥫'], [/agua/, '💧'], [/vinho/, '🍷'], [/gelo/, '🧊'],
]
const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
export function foodEmoji(name: string, fallback = '🍽️') {
  const n = plain(name)
  return FOOD_EMOJI.find(([r]) => r.test(n))?.[1] ?? fallback
}

/* ── vídeo da receita ── */
export interface RecipeVideo { url: string; site: 'YouTube' | 'Instagram' | 'TikTok'; embed: string | null; tall: boolean }
/** O link é de um vídeo do YouTube, do Instagram ou do TikTok? `embed` toca aqui; sem ele, abre no site. */
export function videoOf(url: string): RecipeVideo | null {
  let u: URL
  try {
    u = new URL(url.trim())
  } catch {
    return null
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null
  const h = u.hostname.replace(/^(www|m)\./, '')
  if (h === 'youtube.com' || h === 'youtu.be' || h === 'music.youtube.com') {
    const short = u.pathname.match(/^\/(shorts|live|embed)\/([\w-]{6,20})/)
    const id = h === 'youtu.be' ? u.pathname.slice(1) : (short?.[2] ?? u.searchParams.get('v') ?? '')
    return { url, site: 'YouTube', embed: /^[\w-]{6,20}$/.test(id) ? `https://www.youtube-nocookie.com/embed/${id}` : null, tall: short?.[1] === 'shorts' }
  }
  if (h === 'instagram.com') {
    const m = u.pathname.match(/\/(reels?|p|tv)\/([\w-]+)/)
    return { url, site: 'Instagram', embed: m ? `https://www.instagram.com/${m[1] === 'reels' ? 'reel' : m[1]}/${m[2]}/embed` : null, tall: true }
  }
  if (h === 'tiktok.com' || h.endsWith('.tiktok.com')) {
    const m = u.pathname.match(/\/video\/(\d+)/)
    return { url, site: 'TikTok', embed: m ? `https://www.tiktok.com/embed/v2/${m[1]}` : null, tall: true }
  }
  return null
}
export const recipeVideo = (it: Pick<FoodItem, 'links'>) => it.links.map((l) => videoOf(l.url)).find(Boolean) ?? null

/** As necessidades das refeições planejadas (cada item com as porções dele; sem porções, as da receita). */
export function needsOfMeals(meals: FoodMeal[], byId: Map<string, FoodItem>, slotLabel = (m: FoodMeal) => MEAL_SLOT_LABELS[m.slot]): Need[] {
  return meals.flatMap((m) =>
    m.items.flatMap((mi) => {
      const it = byId.get(mi.id)
      if (!it) return []
      const servings = mi.servings ?? (isProduct(it) ? 1 : it.servings || 2)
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

/** O preço de uma unidade: a média das compras ou, antes da primeira, o que ela escreveu no cadastro. */
export const unitPrice = (moves: StockMove[], it: Pick<FoodItem, 'id' | 'priceEst'>) => avgUnitPrice(moves, it.id) ?? it.priceEst ?? null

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

/** A página de um item: as receitas ficam em Receitas; o resto, na Biblioteca. */
export const foodPath = (it: Pick<FoodItem, 'kind' | 'category'>) => (isRecipe(it) || it.kind === 'montagem' ? '/corpo/alimentacao/receitas' : '/corpo/alimentacao/biblioteca')

const LITTLE = new Set(['com', 'para', 'dos', 'das', 'pro', 'uma', 'por'])
const words = (n: string) => n.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !LITTLE.has(w))
/** O mesmo produto escrito de outro jeito: todas as palavras do nome menor (duas ou mais) estão no maior. “Leite” não vira “Leite de coco”. */
export function sameProduct(a: string, b: string): boolean {
  const [x, y] = [words(a), words(b)].sort((m, n) => m.length - n.length) as [string[], string[]]
  return x.length >= 2 ? x.every((w) => y.includes(w)) : x.length === 1 && y.length === 1 && x[0] === y[0]
}
