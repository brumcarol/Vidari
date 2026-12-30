import type { FoodCat } from './food'

/**
 * A Biblioteca é o que ela compra; Receitas, o que ela prepara (30/12). Aqui: as categorias do que se compra, a categoria que o nome indica
 * e o ingrediente escrito do jeito dela (“2 dentes de alho”). Sem tela.
 */

const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()

/** As categorias que faltavam para o que se compra. `ex` ajuda a achar onde pôr. */
export const PANTRY_CATS: (FoodCat & { after: string })[] = [
  { id: 'frutas', label: 'Frutas', color: '#a8446c', kind: 'ingrediente', after: 'legumes' },
  { id: 'laticinios', label: 'Leite, queijos e frios', color: '#4f6fb0', kind: 'ingrediente', after: 'massas' },
  { id: 'paes', label: 'Pães e tapioca', color: '#8a5140', kind: 'ingrediente', after: 'laticinios' },
  { id: 'cafe-cha', label: 'Café e chá', color: '#6b4636', kind: 'ingrediente', after: 'paes' },
  { id: 'farinhas', label: 'Farinha, açúcar e fermento', color: '#7d7790', kind: 'ingrediente', after: 'cafe-cha' },
  { id: 'coberturas', label: 'Chocolate, caldas e coberturas', color: '#7a4a5c', kind: 'ingrediente', after: 'farinhas' },
  { id: 'prontos', label: 'Pronto para comer', color: '#3f8f8f', kind: 'ingrediente', after: 'coberturas' },
]
/** Exemplos de cada categoria, para saber onde pôr. */
export const CAT_EXAMPLES: Record<string, string> = {
  proteinas: 'Peito de frango, carne moída, linguiça, ovo', acompanhamentos: 'Arroz, feijão, batata, aipim', legumes: 'Cebola, tomate, brócolis, alface', molhos: 'Molho de tomate, maionese, mostarda',
  temperos: 'Alho, cebola, tomate, sal, orégano', massas: 'Macarrão, nhoque', extras: 'O que não couber nas outras', frutas: 'Banana, morango, limão', laticinios: 'Leite, queijo, requeijão, presunto', paes: 'Pão de forma, goma de tapioca',
  'cafe-cha': 'Pó de café, café solúvel, cápsula, chá', farinhas: 'Farinha, açúcar, fermento, amido, aveia, óleo', coberturas: 'Chocolate em pó, leite condensado, calda de caramelo, chantilly', prontos: 'Pão de queijo, lasanha congelada, biscoito',
}
/** Categorias antigas que são coisas preparadas: só aparecem se já tiver alguma coisa nelas. Nada é movido nem apagado. */
export const OLD_CATS = ['sobremesas', 'sucos', 'cafes', 'vitaminas', 'ideias-cafe', 'ideias-lanche', 'ingredientes']

/** Põe as categorias novas nas que ela já tem, cada uma no lugar certo. Uma com o mesmo nome continua sendo a dela. */
export function withPantry(list: FoodCat[]): FoodCat[] {
  const out = [...list]
  for (const { after, ...c } of PANTRY_CATS) {
    if (out.some((x) => x.id === c.id || plain(x.label) === plain(c.label))) continue
    const at = out.findIndex((x) => x.id === after)
    out.splice(at < 0 ? out.length : at + 1, 0, c)
  }
  return out
}

const w = (words: string) => new RegExp(`^(?:${words})(?:s|es)?(?![a-z])`)
const BY_NAME: [RegExp, string[]][] = [
  [w('molho|maionese|ketchup|catchup|mostarda|barbecue'), ['molhos']],
  [/^(pao de queijo|lasanha|biscoito|bolacha|salgadinho|coxinha|pizza|nuggets|bolo|torta)/, ['prontos']],
  [w('cebola|cebola roxa|tomate|pimentao|pimentoe'), ['legumes', 'temperos']],
  [w('alho|cebolinha|salsinha|salsa|coentro|sal|pimenta|oregano|cominho|colorau|paprica|curry|acafrao|louro|alecrim|manjericao|tomilho|tempero|gengibre|noz.moscada|caldo de|shoyu|vinagre'), ['temperos']],
  [w('peito de frango|frango|sobrecoxa|coxa|file|carne|patinho|alcatra|acem|bife|linguica|calabresa|bacon|ovo|peixe|tilapia|salmao|atum|sardinha|camarao|hamburguer|salsicha'), ['proteinas']],
  [w('arroz|feijao|feijoe|batata|batata.doce|aipim|mandioca|inhame|lentilha|grao de bico|ervilha|farofa|quinoa'), ['acompanhamentos']],
  [w('macarrao|espaguete|nhoque|penne|talharim|massa|rondelli'), ['massas']],
  [w('brocoli|brocolis|cenoura|alface|abobrinha|abobora|milho|couve|couve.flor|repolho|rucula|agriao|espinafre|pepino|beterraba|vagem|chuchu|quiabo|berinjela'), ['legumes']],
  [w('banana|morango|mamao|laranja|maca|manga|abacate|abacaxi|uva|pera|kiwi|melao|melancia|goiaba|maracuja|limao|limoe|tangerina|acerola|ameixa|frutas? vermelhas?|polpa'), ['frutas']],
  [/^(leite condensado|chocolate|cacau|achocolatado|calda|cobertura|chantill?y|granulado|gotas|doce de leite|creme de avela|marshmallow|caramelo)/, ['coberturas']],
  [w('leite|queijo|mussarela|mucarela|requeijao|iogurte|manteiga|margarina|creme de leite|cream cheese|ricota|cottage|presunto|mortadela|salame|peito de peru|blanquet'), ['laticinios']],
  [w('pao|paes|baguete|bisnaguinha|croissant|torrada|wrap|goma|tapioca|polvilho'), ['paes']],
  [/^(po de cafe|cafe|capsula|cha(?![a-z])|cappuccino|capuccino|mate(?![a-z]))/, ['cafe-cha']],
  [w('farinha|acucar|fermento|amido|maizena|aveia|granola|oleo|azeite|bicarbonato|adocante|mel|fuba|essencia|baunilha|gelatina'), ['farinhas']],
]
/** A categoria (ou as categorias) que o nome indica; vazio quando não dá para saber. */
export const guessCats = (name: string): string[] => BY_NAME.find(([re]) => re.test(plain(name)))?.[1] ?? []

const MARKET: Record<string, string> = { proteinas: 'proteinas', acompanhamentos: 'graos', legumes: 'verduras', molhos: 'molhos', temperos: 'temperos', massas: 'massas', frutas: 'frutas', laticinios: 'laticinios', paes: 'padaria', 'cafe-cha': 'mercearia', farinhas: 'mercearia', coberturas: 'doces', prontos: 'mercearia', extras: 'mercearia' }
/** A categoria do Mercado que combina com a da Biblioteca (o presunto é frio; a batata e o alho, verdura). */
export const guessMarket = (name: string, cats: string[]): string | null => {
  const n = plain(name)
  if (/^(presunto|mortadela|salame|peito de peru|blanquet|queijo|mussarela|mucarela)/.test(n)) return 'frios'
  if (/^(batata(?! (frita|palha))|aipim|mandioca|inhame|alho|cebola|cebolinha|salsinha|coentro|gengibre)/.test(n)) return 'verduras'
  if (/^leite em po/.test(n)) return 'mercearia'
  return MARKET[cats[0] ?? ''] ?? null
}
/** Sal, açúcar, fermento: não vale a pena medir cada colher. */
export const looseByName = (name: string) => /^(sal(?![a-z])|acucar|fermento|bicarbonato|pimenta|oregano|cominho|colorau|paprica|curry|acafrao|louro|alecrim|manjericao|tomilho|canela|adocante|essencia|oleo|azeite|vinagre)/.test(plain(name))

/** Onde a categoria aparece no café e no lanche, quando o nome não diz. */
export const CAT_PLACES: Record<string, string[]> = { frutas: ['c-fruta', 'b-fruta'], paes: ['c-pao'], 'cafe-cha': ['b-cafe'], coberturas: ['b-topo'], prontos: ['c-pronto'] }

const UNITS: [RegExp, string][] = [
  [/^(kg|quilos?|kilos?)$/, 'kg'], [/^(g|gr|gramas?)$/, 'g'], [/^ml$/, 'ml'], [/^(l|litros?)$/, 'L'], [/^(un|unidades?)$/, 'un'], [/^dentes?$/, 'dente'], [/^colher(es)?$/, 'colher'], [/^x[ií]caras?$/, 'xícara'], [/^copos?$/, 'copo'],
  [/^fatias?$/, 'fatia'], [/^pitadas?$/, 'pitada'], [/^folhas?$/, 'folha'], [/^latas?$/, 'lata'], [/^caixas?$/, 'caixa'], [/^pacotes?$/, 'pacote'], [/^porç(ão|ões)$/, 'porção'], [/^(cubos?|pedras?|pedrinhas?)$/, 'un'],
]
const WORDS: Record<string, number> = { um: 1, uma: 1, dois: 2, duas: 2, meio: 0.5, meia: 0.5, três: 3, tres: 3, quatro: 4 }
const number = (s: string) => {
  const f = /^(\d+)\/(\d+)$/.exec(s)
  const n = f ? Number(f[1]) / Number(f[2]) : (WORDS[s.toLowerCase()] ?? Number(s.replace(',', '.')))
  return Number.isFinite(n) ? Math.round(n * 1000) / 1000 : null
}
/** “2 dentes de alho” → 2, dente, Alho. Sem número, vai só o nome (a gosto). Um número que não é quantidade (“7 grãos”) nunca some do nome à toa. */
export function parseIngredient(text: string): { name: string; qty: number | null; unit: string | null } {
  const t = text.trim().replace(/\s+/g, ' ')
  const m = /^(\d+\/\d+|\d+(?:[.,]\d+)?|um|uma|dois|duas|meio|meia|três|tres|quatro)\s*(.+)$/i.exec(t)
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
  const qty = m ? number(m[1]!) : null
  if (!m || qty == null) return { name: cap(t), qty: null, unit: null }
  let rest = m[2]!.split(' ')
  const unit = rest.length > 1 ? UNITS.find(([re]) => re.test(rest[0]!.toLowerCase()))?.[1] : undefined
  if (unit) {
    rest = rest.slice(1)
    // colher de sopa e de chá: a medida é a colher
    if (unit === 'colher' && /^\(?(de|da)?$/i.test(rest[0] ?? '') && /^\(?(sopa|ch[áa]|sobremesa)\)?$/i.test(rest[1] ?? '') && rest.length > 2) rest = rest.slice(2)
    if (/^(de|do|da)$/i.test(rest[0]!) && rest.length > 1) rest = rest.slice(1)
  }
  return { name: cap(rest.join(' ')), qty, unit: unit ?? 'un' }
}
const stem = (s: string) => plain(s).split(' ').map((x) => (x.length > 3 ? x.replace(/(oes|aes)$/, 'ao').replace(/s$/, '') : x)).join(' ')
/** O que ela já tem na Biblioteca com esse nome: o igual (também no plural) e os parecidos. */
export function findNamed<T extends { name: string }>(name: string, items: T[]): { same: T | null; near: T[] } {
  const n = stem(name)
  if (!n) return { same: null, near: [] }
  const same = items.find((i) => stem(i.name) === n) ?? null
  return { same, near: items.filter((i) => i !== same && stem(i.name).includes(n)).slice(0, 5) }
}
