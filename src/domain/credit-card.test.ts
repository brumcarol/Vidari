import { describe, expect, it } from 'vitest'
import type { FinBill, FinCard, FinExpense } from './entities'
import { cardRows, invoiceBill, invoiceClose, invoiceId, invoiceOf, invoiceState, parcelAmounts, syncInvoices, takeParcels } from './credit-card'
import { availableAt, DEFAULT_SETTINGS, monthSummary, spendByCategory, sum, type FinData } from './finance'

const base = { createdAt: '2026-12-01T00:00:00Z', updatedAt: '2026-12-01T00:00:00Z' }
const roxo = { ...base, id: '11111111-1111-4111-8111-111111111111', name: 'Roxo', color: '#5c4185', closingDay: 25, dueDay: 5, archived: false, position: 0 } as FinCard
const azul = { ...roxo, id: '22222222-2222-4222-8222-222222222222', closingDay: 3, dueDay: 10 }
const buy = (card: FinCard, amount: number, date: string, parcels: number, n = 1) =>
  cardRows(card, { purchaseId: `33333333-3333-4333-8333-33333333333${n}`, amount, date, parcels }).map((r, i) => ({ ...base, ...r, id: `e${n}${i}`, description: 'Tênis', category: 'compras' }) as FinExpense)
const apply = (bills: FinBill[], ops: ReturnType<typeof syncInvoices>) => {
  let out = [...bills]
  for (const o of ops) out = o.kind === 'insert' ? [...out, { ...base, ...o.data } as FinBill] : o.kind === 'update' ? out.map((b) => (b.id === o.id ? { ...b, ...o.patch } : b)) : out.filter((b) => b.id !== o.bill.id)
  return out
}

describe('cartão de crédito', () => {
  it('em que fatura entra', () => {
    expect(invoiceOf(roxo, '2026-12-30')).toBe('2027-02')
    expect(invoiceOf(roxo, '2026-12-24')).toBe('2027-01')
    expect(invoiceOf(roxo, '2026-12-25')).toBe('2027-02')
    expect(invoiceOf(azul, '2026-12-30')).toBe('2027-01')
    expect(invoiceOf(azul, '2026-12-02')).toBe('2026-12')
    expect(invoiceClose(roxo, '2027-01')).toBe('2026-12-25')
    expect(invoiceOf({ closingDay: 31, dueDay: 10 }, '2027-02-27')).toBe('2027-03')
  })
  it('parcelas sem perder centavos, uma por mês', () => {
    expect(parcelAmounts(100, 3)).toEqual([33.34, 33.33, 33.33])
    const rows = buy(roxo, 300, '2026-12-31', 3)
    expect(rows.map((r) => [r.date, r.invoice, r.parcel])).toEqual([['2026-12-31', '2027-02', 1], ['2027-01-31', '2027-03', 2], ['2027-02-28', '2027-04', 3]])
  })
  it('a fatura nasce perto do vencimento, acompanha as compras e some vazia', () => {
    const rows = buy(roxo, 300, '2026-12-30', 3)
    expect(syncInvoices([roxo], rows, [], '2026-12-30')).toEqual([])
    const jan = apply([], syncInvoices([roxo], rows, [], '2027-01-02'))
    expect(jan).toMatchObject([{ id: invoiceId(roxo.id, '2027-02'), amount: 100, dueDate: '2027-02-05', status: 'pendente' }])
    expect(syncInvoices([roxo], rows, jan, '2027-01-02')).toEqual([])
    expect(syncInvoices([roxo], [...rows, ...buy(roxo, 50, '2027-01-03', 1, 2)], jan, '2027-01-03')).toMatchObject([{ kind: 'update', patch: { amount: 150 } }])
    expect(syncInvoices([roxo], [], jan, '2027-01-03')).toMatchObject([{ kind: 'remove' }])
    const paid = jan.map((b) => ({ ...b, status: 'paga' as const, paidDate: '2027-02-04' }))
    expect(syncInvoices([roxo], [], paid, '2027-02-04')).toMatchObject([{ kind: 'update', patch: { amount: 0 } }])
    // compra antiga anotada agora: a fatura que já venceu entra paga no vencimento
    expect(syncInvoices([roxo], buy(roxo, 80, '2026-10-02', 1), [], '2026-12-30')).toMatchObject([{ kind: 'insert', data: { status: 'paga', paidDate: '2026-11-05' } }])
  })
  it('o dinheiro sai só no pagamento e nada conta duas vezes', () => {
    const rows = buy(azul, 300, '2026-12-10', 3)
    const bill = { ...base, ...invoiceBill(azul, '2027-01', 100) } as FinBill
    const data = (bills: FinBill[]): FinData => ({ incomes: [], bills, expenses: rows, recurrences: [], investments: [], investMoves: [], reserves: [], reserveMoves: [] })
    const s = { ...DEFAULT_SETTINGS, startBalance: 1000, startDate: '2026-12-01' }
    expect(availableAt(data([bill]), s, '2027-01-15')).toBe(1000)
    const paid = { ...bill, status: 'paga' as const, paidDate: '2027-01-10' }
    expect(availableAt(data([paid]), s, '2027-01-15')).toBe(900)
    const m = monthSummary(data([paid]), s, '2027-01', '2027-01-31')
    expect([m.fixedPaid, m.fixedDue, m.variable, m.consumption]).toEqual([0, 0, 100, 100])
    expect(sum(spendByCategory(data([paid]), s, '2027-01-01', '2027-01-31').map((x) => x.amount))).toBe(100)
  })
  it('situação e “em 3x”', () => {
    expect(invoiceState(roxo, '2027-01', undefined, '2026-12-20')).toBe('aberta')
    expect(invoiceState(roxo, '2027-01', undefined, '2026-12-25')).toBe('fechada')
    expect(invoiceState(roxo, '2027-01', undefined, '2027-01-06')).toBe('atrasada')
    expect(takeParcels('tênis 300 em 3x crédito')).toEqual({ n: 3, text: 'tênis 300 crédito' })
    expect(takeParcels('caixa 12x30 cm').n).toBe(1)
  })
})
