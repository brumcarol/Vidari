import type { FinCat } from './finance'
import { addDaysISO } from '@/lib/format'
import { fold } from '@/lib/search'

/** O que o app entendeu do gasto escrito do jeito dela (27/12): “mercado da esquina, pão e leite, 23,50 pix”. */
export interface QuickExpense {
  amount: number | null
  where: string | null
  what: string | null
  method: string | null
  date: string
}

const MONEY = String.raw`(?:\d{1,3}(?:\.\d{3})+|\d+)(?:[.,]\d{1,2})?`
const toNumber = (s: string) => Number(/,\d{1,2}$/.test(s) || /^\d{1,3}(\.\d{3})+$/.test(s) ? s.replace(/\./g, '').replace(',', '.') : s)
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

export function parseQuickExpense(text: string, methods: string[], today: string): QuickExpense {
  let t = ` ${text.replace(/\s+/g, ' ').trim()} `
  const take = (re: RegExp) => {
    const m = t.match(re)
    if (m) t = t.replace(m[0], ', ')
    return m
  }
  // o dia (antes do valor, para “12/01” não virar dinheiro)
  let date = today
  const dm = take(/\s(?:dia )?(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?(?=[\s,])/)
  if (dm && +dm[1]! >= 1 && +dm[1]! <= 31 && +dm[2]! >= 1 && +dm[2]! <= 12) {
    const iso = (y: number) => `${y}-${dm[2]!.padStart(2, '0')}-${dm[1]!.padStart(2, '0')}`
    const y = +(dm[3] ?? today.slice(0, 4))
    date = !dm[3] && iso(y) > today ? iso(y - 1) : iso(y)
  } else if (take(/\santeontem(?=[\s,])/i)) date = addDaysISO(today, -2)
  else if (take(/\sontem(?=[\s,])/i)) date = addDaysISO(today, -1)
  else take(/\shoje(?=[\s,])/i)
  // como pagou: o nome da forma dela ou o jeito curto (“débito”, “crédito”)
  let method: string | null = null
  const find = (re: RegExp) => methods.find((m) => re.test(fold(m))) ?? null
  const short: [RegExp, RegExp][] = [[/\s(?:n[oa] |com |de )?(?:cart[aã]o (?:de |no )?)?cr[eé]dito(?=[\s,])/i, /credito/], [/\s(?:n[oa] |com |de )?(?:cart[aã]o (?:de |no )?)?d[eé]bito(?=[\s,])/i, /debito(?! auto)/], [/\s(?:n[oa] |com |por )?pix(?=[\s,])/i, /pix/], [/\s(?:em |com |no )?dinheiro(?=[\s,])/i, /dinheiro/], [/\s(?:n[oa] |com |de )?boleto(?=[\s,])/i, /boleto/], [/\s(?:n[oa] |com |de )?cart[aã]o(?=[\s,])/i, /cartao/]]
  for (const [re, name] of short) {
    const m = find(name)
    if (m && take(re)) {
      method = m
      break
    }
  }
  if (!method) for (const m of methods) if (fold(t).includes(` ${fold(m)}`)) method ??= m
  // o valor: com R$, com “reais”, com centavos ou, por fim, o último número
  const money = take(new RegExp(String.raw`\sR\$\s?(${MONEY})(?=[\s,])`, 'i')) ?? take(new RegExp(String.raw`\s(${MONEY})\s?(?:reais|real|conto|contos)(?=[\s,])`, 'i')) ?? take(/\s((?:\d{1,3}(?:\.\d{3})+|\d+)[.,]\d{2})(?=[\s,])/) ?? take(new RegExp(String.raw`\s(${MONEY})(?=[\s,]+$)`)) ?? take(new RegExp(String.raw`(?<=^|,)\s*(${MONEY})(?=[\s,])`))
  const amount = money ? toNumber(money[1]!) : null
  // o resto: “onde, o que foi” ou “o que foi no lugar”
  const parts = t.split(',').map((x) => x.trim().replace(/^(?:gastei|paguei|comprei)\s+/i, '').replace(/\s+(?:de|por|em)$/i, '').trim()).filter(Boolean)
  let where: string | null = null
  let what: string | null = null
  const at = parts.length === 1 ? parts[0]!.match(/^(?:(.*?)\s+)?(?:no|na|nos|nas)\s+(.+)$/i) : null
  if (at) {
    what = at[1]?.trim() || null
    where = at[2]!.trim()
  } else if (parts.length === 1) what = parts[0]!
  else if (parts.length) {
    where = parts[0]!.replace(/^(?:no|na|nos|nas)\s+/i, '')
    what = parts.slice(1).join(', ')
  }
  return { amount: amount && amount > 0 ? amount : null, where: where && cap(where), what: what && cap(what), method, date }
}

const HINTS: [string, RegExp][] = [
  ['delivery', /ifood|delivery|entrega|rappi/],
  ['farmacia', /farmacia|remedio|drogaria/],
  ['transporte', /uber|99|onibus|metro|gasolina|taxi|passagem|estacionamento/],
  ['beleza', /salao|manicure|unha|cabelo|batom|perfume|maquiagem|depilacao|sobrancelha|esmalte/],
  ['restaurantes', /restaurante|almoco|jantar|pizz|rodizio|bar\b/],
  ['lanches', /lanch|cafe\b|salgad|sorvete|acai|doce/],
  ['alimentacao', /mercad|padaria|feira|acougue|hortifruti|pao|leite|arroz|supermercado/],
  ['presentes', /presente/],
  ['passeios', /passeio|museu|parque|viagem/],
  ['lazer', /cinema|show|teatro|jogo|ingresso/],
  ['compras', /shopping|roupa|sapato|loja|livro|bolsa/],
]
/** A categoria provável: a do último gasto igual ou a que as palavras indicam. */
export function guessExpenseCat(e: Pick<QuickExpense, 'where' | 'what'>, cats: FinCat[], past: { description: string; notes?: string | null; category?: string | null }[]): string {
  const words = [e.what, e.where].filter((x): x is string => !!x).map(fold)
  const same = past.find((p) => p.category && cats.some((c) => c.id === p.category) && words.some((w) => fold(p.description) === w || fold(p.notes ?? '') === w))
  if (same) return same.category!
  const text = words.join(' ')
  const own = cats.find((c) => fold(c.name).length > 3 && text.includes(fold(c.name)))
  if (own) return own.id
  const hit = HINTS.find(([id, re]) => re.test(text) && cats.some((c) => c.id === id))
  return hit?.[0] ?? cats.find((c) => c.id === 'outros' || c.id === 'outras')?.id ?? cats[0]?.id ?? ''
}
