import type { FinBill, FinCard, FinExpense } from './entities'
import { addMonthsYM, cents, daysInMonth, nthDate, occurrenceId, sum, ymOf, type YM } from './finance'

/**
 * Cartão de crédito (31/12). A compra vira uma linha de gasto por parcela (a categoria e o limite contam cada uma no mês dela)
 * e a fatura é uma conta a pagar comum, com o valor somado das parcelas: o dinheiro só sai do saldo quando ela é paga.
 */
type Days = Pick<FinCard, 'closingDay' | 'dueDay'>
const dayIn = (ym: YM, day: number) => `${ym}-${String(Math.min(day, daysInMonth(ym))).padStart(2, '0')}`

export const invoiceDue = (c: Days, invoice: YM) => dayIn(invoice, c.dueDay)
/** O dia em que a fatura fecha: no mesmo mês do vencimento, ou no mês antes dele. */
export const invoiceClose = (c: Days, invoice: YM) => dayIn(c.dueDay > c.closingDay ? invoice : addMonthsYM(invoice, -1), c.closingDay)
/** Em que fatura (mês do vencimento) entra uma compra. Comprou no dia que fecha: já é da próxima. */
export function invoiceOf(c: Days, date: string): YM {
  const ym = ymOf(date)
  const closes = date < dayIn(ym, c.closingDay) ? ym : addMonthsYM(ym, 1)
  return c.dueDay > c.closingDay ? closes : addMonthsYM(closes, 1)
}
/** Divide sem perder centavos: a diferença fica na primeira parcela. */
export function parcelAmounts(total: number, n: number): number[] {
  const c = cents(total)
  const each = Math.floor(c / n)
  return Array.from({ length: n }, (_, i) => (i ? each : c - each * (n - 1)) / 100)
}
export type CardRow = Pick<FinExpense, 'amount' | 'date'> & { cardId: string; purchaseId: string; parcel: number; parcels: number; invoice: YM }
/** As linhas de uma compra: a parcela k no mês k, na fatura k. */
export function cardRows(c: Pick<FinCard, 'id'> & Days, p: { purchaseId: string; amount: number; date: string; parcels: number }): CardRow[] {
  const first = invoiceOf(c, p.date)
  return parcelAmounts(p.amount, p.parcels).map((amount, i) => ({ amount, date: nthDate(p.date, { unit: 'mes', n: 1 }, i), cardId: c.id, purchaseId: p.purchaseId, parcel: i + 1, parcels: p.parcels, invoice: addMonthsYM(first, i) }))
}

const live = <T extends { deletedAt?: string | null }>(l: T[]) => l.filter((x) => !x.deletedAt)
export const invoiceRows = (expenses: FinExpense[], cardId: string, invoice: YM) => live(expenses).filter((e) => e.cardId === cardId && e.invoice === invoice).sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt))
export const invoiceTotal = (expenses: FinExpense[], cardId: string, invoice: YM) => sum(invoiceRows(expenses, cardId, invoice).map((e) => e.amount))
export const purchaseRows = (expenses: FinExpense[], e: Pick<FinExpense, 'id' | 'purchaseId'>) => live(expenses).filter((x) => (e.purchaseId ? x.purchaseId === e.purchaseId : x.id === e.id)).sort((a, b) => (a.parcel ?? 1) - (b.parcel ?? 1))

export type InvoiceState = 'paga' | 'aberta' | 'fechada' | 'atrasada'
export const INVOICE_LABEL: Record<InvoiceState, string> = { paga: 'Paga', aberta: 'Aberta', fechada: 'Fechada, falta pagar', atrasada: 'Atrasada' }
export function invoiceState(c: Days, invoice: YM, bill: Pick<FinBill, 'status'> | undefined, today: string): InvoiceState {
  if (bill?.status === 'paga') return 'paga'
  if (invoiceDue(c, invoice) < today) return 'atrasada'
  return today >= invoiceClose(c, invoice) ? 'fechada' : 'aberta'
}

export const invoiceId = (cardId: string, invoice: YM) => occurrenceId(cardId, `fatura-${invoice}`)
export const invoiceBill = (c: FinCard, invoice: YM, amount: number) => ({ id: invoiceId(c.id, invoice), cardId: c.id, invoice, name: `Fatura ${c.name}`.slice(0, 200), amount, dueDate: invoiceDue(c, invoice), category: null, paymentMethod: null, recurrenceId: null, recurrenceDate: null, status: 'pendente' as const, paidDate: null, notes: null, deletedAt: null })
export type BillOp = { kind: 'insert'; data: ReturnType<typeof invoiceBill> | (Omit<ReturnType<typeof invoiceBill>, 'status' | 'paidDate'> & { status: 'paga'; paidDate: string }) } | { kind: 'update'; id: string; patch: Partial<FinBill> } | { kind: 'remove'; bill: FinBill }
/**
 * O que falta para as faturas (contas a pagar) baterem com as compras: cria até o mês que vem, acerta o valor e tira a que ficou vazia.
 * Uma fatura que só apareceu depois de vencida (compra antiga anotada agora) entra como paga no vencimento.
 */
export function syncInvoices(cards: FinCard[], expenses: FinExpense[], bills: FinBill[], today: string): BillOp[] {
  const out: BillOp[] = []
  const last = addMonthsYM(ymOf(today), 1)
  const totals = new Map<string, number[]>()
  for (const e of live(expenses)) if (e.cardId && e.invoice) totals.set(`${e.cardId}|${e.invoice}`, [...(totals.get(`${e.cardId}|${e.invoice}`) ?? []), e.amount])
  const have = new Map(live(bills).filter((b) => b.cardId && b.invoice).map((b) => [`${b.cardId}|${b.invoice}`, b]))
  for (const c of cards)
    for (const [key, list] of totals) {
      const [cardId, invoice] = key.split('|') as [string, string]
      if (cardId !== c.id) continue
      const amount = sum(list)
      const b = have.get(key)
      if (b) {
        const open = b.status !== 'paga'
        const want = { amount, ...(open ? { name: `Fatura ${c.name}`.slice(0, 200), dueDate: invoiceDue(c, invoice) } : {}) }
        if (Object.entries(want).some(([k, v]) => b[k as keyof FinBill] !== v)) out.push({ kind: 'update', id: b.id, patch: want })
      } else if (invoice <= last && !c.deletedAt) {
        const data = invoiceBill(c, invoice, amount)
        out.push({ kind: 'insert', data: data.dueDate < today ? { ...data, status: 'paga', paidDate: data.dueDate } : data })
      }
    }
  for (const [key, b] of have) if (!totals.has(key)) {
    if (b.status !== 'paga') out.push({ kind: 'remove', bill: b })
    else if (b.amount) out.push({ kind: 'update', id: b.id, patch: { amount: 0 } })
  }
  return out
}
/** “tênis 300 em 3x”, “3 vezes”: o número de parcelas e o texto sem ele. */
export function takeParcels(text: string): { n: number; text: string } {
  const m = text.match(/\s(?:em |de )?(\d{1,2})\s?(?:x|vezes|parcelas)(?=[\s,.]|$)/i)
  const n = m ? Number(m[1]) : 1
  return m && n >= 1 && n <= 60 ? { n, text: text.replace(m[0], ' ').replace(/\s+/g, ' ') } : { n: 1, text }
}
