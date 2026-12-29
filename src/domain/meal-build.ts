import type { FoodItem, FoodPart, MealSlot } from './entities'
import { isProduct, portionsPer, round } from './food'

/**
 * Montar prato (30/12, prévia aprovada): as partes de cada horário. O almoço e o jantar têm um prato só; o café e o lanche têm
 * o de comer e o de beber. `role` é a parte: diz o que aparece nela (o que ela marcou em “Onde aparece” ou, sem marcar, o nome e a categoria).
 */
export type BuildSide = 'prato' | 'comer' | 'beber'
export interface BuildStep { role: string; label: string; min: number; hint: string }
export const BUILDS: Record<BuildSide, Record<string, BuildStep[]>> = {
  prato: {
    Tradicional: [
      { role: 'proteina', label: 'Proteína', min: 1, hint: 'pelo menos uma' },
      { role: 'acompanhamento', label: 'Acompanhamento', min: 1, hint: 'pelo menos um' },
      { role: 'legume', label: 'Legumes e vegetais', min: 1, hint: 'pelo menos um' },
      { role: 'molho', label: 'Molhos', min: 0, hint: 'se quiser' },
      { role: 'tempero', label: 'Temperos', min: 0, hint: 'se quiser' },
      { role: 'extra', label: 'Extras', min: 0, hint: 'se quiser' },
    ],
    Massa: [
      { role: 'massa', label: 'Massa', min: 1, hint: 'pelo menos uma' },
      { role: 'molho', label: 'Molhos', min: 1, hint: 'um ou mais' },
      { role: 'tempero', label: 'Temperos', min: 0, hint: 'se quiser' },
      { role: 'proteina', label: 'Proteína', min: 1, hint: 'pelo menos uma' },
      { role: 'legume', label: 'Legumes', min: 0, hint: 'se quiser' },
      { role: 'extra', label: 'Extras', min: 0, hint: 'se quiser' },
    ],
    'Prato inteiro': [
      { role: 'inteiro', label: 'Receita do prato', min: 1, hint: 'o prato inteiro já pronto' },
      { role: 'acompanhamento', label: 'Acompanhamento', min: 0, hint: 'se quiser' },
      { role: 'legume', label: 'Legumes e vegetais', min: 0, hint: 'se quiser' },
      { role: 'molho', label: 'Molhos', min: 0, hint: 'se quiser' },
      { role: 'tempero', label: 'Temperos', min: 0, hint: 'se quiser' },
      { role: 'extra', label: 'Extras', min: 0, hint: 'se quiser' },
    ],
  },
  comer: {
    Sanduíche: [
      { role: 'c-pao', label: 'Pão', min: 1, hint: 'escolha um' },
      { role: 'c-recheio', label: 'Recheio', min: 0, hint: 'quantos quiser' },
      { role: 'c-creme', label: 'Queijos e cremes', min: 0, hint: 'se quiser' },
      { role: 'c-verdura', label: 'Verduras', min: 0, hint: 'se quiser' },
      { role: 'c-molho', label: 'Molhos', min: 0, hint: 'se quiser' },
    ],
    Tapioca: [
      { role: 'c-goma', label: 'Massa', min: 1, hint: 'escolha uma' },
      { role: 'c-trecheio', label: 'Recheio', min: 0, hint: 'quantos quiser' },
    ],
    'Frutas e avulsos': [
      { role: 'c-fruta', label: 'Frutas', min: 0, hint: 'quantas quiser' },
      { role: 'c-acomp', label: 'Para acompanhar', min: 0, hint: 'se quiser' },
    ],
    'Já pronto': [{ role: 'c-pronto', label: 'Das suas receitas', min: 1, hint: 'escolha' }],
  },
  beber: {
    Vitamina: [
      { role: 'b-base', label: 'Base', min: 1, hint: 'escolha uma' },
      { role: 'b-fruta', label: 'Frutas', min: 0, hint: 'quantas quiser' },
      { role: 'b-reforco', label: 'Para reforçar', min: 0, hint: 'se quiser' },
      { role: 'b-adocar', label: 'Adoçar', min: 0, hint: 'se quiser' },
    ],
    Café: [
      { role: 'b-cafe', label: 'Café', min: 1, hint: 'escolha um' },
      { role: 'b-leite', label: 'Leite', min: 0, hint: 'se quiser' },
      { role: 'b-topo', label: 'Por cima', min: 0, hint: 'se quiser' },
      { role: 'b-adocar', label: 'Adoçar', min: 0, hint: 'se quiser' },
    ],
    Suco: [
      { role: 'b-fruta', label: 'Frutas', min: 1, hint: 'uma ou mais' },
      { role: 'b-base', label: 'Base', min: 0, hint: 'se quiser' },
      { role: 'b-adocar', label: 'Adoçar', min: 0, hint: 'se quiser' },
    ],
    'Já pronto': [{ role: 'b-pronto', label: 'Das suas bebidas', min: 1, hint: 'escolha' }],
  },
}
export const sidesOf = (slot: MealSlot): BuildSide[] => (slot === 'cafe' || slot === 'lanche' ? ['comer', 'beber'] : ['prato'])
/** O recheio aceita os jeitos de preparar de uma proteína (frango desfiado). */
export const FILLINGS = ['c-recheio', 'c-trecheio']

/** “Onde aparece” no cadastro: as partes que dá para marcar. */
export const PLACES: { group: string; list: { key: string; label: string }[] }[] = [
  { group: 'Café e lanche, para comer', list: [{ key: 'c-pao', label: 'Pão' }, { key: 'c-recheio', label: 'Recheio do sanduíche' }, { key: 'c-creme', label: 'Queijos e cremes' }, { key: 'c-verdura', label: 'Verduras do sanduíche' }, { key: 'c-molho', label: 'Molhos do sanduíche' }, { key: 'c-goma', label: 'Massa da tapioca' }, { key: 'c-trecheio', label: 'Recheio da tapioca' }, { key: 'c-fruta', label: 'Frutas' }, { key: 'c-acomp', label: 'Para acompanhar' }, { key: 'c-pronto', label: 'Já pronto' }] },
  { group: 'Café e lanche, para beber', list: [{ key: 'b-base', label: 'Base da vitamina' }, { key: 'b-fruta', label: 'Fruta de vitamina e suco' }, { key: 'b-reforco', label: 'Para reforçar' }, { key: 'b-cafe', label: 'Café' }, { key: 'b-leite', label: 'Leite do café' }, { key: 'b-topo', label: 'Por cima do café' }, { key: 'b-adocar', label: 'Adoçar' }, { key: 'b-pronto', label: 'Bebida pronta' }] },
  { group: 'Almoço e jantar', list: [{ key: 'proteina', label: 'Proteína' }, { key: 'acompanhamento', label: 'Acompanhamento' }, { key: 'legume', label: 'Legumes e vegetais' }, { key: 'molho', label: 'Molhos' }, { key: 'tempero', label: 'Temperos' }, { key: 'massa', label: 'Massa' }, { key: 'extra', label: 'Extras' }] },
]

const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
const FRUIT = 'banana|morango|mamao|laranja|maca|manga|abacate|abacaxi|uva|pera|kiwi|melao|melancia|goiaba|maracuja|limao|tangerina|mexerica|acerola|pessego|ameixa|amora|framboesa|mirtilo|blueberry|acai|frutas? vermelhas?|polpa'
const start = (words: string) => new RegExp(`^(?:${words})s?(?![a-z])`)
/** Pelo começo do nome: “bolo de banana” é bolo, não é fruta. */
const BY_NAME: [string, RegExp][] = [
  ['tempero', start('alho|cebola|cebolinha|salsinha|salsa|coentro|sal|pimenta|oregano|cominho|colorau|paprica|curry|acafrao|louro|alecrim|manjericao|tomilho|tempero|gengibre|noz.moscada|caldo de|shoyu|vinagre')],
  ['c-pao', /^(pao(?! de queijo)|paes|baguete|bisnaguinha|croissant|torrada|wrap|rap ?10|brioche|ciabatta)/],
  ['c-recheio', start('ovo|frango|peito de (?:frango|peru)|file de frango|presunto|mortadela|salame|salaminho|linguica|calabresa|salsicha|atum|sardinha|hamburguer|carne moida|carne desfiada|bacon|blanquet|rosbife|pate')],
  ['c-trecheio', start('ovo|frango|peito de (?:frango|peru)|presunto|carne moida|carne desfiada|carne seca|atum|queijo|mussarela|requeijao|coco|banana|morango|leite condensado|doce de leite|geleia|creme de avela')],
  ['c-creme', start('queijo|mussarela|mucarela|muzarela|requeijao|cream cheese|manteiga|margarina|ricota|cottage|geleia|creme de ricota|creme de avela|pasta de amendoim|polenguinho')],
  ['c-verdura', start('alface|tomate|rucula|agriao|cenoura|cebola|pepino|milho|repolho|picles')],
  ['c-molho', start('maionese|ketchup|catchup|mostarda|azeite|molho|barbecue')],
  ['c-goma', start('goma|tapioca|polvilho')],
  ['c-fruta', start(FRUIT)],
  ['c-acomp', start('ovo|iogurte|aveia|mel|granola|castanha|amendoa|noz|nozes|biscoito|bolacha|torrada')],
  ['c-pronto', start('pao de queijo|bolo|biscoito|bolacha|cookie|salgado|esfiha|esfirra|torta|coxinha|croissant')],
  ['b-base', /^(leite(?! (condensado|em po|de coco))|iogurte|agua|kefir|bebida (vegetal|de))/],
  ['b-fruta', start(FRUIT)],
  ['b-reforco', start('aveia|pasta de amendoim|amendoim|chocolate em po|cacau|achocolatado|whey|chia|linhaca|granola|leite em po|colageno')],
  ['b-cafe', /^(cafe|capsula)/],
  ['b-leite', /^(leite(?! de coco)|creme de leite|chantilly|bebida (vegetal|de))/],
  ['b-topo', start('canela|chocolate|cacau|chantilly|doce de leite')],
  ['b-adocar', start('mel|acucar|adocante|xilitol|stevia|leite condensado|melado')],
  ['b-pronto', start('suco|cha|refrigerante|cappuccino|achocolatado|vitamina|agua de coco|energetico')],
]

/** Onde uma coisa aparece sem ela marcar nada: a parte do prato (da categoria) e o que o nome diz. */
export function suggestPlaces(it: Pick<FoodItem, 'name' | 'kind' | 'category' | 'ingredients' | 'parts' | 'steps'>, role: string | (string | undefined)[] | null | undefined, o: { drink?: boolean; slots?: MealSlot[] } = {}): string[] {
  const roles = (Array.isArray(role) ? role : [role]).filter((r): r is string => !!r)
  const out = new Set<string>(roles)
  const small = !!o.slots?.some((s) => s === 'cafe' || s === 'lanche')
  if (o.drink) return [...out, 'b-pronto']
  // uma receita só entra como parte do lanche quando é parte de alguma coisa (o frango desfiado, o molho), nunca o prato inteiro
  if (!isProduct(it) && (roles.includes('inteiro') || small)) return small ? [...out, 'c-pronto'] : [...out]
  const n = plain(it.name)
  for (const [key, re] of BY_NAME) if (re.test(n) && (isProduct(it) || key.startsWith('c-'))) out.add(key)
  return [...out]
}

/** Quanto vai de uma coisa por pessoa, para começar (ela ajusta): 2 fatias de pão, 1 colher de mel, 200 ml de leite. */
export interface Measure { n: number; u: string }
const BY_MEASURE: [RegExp, Measure][] = [
  [/^(sal(?![a-z])|pimenta|oregano|cominho|colorau|paprica|curry|acafrao|louro|alecrim|tomilho|noz.moscada)/, { n: 1, u: 'pitada' }],
  [/^pao (de forma|integral|de leite)|^torrada/, { n: 2, u: 'fatia' }],
  [/^(presunto|mortadela|salame|peito de peru|blanquet|tomate|pepino|cebola)/, { n: 2, u: 'fatia' }],
  [/^(queijo(?! ralado)|mussarela|mucarela|muzarela|bacon|bolo|torta|mamao|abacaxi|melao|melancia)/, { n: 1, u: 'fatia' }],
  [/^(requeijao|cream cheese|manteiga|margarina|geleia|maionese|ketchup|catchup|mostarda|azeite|mel(?![a-z])|acucar|aveia|granola|chia|linhaca|cacau|chocolate em po|achocolatado|pasta de amendoim|leite em po|leite condensado|doce de leite|creme de|chantilly|cafe soluvel|ricota|cottage|queijo ralado|whey|pate)/, { n: 1, u: 'colher' }],
  [/^(alface|rucula|agriao|repolho)/, { n: 2, u: 'folha' }],
  [/^canela/, { n: 1, u: 'pitada' }],
  [/^(leite|agua|bebida|kefir|suco|cha|refrigerante|cappuccino)/, { n: 200, u: 'ml' }],
  [/^iogurte/, { n: 150, u: 'ml' }],
  [/^cafe/, { n: 150, u: 'ml' }],
]
export const MEASURES = ['un', 'porção', 'fatia', 'colher', 'folha', 'dente', 'pitada', 'g', 'ml']
export const measureStep = (u: string) => (u === 'g' || u === 'ml' ? 50 : 1)
export const measureStart = (u: string) => (u === 'g' ? 100 : u === 'ml' ? 200 : 1)
export function defaultMeasure(it: Pick<FoodItem, 'name' | 'unit' | 'yieldText' | 'kind' | 'category' | 'ingredients' | 'parts' | 'steps'>): Measure {
  if (!isProduct(it) || portionsPer(it)) return { n: 1, u: 'porção' }
  if (/^alho(?! poro)/.test(plain(it.name))) return { n: 1, u: 'dente' }
  const own = (it.unit ?? '').toLowerCase()
  // o que ela conta por unidade (linguiça, ovo) vai por unidade
  if (own === 'un') return { n: 1, u: 'un' }
  const known = BY_MEASURE.find(([re]) => re.test(plain(it.name)))?.[1]
  if (known) return known
  return own === 'kg' || own === 'g' ? { n: 100, u: 'g' } : own === 'l' || own === 'ml' ? { n: 200, u: 'ml' } : { n: 1, u: 'un' }
}

/** As partes escolhidas com a quantidade para todas as pessoas (é assim que o prato guarda). */
export const partsFor = (chosen: { id: string; role: string }[], measure: (id: string) => Measure, people: number): FoodPart[] => chosen.map((c) => ({ ...c, qty: round(measure(c.id).n * people, 3), unit: measure(c.id).u }))

const low = (s: string) => s.charAt(0).toLowerCase() + s.slice(1)
const joinE = (l: string[]) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} e ${l.at(-1)}` : (l[0] ?? ''))
/** O nome que o prato ganha sozinho: “Sanduíche de linguiça e queijo”, “Café com leite”. */
export function autoName(side: BuildSide, type: string, chosen: { name: string; role: string }[]): string {
  if (!chosen.length) return ''
  if (side === 'prato') return chosen.slice(0, 4).map((c) => c.name).join(', ')
  if (type === 'Já pronto' || type === 'Frutas e avulsos') return joinE(chosen.slice(0, 4).map((c, i) => (i ? low(c.name) : c.name)))
  const first = BUILDS[side][type]![0]!.role
  const rest = chosen.filter((c) => (type === 'Suco' ? c.role === 'b-fruta' : c.role !== first && c.role !== 'b-adocar')).slice(0, 3)
  return rest.length ? `${type} ${type === 'Café' ? 'com' : 'de'} ${joinE(rest.map((c) => low(c.name)))}` : type === 'Café' ? chosen[0]!.name : `${type}: ${joinE(chosen.slice(0, 3).map((c) => low(c.name)))}`
}
/** A categoria da bebida montada, para ela aparecer depois em “+ beber”. */
export const DRINK_CATS: Record<string, { cat: string; recipe: string }> = { Vitamina: { cat: 'vitaminas', recipe: 'receitas:vitamina' }, Café: { cat: 'cafes', recipe: 'receitas:cafe-quente' }, Suco: { cat: 'sucos', recipe: 'receitas:suco' }, 'Já pronto': { cat: 'sucos', recipe: 'receitas:suco' } }
export const DRINK_COLORS: Record<string, string> = { Vitamina: '#f1c9d6', Café: '#b58d78', Suco: '#f0b48f', 'Já pronto': '#cdb6d8' }
