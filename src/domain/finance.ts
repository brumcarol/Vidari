import type { FinBill, FinExpense, FinIncome, FinInvestment, FinInvestmentMove, FinRecurrence, FinReserve, FinReserveMove } from './entities'
import { addDaysISO, weekdayOfISO } from '@/lib/format'

/**
 * FINANÇAS — a regra única de todos os cálculos (14/12).
 * Todas as páginas, o painel e os blocos usam só estas funções, para que nenhum número saia diferente de uma tela para outra.
 *
 * Os quatro "lugares" do dinheiro nunca se misturam:
 *  - saldo disponível: o saldo inicial + entradas recebidas − contas pagas − gastos − o que foi para a reserva ou para investimentos
 *    + o que voltou deles. Entradas previstas e contas pendentes não contam.
 *  - reserva: o valor inicial + depósitos − retiradas ± ajustes. Depósito e retirada são transferências (não são consumo).
 *  - investimentos: o último valor informado + aportes e − resgates feitos depois dele (sem valor informado, o que foi aportado).
 *  - patrimônio = saldo disponível + reserva + investimentos. Como cada real está em um lugar só, nada conta duas vezes.
 * Tudo vem dos registros: se algo falta (sem saldo inicial, valor de investimento sem atualização…), o cálculo avisa em vez de estimar.
 */

/* ---------- dinheiro e datas ---------- */

/** Soma em centavos (sem erro de arredondamento). */
export const cents = (n: number) => Math.round(n * 100)
export const sum = (list: number[]) => list.reduce((s, n) => s + cents(n), 0) / 100
const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
export const fmtBRL = (n: number) => brl.format(n)
/** Valor curto para eixos de gráfico: R$ 1,2 mil, R$ 3,4 mi. */
export function fmtShort(n: number) {
  const a = Math.abs(n)
  const sign = n < 0 ? '−' : ''
  if (a >= 1e6) return `${sign}R$ ${(a / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi`
  if (a >= 1e3) return `${sign}R$ ${(a / 1e3).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil`
  return `${sign}R$ ${a.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}`
}
/** Lê um valor digitado no jeito brasileiro (1.234,56, 6.000 ou 1234.56). Vazio ou inválido = null. */
export function parseMoney(text: string): number | null {
  const t = text.replace(/[R$\s]/g, '').trim()
  if (!t) return null
  // com vírgula: o ponto separa milhares (1.234,56); sem vírgula, "6.000" e "1.500.000" também são milhares (jeito brasileiro)
  const norm = t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : /^-?\d{1,3}(\.\d{3})+$/.test(t) ? t.replace(/\./g, '') : t
  const n = Number(norm)
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : null
}
export const moneyInput = (n: number | null | undefined) => (n == null ? '' : n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }))

export type YM = string // AAAA-MM
export const ymOf = (iso: string): YM => iso.slice(0, 7)
export function addMonthsYM(ym: YM, n: number): YM {
  const [y, m] = ym.split('-').map(Number) as [number, number]
  const t = y * 12 + (m - 1) + n
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`
}
export const daysInMonth = (ym: YM) => {
  const [y, m] = ym.split('-').map(Number) as [number, number]
  return new Date(Date.UTC(y, m, 0)).getUTCDate()
}
export const firstDay = (ym: YM) => `${ym}-01`
export const lastDay = (ym: YM) => `${ym}-${String(daysInMonth(ym)).padStart(2, '0')}`
const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
const MONTHS_SHORT = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
export const monthName = (ym: YM) => MONTHS[Number(ym.slice(5, 7)) - 1]!
export const monthLabel = (ym: YM) => `${monthName(ym)} de ${ym.slice(0, 4)}`
export const monthShort = (ym: YM, withYear = false) => `${MONTHS_SHORT[Number(ym.slice(5, 7)) - 1]}${withYear ? `/${ym.slice(2, 4)}` : ''}`
/** Os últimos n meses terminando em `ym` (do mais antigo ao mais novo). */
export const lastMonths = (ym: YM, n: number) => Array.from({ length: n }, (_, i) => addMonthsYM(ym, i - n + 1))
/** Semana começando no domingo. */
export const weekStartSunday = (iso: string) => addDaysISO(iso, -weekdayOfISO(iso))
export const inRange = (iso: string | null | undefined, from: string, to: string) => !!iso && iso >= from && iso <= to

/* ---------- categorias, formas de pagamento e configurações ---------- */

export type FinCatKind = 'entrada' | 'fixa' | 'variavel' | 'investimento'
export interface FinCat {
  id: string
  name: string
  color: string
  icon?: string | null
  /** subcategoria: o id da categoria de cima */
  parentId?: string | null
  /** limite do mês (só despesas variáveis) */
  limit?: number | null
}
const c = (id: string, name: string, color: string, icon: string): FinCat => ({ id, name, color, icon })
export const DEFAULT_CATS: Record<FinCatKind, FinCat[]> = {
  entrada: [
    c('salario', 'Salário', '#3f7a5a', 'briefcase'),
    c('adiantamento', 'Adiantamento', '#5c8f6e', 'calendar'),
    c('comissao', 'Comissão', '#7a9a3f', 'percent'),
    c('trabalho-extra', 'Trabalho extra', '#2f7f86', 'clock'),
    c('renda-adicional', 'Renda adicional', '#4a6fa5', 'trending-up'),
    c('reembolso', 'Reembolso', '#8a6db3', 'receipt'),
    c('presentes', 'Presentes', '#b0527d', 'gift'),
    c('outras', 'Outras', '#8a8494', 'tag'),
  ],
  fixa: [
    c('moradia', 'Moradia', '#7a4a6b', 'house'),
    c('contas-casa', 'Água, luz e gás', '#3d7ea6', 'lightbulb'),
    c('internet-telefone', 'Internet e telefone', '#4a6fa5', 'lightbulb'),
    c('assinaturas', 'Assinaturas', '#8a6db3', 'repeat'),
    c('saude', 'Saúde', '#b3474f', 'heart'),
    c('educacao', 'Educação', '#2f7f86', 'graduation-cap'),
    c('transporte', 'Transporte', '#a8742c', 'car'),
    c('seguros', 'Seguros', '#5e6b7a', 'shield'),
    c('impostos', 'Impostos e taxas', '#6b5e4a', 'landmark'),
    c('outras', 'Outras', '#8a8494', 'tag'),
  ],
  variavel: [
    c('alimentacao', 'Alimentação', '#a8742c', 'shopping-basket'),
    c('transporte', 'Transporte', '#4a6fa5', 'car'),
    c('lanches', 'Lanches', '#c0793d', 'coffee'),
    c('delivery', 'Delivery', '#b3474f', 'bike'),
    c('restaurantes', 'Restaurantes', '#9c3570', 'utensils'),
    c('compras', 'Compras', '#7a4a6b', 'shopping-bag'),
    c('beleza', 'Beleza', '#c2477f', 'sparkles'),
    c('lazer', 'Lazer', '#2f7f86', 'smile'),
    c('passeios', 'Passeios', '#3f7a5a', 'compass'),
    c('presentes', 'Presentes', '#b0527d', 'gift'),
    c('farmacia', 'Farmácia', '#5c8f6e', 'pill'),
    c('outros', 'Outros', '#8a8494', 'tag'),
  ],
  investimento: [
    c('renda-fixa', 'Renda fixa', '#3f7a5a', 'landmark'),
    c('tesouro', 'Tesouro Direto', '#2f6d8a', 'landmark'),
    c('cdb', 'CDB', '#4a6fa5', 'banknote'),
    c('lci-lca', 'LCI/LCA', '#5c8f6e', 'banknote'),
    c('fundos', 'Fundos', '#8a6db3', 'chart-pie'),
    c('acoes', 'Ações', '#b3474f', 'trending-up'),
    c('fiis', 'Fundos imobiliários', '#a8742c', 'house'),
    c('etfs', 'ETFs', '#2f7f86', 'chart-line'),
    c('outros', 'Outros', '#8a8494', 'tag'),
  ],
}
export const DEFAULT_METHODS = ['Pix', 'Cartão de débito', 'Cartão de crédito', 'Dinheiro', 'Boleto', 'Débito automático', 'Transferência']
export const INCOME_TYPES = ['Fixa', 'Variável', 'Eventual']

/** O que fica na preferência "financas". */
export interface FinSettings extends Record<string, unknown> {
  /** quanto havia disponível na data de início (sem isso, o saldo parte de zero e o fechamento avisa) */
  startBalance: number | null
  startDate: string | null
  /** limite do mês para as despesas variáveis (o de cada categoria fica na categoria) */
  monthlyLimit: number | null
  methods: string[] | null
  cats: Partial<Record<FinCatKind, FinCat[]>>
}
export const DEFAULT_SETTINGS: FinSettings = { startBalance: null, startDate: null, monthlyLimit: null, methods: null, cats: {} }
export const catsOf = (s: FinSettings, kind: FinCatKind): FinCat[] => s.cats?.[kind] ?? DEFAULT_CATS[kind]
export const methodsOf = (s: FinSettings) => s.methods ?? DEFAULT_METHODS
/** Categorias de cima, cada uma seguida das subcategorias dela. */
export function catTree(list: FinCat[]): { cat: FinCat; depth: 0 | 1 }[] {
  const out: { cat: FinCat; depth: 0 | 1 }[] = []
  for (const top of list.filter((x) => !x.parentId || !list.some((p) => p.id === x.parentId))) {
    out.push({ cat: top, depth: 0 })
    for (const sub of list.filter((x) => x.parentId === top.id)) out.push({ cat: sub, depth: 1 })
  }
  return out
}
export const OTHER_CAT: FinCat = { id: '', name: 'Sem categoria', color: '#8a8494' }
export const catById = (list: FinCat[], id: string | null | undefined): FinCat => list.find((x) => x.id === id) ?? OTHER_CAT
/** A categoria de cima (para somar as subcategorias junto da mãe). */
export const topCatId = (list: FinCat[], id: string | null | undefined) => {
  const cat = list.find((x) => x.id === id)
  return cat?.parentId && list.some((p) => p.id === cat.parentId) ? cat.parentId : (id ?? '')
}

/* ---------- status ---------- */

export type IncomeStatus = 'previsto' | 'recebido' | 'atrasado'
export type BillStatus = 'pendente' | 'paga' | 'atrasada'
/** "Atrasado" é calculado: previsto com a data já passada. */
export const incomeStatus = (i: Pick<FinIncome, 'status' | 'expectedDate'>, today: string): IncomeStatus => (i.status === 'recebido' ? 'recebido' : i.expectedDate < today ? 'atrasado' : 'previsto')
export const billStatus = (b: Pick<FinBill, 'status' | 'dueDate'>, today: string): BillStatus => (b.status === 'paga' ? 'paga' : b.dueDate < today ? 'atrasada' : 'pendente')
export const INCOME_STATUS_LABEL: Record<IncomeStatus, string> = { previsto: 'Previsto', recebido: 'Recebido', atrasado: 'Atrasado' }
export const BILL_STATUS_LABEL: Record<BillStatus, string> = { pendente: 'Pendente', paga: 'Paga', atrasada: 'Atrasada' }

/* ---------- recorrências ---------- */

/** O passo de uma série: semanal, mensal, anual ou "a cada N dias/semanas/meses/anos". */
export function stepOf(r: Pick<FinRecurrence, 'frequency' | 'every' | 'unit'>): { unit: 'dia' | 'semana' | 'mes' | 'ano'; n: number } {
  if (r.frequency === 'semanal') return { unit: 'semana', n: 1 }
  if (r.frequency === 'mensal') return { unit: 'mes', n: 1 }
  if (r.frequency === 'anual') return { unit: 'ano', n: 1 }
  return { unit: r.unit, n: Math.max(1, r.every || 1) }
}
/** A k-ésima data da série (k = 0 é o início). Meses curtos usam o último dia (31 → 30, 28…), sem perder o dia original. */
export function nthDate(startDate: string, step: { unit: 'dia' | 'semana' | 'mes' | 'ano'; n: number }, k: number): string {
  if (step.unit === 'dia') return addDaysISO(startDate, step.n * k)
  if (step.unit === 'semana') return addDaysISO(startDate, 7 * step.n * k)
  const months = step.unit === 'ano' ? 12 * step.n * k : step.n * k
  const ym = addMonthsYM(ymOf(startDate), months)
  const day = Math.min(Number(startDate.slice(8, 10)), daysInMonth(ym))
  return `${ym}-${String(day).padStart(2, '0')}`
}
/** As datas da série entre `from` e `to` (inclusive), no máximo `max`. */
export function seriesDates(r: Pick<FinRecurrence, 'frequency' | 'every' | 'unit' | 'startDate' | 'endDate'>, from: string, to: string, max = 400): string[] {
  const step = stepOf(r)
  const end = r.endDate && r.endDate < to ? r.endDate : to
  const out: string[] = []
  for (let k = 0; out.length < max && k < 5000; k++) {
    const d = nthDate(r.startDate, step, k)
    if (d > end) break
    if (d >= from) out.push(d)
  }
  return out
}
/** Até onde os vencimentos são criados: o fim do mês que vem. */
export const horizonOf = (today: string) => lastDay(addMonthsYM(ymOf(today), 1))
/**
 * Quais vencimentos ainda precisam ser criados: depois do último já criado (`generatedUntil`, para que um vencimento
 * excluído não volte), até o horizonte, sem repetir uma data que já existe.
 */
export function datesToGenerate(r: FinRecurrence, existing: Set<string>, today: string): string[] {
  if (!r.active || r.deletedAt) return []
  const from = r.generatedUntil ? addDaysISO(r.generatedUntil, 1) : r.startDate
  return seriesDates(r, from, horizonOf(today)).filter((d) => !existing.has(d))
}
/** Id fixo para o vencimento de uma série numa data: dois aparelhos criando ao mesmo tempo não duplicam. */
export function occurrenceId(recurrenceId: string, date: string): string {
  const text = `${recurrenceId}|${date}`
  const part = (seed: number) => {
    let h = seed >>> 0
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619) >>> 0
    return h.toString(16).padStart(8, '0')
  }
  const hex = part(2166136261) + part(0x9e3779b9) + part(0x85ebca6b) + part(0xc2b2ae35)
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-${'89ab'[parseInt(hex[16]!, 16) % 4]}${hex.slice(17, 20)}-${hex.slice(20, 32)}`
}
export const FREQ_LABEL: Record<FinRecurrence['frequency'], string> = { semanal: 'Semanal', mensal: 'Mensal', anual: 'Anual', personalizada: 'Personalizada' }
const UNIT_LABEL = { dia: ['dia', 'dias'], semana: ['semana', 'semanas'], mes: ['mês', 'meses'], ano: ['ano', 'anos'] } as const
export function describeFrequency(r: Pick<FinRecurrence, 'frequency' | 'every' | 'unit'>) {
  if (r.frequency !== 'personalizada') return FREQ_LABEL[r.frequency]
  const n = Math.max(1, r.every || 1)
  return n === 1 ? `Todo ${UNIT_LABEL[r.unit][0]}` : `A cada ${n} ${UNIT_LABEL[r.unit][1]}`
}

/* ---------- os registros juntos ---------- */

export interface FinData {
  incomes: FinIncome[]
  bills: FinBill[]
  expenses: FinExpense[]
  recurrences: FinRecurrence[]
  investments: FinInvestment[]
  investMoves: FinInvestmentMove[]
  reserves: FinReserve[]
  reserveMoves: FinReserveMove[]
}
const alive = <T extends { deletedAt?: string | null }>(l: T[]) => l.filter((x) => !x.deletedAt)

/** Cada movimento que mexe no saldo disponível, com o sinal. */
export type Flow = { date: string; amount: number; kind: 'entrada' | 'fixa' | 'fatura' | 'variavel' | 'para-reserva' | 'da-reserva' | 'aporte' | 'resgate' }
export function availableFlows(d: FinData): Flow[] {
  const out: Flow[] = []
  for (const i of alive(d.incomes)) if (i.status === 'recebido' && i.receivedDate) out.push({ date: i.receivedDate, amount: i.amount, kind: 'entrada' })
  for (const b of alive(d.bills)) if (b.status === 'paga' && b.paidDate) out.push({ date: b.paidDate, amount: -b.amount, kind: b.cardId ? 'fatura' : 'fixa' })
  // compra no cartão não tira do saldo no dia: quem tira é a fatura, quando é paga
  for (const e of alive(d.expenses)) if (!e.cardId) out.push({ date: e.date, amount: -e.amount, kind: 'variavel' })
  const reserves = new Set(alive(d.reserves).map((r) => r.id))
  for (const m of alive(d.reserveMoves)) {
    if (!reserves.has(m.reserveId)) continue
    if (m.kind === 'deposito') out.push({ date: m.date, amount: -m.amount, kind: 'para-reserva' })
    if (m.kind === 'retirada') out.push({ date: m.date, amount: m.amount, kind: 'da-reserva' })
  }
  const invs = new Set(alive(d.investments).map((r) => r.id))
  for (const m of alive(d.investMoves)) {
    if (!invs.has(m.investmentId)) continue
    if (m.kind === 'aporte') out.push({ date: m.date, amount: -m.amount, kind: 'aporte' })
    if (m.kind === 'resgate') out.push({ date: m.date, amount: m.amount, kind: 'resgate' })
  }
  return out
}
/** Saldo disponível no fim do dia `iso`. Antes da data de início, só o que veio depois dela conta (o saldo inicial já inclui o resto). */
export function availableAt(d: FinData, s: FinSettings, iso: string, flows = availableFlows(d)): number {
  if (s.startDate && iso < s.startDate) return 0
  const start = s.startDate ?? ''
  return sum([s.startBalance ?? 0, ...flows.filter((f) => f.date >= start && f.date <= iso).map((f) => f.amount)])
}

/** Saldo de uma reserva no fim do dia `iso`. */
export function reserveBalanceAt(r: FinReserve, moves: FinReserveMove[], iso: string): number {
  const initial = !r.startDate || r.startDate <= iso ? r.initialAmount : 0
  const ms = alive(moves).filter((m) => m.reserveId === r.id && m.date <= iso)
  return sum([initial, ...ms.map((m) => (m.kind === 'retirada' ? -m.amount : m.amount))])
}
export const reservesTotalAt = (d: FinData, iso: string) => sum(alive(d.reserves).map((r) => reserveBalanceAt(r, d.reserveMoves, iso)))

export interface InvestState {
  /** soma dos aportes */
  contributed: number
  /** soma dos resgates */
  redeemed: number
  /** aportado − resgatado (o que ainda está investido do seu bolso) */
  invested: number
  /** o valor atual (último informado, ajustado pelos aportes e resgates depois dele) */
  current: number
  /** data do último valor informado (null = nunca informado: o valor atual é o aportado) */
  valueDate: string | null
  /** ganho ou perda registrado (valor atual − investido) */
  gain: number
  /** rentabilidade registrada em % (null quando não há como calcular) */
  pct: number | null
}
export function investStateAt(inv: Pick<FinInvestment, 'id'>, moves: FinInvestmentMove[], iso: string): InvestState {
  const ms = alive(moves)
    .filter((m) => m.investmentId === inv.id && m.date <= iso)
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt))
  const contributed = sum(ms.filter((m) => m.kind === 'aporte').map((m) => m.amount))
  const redeemed = sum(ms.filter((m) => m.kind === 'resgate').map((m) => m.amount))
  const invested = sum([contributed, -redeemed])
  const lastValue = [...ms].reverse().find((m) => m.kind === 'valor')
  let current = invested
  if (lastValue) {
    const after = ms.filter((m) => m.kind !== 'valor' && (m.date > lastValue.date || (m.date === lastValue.date && m.createdAt > lastValue.createdAt)))
    current = sum([lastValue.amount, ...after.map((m) => (m.kind === 'aporte' ? m.amount : -m.amount))])
  }
  const gain = sum([current, -invested])
  return { contributed, redeemed, invested, current, valueDate: lastValue?.date ?? null, gain, pct: invested > 0 ? (gain / invested) * 100 : null }
}
export function investTotalsAt(d: FinData, iso: string) {
  const states = alive(d.investments).map((i) => investStateAt(i, d.investMoves, iso))
  return { contributed: sum(states.map((s) => s.contributed)), redeemed: sum(states.map((s) => s.redeemed)), invested: sum(states.map((s) => s.invested)), current: sum(states.map((s) => s.current)), gain: sum(states.map((s) => s.gain)) }
}
/** Patrimônio financeiro = disponível + reserva + investimentos (cada real num lugar só). */
export function netWorthAt(d: FinData, s: FinSettings, iso: string, flows = availableFlows(d)) {
  const available = availableAt(d, s, iso, flows)
  const reserve = reservesTotalAt(d, iso)
  const invest = investTotalsAt(d, iso).current
  return { available, reserve, invest, total: sum([available, reserve, invest]) }
}

/* ---------- o mês ---------- */

export interface MonthSummary {
  ym: YM
  /** entradas recebidas no mês (pela data em que chegaram) */
  received: number
  /** entradas do mês ainda não recebidas (pela data prevista) */
  expected: number
  /** das previstas, as que já passaram da data */
  late: number
  /** contas fixas com vencimento no mês */
  fixedDue: number
  fixedDuePaid: number
  fixedDuePending: number
  fixedDueLate: number
  /** contas fixas pagas no mês (pela data do pagamento: o que saiu do saldo) */
  fixedPaid: number
  variable: number
  /** consumo = fixas pagas + variáveis (transferências nunca entram) */
  consumption: number
  toReserve: number
  fromReserve: number
  invested: number
  redeemed: number
  /** guardado no mês = para a reserva + aportes − retiradas − resgates */
  saved: number
  openingBalance: number
  closingBalance: number
  reserveEnd: number
  investEnd: number
  netWorthStart: number
  netWorthEnd: number
  /** avisos de informação que falta (o número não é estimado) */
  warnings: string[]
}
export function monthSummary(d: FinData, s: FinSettings, ym: YM, today: string, flows = availableFlows(d)): MonthSummary {
  const from = firstDay(ym)
  const to = lastDay(ym)
  const prev = addDaysISO(from, -1)
  const after = (iso: string) => !s.startDate || iso >= s.startDate
  const incomes = alive(d.incomes)
  const received = sum(incomes.filter((i) => i.status === 'recebido' && inRange(i.receivedDate, from, to)).map((i) => i.amount))
  const open = incomes.filter((i) => i.status !== 'recebido' && inRange(i.expectedDate, from, to))
  const expected = sum(open.map((i) => i.amount))
  const late = sum(open.filter((i) => i.expectedDate < today).map((i) => i.amount))
  // a fatura do cartão não é despesa fixa: as compras dela já contam nas variáveis, cada parcela no mês dela
  const bills = alive(d.bills).filter((b) => !b.cardId)
  const due = bills.filter((b) => inRange(b.dueDate, from, to))
  const fixedDue = sum(due.map((b) => b.amount))
  const fixedDuePaid = sum(due.filter((b) => b.status === 'paga').map((b) => b.amount))
  const fixedDuePending = sum(due.filter((b) => b.status !== 'paga').map((b) => b.amount))
  const fixedDueLate = sum(due.filter((b) => billStatus(b, today) === 'atrasada').map((b) => b.amount))
  const monthFlows = flows.filter((f) => inRange(f.date, from, to) && after(f.date))
  const of = (k: Flow['kind']) => Math.abs(sum(monthFlows.filter((f) => f.kind === k).map((f) => f.amount)))
  const fixedPaid = of('fixa')
  const variable = sum(alive(d.expenses).filter((e) => inRange(e.date, from, to) && e.date <= today).map((e) => e.amount))
  const toReserve = of('para-reserva')
  const fromReserve = of('da-reserva')
  const invested = of('aporte')
  const redeemed = of('resgate')
  const startNW = netWorthAt(d, s, prev, flows)
  const endNW = netWorthAt(d, s, to, flows)
  const startsHere = !!s.startDate && s.startDate >= from && s.startDate <= to
  const warnings: string[] = []
  if (s.startBalance == null) warnings.push('O saldo inicial não foi informado: o saldo disponível parte de R$ 0,00.')
  if (s.startDate && s.startDate > from && s.startDate <= to) warnings.push('O saldo começa a contar no meio deste mês (data de início).')
  if (s.startDate && s.startDate > to) warnings.push('Este mês é anterior à data de início das finanças.')
  const lateBills = due.filter((b) => billStatus(b, today) === 'atrasada').length
  if (lateBills) warnings.push(`${lateBills} ${lateBills === 1 ? 'conta fixa vencida ainda não foi marcada' : 'contas fixas vencidas ainda não foram marcadas'} como paga.`)
  const lateIn = open.filter((i) => i.expectedDate < today).length
  if (lateIn) warnings.push(`${lateIn} ${lateIn === 1 ? 'entrada prevista já passou da data e não foi marcada' : 'entradas previstas já passaram da data e não foram marcadas'} como recebida.`)
  const stale = alive(d.investments).filter((i) => {
    const st = investStateAt(i, d.investMoves, to)
    return st.contributed > 0 && st.invested > 0 && (!st.valueDate || st.valueDate < from)
  }).length
  if (stale && to <= today) warnings.push(`${stale} ${stale === 1 ? 'investimento está' : 'investimentos estão'} sem valor atualizado neste mês: o valor usado é o último informado (ou o aportado).`)
  return {
    ym,
    received,
    expected,
    late,
    fixedDue,
    fixedDuePaid,
    fixedDuePending,
    fixedDueLate,
    fixedPaid,
    variable,
    consumption: sum([fixedPaid, variable]),
    toReserve,
    fromReserve,
    invested,
    redeemed,
    saved: sum([toReserve, invested, -fromReserve, -redeemed]),
    // o mês em que as finanças começam abre com o saldo inicial informado
    openingBalance: startsHere ? (s.startBalance ?? 0) : startNW.available,
    closingBalance: endNW.available,
    reserveEnd: endNW.reserve,
    investEnd: endNW.invest,
    netWorthStart: startsHere ? sum([startNW.total, s.startBalance ?? 0]) : startNW.total,
    netWorthEnd: endNW.total,
    warnings,
  }
}
/** Comparação com o mês anterior: diferença e % (null quando o anterior é zero). */
export const delta = (now: number, before: number) => ({ diff: sum([now, -before]), pct: before ? ((now - before) / Math.abs(before)) * 100 : null })

/** Consumo por categoria (de cima) no período: despesas variáveis e/ou contas fixas pagas. */
export function spendByCategory(d: FinData, s: FinSettings, from: string, to: string, which: 'variavel' | 'fixa' | 'tudo' = 'tudo'): { id: string; cat: FinCat; amount: number; kind: 'variavel' | 'fixa' }[] {
  const out = new Map<string, { id: string; cat: FinCat; amount: number; kind: 'variavel' | 'fixa' }>()
  const add = (kind: 'variavel' | 'fixa', cat: string | null | undefined, amount: number) => {
    const list = catsOf(s, kind)
    const top = topCatId(list, cat)
    const key = `${kind}:${top}`
    const cur = out.get(key) ?? { id: key, cat: catById(list, top), amount: 0, kind }
    cur.amount = sum([cur.amount, amount])
    out.set(key, cur)
  }
  if (which !== 'fixa') for (const e of alive(d.expenses)) if (inRange(e.date, from, to)) add('variavel', e.category, e.amount)
  if (which !== 'variavel') for (const b of alive(d.bills)) if (!b.cardId && b.status === 'paga' && inRange(b.paidDate, from, to)) add('fixa', b.category, b.amount)
  return [...out.values()].sort((a, b) => b.amount - a.amount)
}

/* ---------- limites ---------- */

export type LimitLevel = 'ok' | 'perto' | 'acima'
/** Perto do limite a partir de 80%. Nunca bloqueia nada: só avisa. */
export function limitState(spent: number, limit: number) {
  const pct = limit > 0 ? (spent / limit) * 100 : 0
  return { spent, limit, left: sum([limit, -spent]), pct, level: (pct > 100 ? 'acima' : pct >= 80 ? 'perto' : 'ok') as LimitLevel }
}
/** Gasto de cada categoria com limite (somando as subcategorias) e o limite geral do mês. */
export function monthLimits(d: FinData, s: FinSettings, ym: YM) {
  const from = firstDay(ym)
  const to = lastDay(ym)
  const list = catsOf(s, 'variavel')
  const expenses = alive(d.expenses).filter((e) => inRange(e.date, from, to))
  const total = sum(expenses.map((e) => e.amount))
  const cats = list
    .filter((x) => x.limit != null && x.limit > 0)
    .map((cat) => {
      const spent = sum(expenses.filter((e) => e.category === cat.id || (!cat.parentId && topCatId(list, e.category) === cat.id)).map((e) => e.amount))
      return { cat, ...limitState(spent, cat.limit!) }
    })
  return { general: s.monthlyLimit ? limitState(total, s.monthlyLimit) : null, cats }
}

/* ---------- reserva ---------- */

/**
 * Média mensal das despesas essenciais (categorias escolhidas, fixas pagas + variáveis) nos últimos 3 meses completos que têm registro.
 * Sem nenhum registro nessas categorias, devolve null (a meta em meses fica "a calcular").
 */
export function essentialMonthlyAvg(d: FinData, s: FinSettings, categories: string[], today: string, window = 3) {
  const set = new Set(categories)
  const months = lastMonths(addMonthsYM(ymOf(today), -1), window)
  const totals = months.map((ym) => {
    const from = firstDay(ym)
    const to = lastDay(ym)
    const v = alive(d.expenses).filter((e) => inRange(e.date, from, to) && (set.has(`variavel:${e.category ?? ''}`) || set.has(`variavel:${topCatId(catsOf(s, 'variavel'), e.category)}`)))
    const f = alive(d.bills).filter((b) => !b.cardId && b.status === 'paga' && inRange(b.paidDate, from, to) && (set.has(`fixa:${b.category ?? ''}`) || set.has(`fixa:${topCatId(catsOf(s, 'fixa'), b.category)}`)))
    return { ym, has: v.length + f.length > 0, total: sum([...v.map((e) => e.amount), ...f.map((b) => b.amount)]) }
  })
  const used = totals.filter((t) => t.has)
  if (!used.length) return null
  return { avg: sum(used.map((t) => t.total)) / used.length, months: used.map((t) => t.ym) }
}
export function reserveGoal(r: FinReserve, d: FinData, s: FinSettings, today: string) {
  if (r.goalMode === 'manual') return { goal: r.goalAmount ?? null, basis: null }
  const months = r.months ?? 6
  const basis = essentialMonthlyAvg(d, s, r.essentialCategories, today)
  return { goal: basis ? Math.round(basis.avg * months * 100) / 100 : null, basis: basis ? { ...basis, monthsGoal: months } : null }
}
export function reserveProgress(r: FinReserve, d: FinData, s: FinSettings, today: string) {
  const balance = reserveBalanceAt(r, d.reserveMoves, today)
  const { goal, basis } = reserveGoal(r, d, s, today)
  return { balance, goal, basis, left: goal != null ? Math.max(0, sum([goal, -balance])) : null, pct: goal ? Math.min(100, (balance / goal) * 100) : null }
}

/* ---------- séries para os gráficos ---------- */

/** Um ponto por mês (no fim do mês; o mês atual vai até hoje). */
export function monthlySeries(d: FinData, s: FinSettings, months: YM[], today: string) {
  const flows = availableFlows(d)
  return months.map((ym) => {
    const m = monthSummary(d, s, ym, today, flows)
    return { ym, received: m.received, consumption: m.consumption, fixed: m.fixedPaid, variable: m.variable, saved: m.saved, available: m.closingBalance, reserve: m.reserveEnd, invest: m.investEnd, netWorth: m.netWorthEnd }
  })
}

/** Os meses com algum registro (para o histórico): do primeiro registro até o mês atual. */
export function monthsWithData(d: FinData, s: FinSettings, today: string): YM[] {
  const dates = [
    ...alive(d.incomes).map((i) => i.receivedDate ?? i.expectedDate),
    ...alive(d.bills).map((b) => b.paidDate ?? b.dueDate),
    ...alive(d.expenses).map((e) => e.date),
    ...alive(d.reserveMoves).map((m) => m.date),
    ...alive(d.investMoves).map((m) => m.date),
    ...(s.startDate ? [s.startDate] : []),
  ].filter((x) => x <= lastDay(ymOf(today)))
  if (!dates.length) return []
  const first = ymOf(dates.sort()[0]!)
  const out: YM[] = []
  for (let ym = first; ym <= ymOf(today) && out.length < 600; ym = addMonthsYM(ym, 1)) out.push(ym)
  return out
}
