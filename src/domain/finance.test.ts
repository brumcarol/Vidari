import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import type { FinBill, FinExpense, FinIncome, FinInvestment, FinInvestmentMove, FinRecurrence, FinReserve, FinReserveMove } from './entities'
import {
  availableAt,
  billStatus,
  datesToGenerate,
  DEFAULT_SETTINGS,
  essentialMonthlyAvg,
  incomeStatus,
  investStateAt,
  limitState,
  monthLimits,
  monthSummary,
  netWorthAt,
  nthDate,
  occurrenceId,
  parseMoney,
  reserveBalanceAt,
  reserveGoal,
  seriesDates,
  spendByCategory,
  type FinData,
  type FinSettings,
} from './finance'

const base = { createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z', deletedAt: null }
let n = 0
const id = () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`
const income = (p: Partial<FinIncome>): FinIncome => ({ id: id(), ...base, description: 'Salário', amount: 1000, expectedDate: '2026-12-05', status: 'previsto', ...p })
const bill = (p: Partial<FinBill>): FinBill => ({ id: id(), ...base, name: 'Aluguel', amount: 500, dueDate: '2026-12-10', status: 'pendente', ...p })
const expense = (p: Partial<FinExpense>): FinExpense => ({ id: id(), ...base, description: 'Mercado', amount: 100, date: '2026-12-02', category: 'alimentacao', ...p })
const reserve = (p: Partial<FinReserve> = {}): FinReserve => ({ id: id(), ...base, name: 'Reserva', goalMode: 'manual', essentialCategories: [], initialAmount: 0, position: 0, ...p })
const rmove = (reserveId: string, p: Partial<FinReserveMove>): FinReserveMove => ({ id: id(), ...base, reserveId, kind: 'deposito', date: '2026-12-03', amount: 200, ...p })
const invest = (): FinInvestment => ({ id: id(), ...base, name: 'CDB', attachments: [], archived: false, position: 0 })
const imove = (investmentId: string, p: Partial<FinInvestmentMove>): FinInvestmentMove => ({ id: id(), ...base, investmentId, kind: 'aporte', date: '2026-12-04', amount: 300, ...p })
const empty = (): FinData => ({ incomes: [], bills: [], expenses: [], recurrences: [], investments: [], investMoves: [], reserves: [], reserveMoves: [] })
const S = (p: Partial<FinSettings> = {}): FinSettings => ({ ...DEFAULT_SETTINGS, startBalance: 1000, startDate: '2026-12-01', ...p })
const TODAY = '2026-12-14'

describe('recorrências', () => {
  it('mensal no dia 31 usa o último dia dos meses curtos e volta ao 31', () => {
    expect(seriesDates({ frequency: 'mensal', every: 1, unit: 'mes', startDate: '2026-01-31', endDate: null }, '2026-01-01', '2026-04-30')).toEqual(['2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30'])
  })
  it('semanal, anual e personalizada', () => {
    expect(nthDate('2026-12-01', { unit: 'semana', n: 1 }, 2)).toBe('2026-12-15')
    expect(nthDate('2024-02-29', { unit: 'ano', n: 1 }, 1)).toBe('2025-02-28')
    expect(seriesDates({ frequency: 'personalizada', every: 15, unit: 'dia', startDate: '2026-12-01', endDate: '2026-12-31' }, '2026-12-01', '2027-03-01')).toEqual(['2026-12-01', '2026-12-16', '2026-12-31'])
  })
  it('gera só até o fim do mês que vem, depois do último já criado e sem repetir', () => {
    const r: FinRecurrence = { id: id(), ...base, kind: 'fixa', name: 'Luz', amount: 90, frequency: 'mensal', every: 1, unit: 'mes', startDate: '2026-10-10', active: true, position: 0, generatedUntil: '2026-11-10' }
    expect(datesToGenerate(r, new Set(), TODAY)).toEqual(['2026-12-10', '2027-01-10'])
    expect(datesToGenerate(r, new Set(['2026-12-10']), TODAY)).toEqual(['2027-01-10'])
    expect(datesToGenerate({ ...r, active: false }, new Set(), TODAY)).toEqual([])
    expect(datesToGenerate({ ...r, endDate: '2026-12-31' }, new Set(), TODAY)).toEqual(['2026-12-10'])
  })
  it('o id do vencimento é um uuid válido e sempre o mesmo para a mesma série e data', () => {
    const a = occurrenceId('aaaaaaaa-0000-4000-8000-000000000001', '2026-12-10')
    expect(z.string().uuid().safeParse(a).success).toBe(true)
    expect(occurrenceId('aaaaaaaa-0000-4000-8000-000000000001', '2026-12-10')).toBe(a)
    expect(occurrenceId('aaaaaaaa-0000-4000-8000-000000000001', '2027-01-10')).not.toBe(a)
  })
})

describe('status e valores', () => {
  it('atrasado é calculado pela data', () => {
    expect(incomeStatus({ status: 'previsto', expectedDate: '2026-12-01' }, TODAY)).toBe('atrasado')
    expect(incomeStatus({ status: 'previsto', expectedDate: '2026-12-20' }, TODAY)).toBe('previsto')
    expect(billStatus({ status: 'pendente', dueDate: '2026-12-01' }, TODAY)).toBe('atrasada')
    expect(billStatus({ status: 'paga', dueDate: '2026-12-01' }, TODAY)).toBe('paga')
  })
  it('lê valores no jeito brasileiro', () => {
    expect(parseMoney('1.234,56')).toBe(1234.56)
    expect(parseMoney('R$ 35,00')).toBe(35)
    expect(parseMoney('12.5')).toBe(12.5)
    expect(parseMoney('6.000')).toBe(6000)
    expect(parseMoney('1.500.000')).toBe(1500000)
    expect(parseMoney('1.000')).toBe(1000)
    expect(parseMoney('')).toBeNull()
    expect(parseMoney('abc')).toBeNull()
  })
})

describe('saldo disponível', () => {
  it('só entradas recebidas e contas pagas mexem no saldo', () => {
    const d = empty()
    d.incomes = [income({ status: 'recebido', receivedDate: '2026-12-05' }), income({ amount: 999, expectedDate: '2026-12-20' })]
    d.bills = [bill({ status: 'paga', paidDate: '2026-12-10' }), bill({ amount: 777 })]
    d.expenses = [expense({})]
    expect(availableAt(d, S(), TODAY)).toBe(1000 + 1000 - 500 - 100)
  })
  it('o que veio antes da data de início já está no saldo inicial', () => {
    const d = empty()
    d.expenses = [expense({ date: '2026-11-20', amount: 50 }), expense({ date: '2026-12-02', amount: 10 })]
    expect(availableAt(d, S(), TODAY)).toBe(990)
  })
  it('sem saldo inicial, parte de zero e o mês avisa', () => {
    const d = empty()
    d.expenses = [expense({ amount: 10 })]
    const s = S({ startBalance: null, startDate: null })
    expect(availableAt(d, s, TODAY)).toBe(-10)
    expect(monthSummary(d, s, '2026-12', TODAY).warnings.join(' ')).toContain('saldo inicial')
  })
})

describe('transferências e patrimônio', () => {
  it('depósito na reserva sai do disponível, entra na reserva e não é consumo nem muda o patrimônio', () => {
    const d = empty()
    const r = reserve({ initialAmount: 500 })
    d.reserves = [r]
    const before = netWorthAt(d, S(), TODAY).total
    d.reserveMoves = [rmove(r.id, { amount: 200 })]
    const after = netWorthAt(d, S(), TODAY)
    expect(after.available).toBe(800)
    expect(after.reserve).toBe(700)
    expect(after.total).toBe(before)
    const m = monthSummary(d, S(), '2026-12', TODAY)
    expect(m.consumption).toBe(0)
    expect(m.toReserve).toBe(200)
    expect(m.saved).toBe(200)
  })
  it('retirada volta ao disponível; ajuste muda só a reserva', () => {
    const d = empty()
    const r = reserve()
    d.reserves = [r]
    d.reserveMoves = [rmove(r.id, { amount: 300 }), rmove(r.id, { kind: 'retirada', amount: 100, date: '2026-12-08' }), rmove(r.id, { kind: 'ajuste', amount: 5, date: '2026-12-09' })]
    expect(reserveBalanceAt(r, d.reserveMoves, TODAY)).toBe(205)
    expect(availableAt(d, S(), TODAY)).toBe(800)
  })
  it('aporte e resgate movem dinheiro; o valor informado muda só o investimento', () => {
    const d = empty()
    const i = invest()
    d.investments = [i]
    d.investMoves = [imove(i.id, { amount: 300 }), imove(i.id, { kind: 'valor', amount: 320, date: '2026-12-10' }), imove(i.id, { kind: 'resgate', amount: 20, date: '2026-12-12' })]
    const st = investStateAt(i, d.investMoves, TODAY)
    expect(st).toMatchObject({ contributed: 300, redeemed: 20, invested: 280, current: 300, gain: 20, valueDate: '2026-12-10' })
    const nw = netWorthAt(d, S(), TODAY)
    expect(nw.available).toBe(720)
    expect(nw.total).toBe(1020)
    const m = monthSummary(d, S(), '2026-12', TODAY)
    expect(m.consumption).toBe(0)
    expect(m.invested).toBe(300)
    expect(m.redeemed).toBe(20)
  })
  it('sem valor informado, o valor atual é o aportado (nada inventado)', () => {
    const i = invest()
    expect(investStateAt(i, [imove(i.id, { amount: 100 })], TODAY)).toMatchObject({ current: 100, gain: 0, valueDate: null })
  })
  it('itens excluídos não contam', () => {
    const d = empty()
    d.expenses = [expense({ deletedAt: '2026-12-10T00:00:00Z' })]
    expect(availableAt(d, S(), TODAY)).toBe(1000)
  })
})

describe('mês, categorias e limites', () => {
  it('resumo do mês separa previstas, recebidas, pagas e pendentes', () => {
    const d = empty()
    d.incomes = [income({ status: 'recebido', receivedDate: '2026-12-05' }), income({ amount: 300, expectedDate: '2026-12-01' }), income({ amount: 200, expectedDate: '2026-12-28' })]
    d.bills = [bill({ status: 'paga', paidDate: '2026-11-30', dueDate: '2026-12-01' }), bill({ amount: 80, dueDate: '2026-12-02' }), bill({ amount: 40, dueDate: '2026-12-25' })]
    d.expenses = [expense({ amount: 60 })]
    const m = monthSummary(d, S({ startDate: '2026-11-01' }), '2026-12', TODAY)
    expect(m).toMatchObject({ received: 1000, expected: 500, late: 300, fixedDue: 620, fixedDuePaid: 500, fixedDuePending: 120, fixedDueLate: 80, fixedPaid: 0, variable: 60, consumption: 60 })
    expect(m.warnings.length).toBe(2)
    const nov = monthSummary(d, S({ startDate: '2026-11-01' }), '2026-11', TODAY)
    expect(nov.fixedPaid).toBe(500)
    expect(m.openingBalance).toBe(nov.closingBalance)
  })
  it('categorias somam as subcategorias na de cima', () => {
    const d = empty()
    const s = S({ cats: { variavel: [{ id: 'alimentacao', name: 'Alimentação', color: '#000' }, { id: 'feira', name: 'Feira', color: '#111', parentId: 'alimentacao' }] } })
    d.expenses = [expense({ amount: 10 }), expense({ amount: 5, category: 'feira' })]
    expect(spendByCategory(d, s, '2026-12-01', '2026-12-31')[0]).toMatchObject({ amount: 15 })
  })
  it('limites avisam perto e acima, sem bloquear', () => {
    expect(limitState(79, 100).level).toBe('ok')
    expect(limitState(80, 100).level).toBe('perto')
    expect(limitState(120, 100)).toMatchObject({ level: 'acima', left: -20 })
    const d = empty()
    d.expenses = [expense({ amount: 90 })]
    const s = S({ monthlyLimit: 100, cats: { variavel: [{ id: 'alimentacao', name: 'Alimentação', color: '#000', limit: 50 }] } })
    const l = monthLimits(d, s, '2026-12')
    expect(l.general?.level).toBe('perto')
    expect(l.cats[0]).toMatchObject({ level: 'acima', spent: 90 })
  })
  it('meta da reserva em meses usa a média das despesas essenciais; sem registros fica sem meta', () => {
    const d = empty()
    const r = reserve({ goalMode: 'meses', months: 6, essentialCategories: ['variavel:alimentacao', 'fixa:moradia'] })
    expect(reserveGoal(r, d, S(), TODAY).goal).toBeNull()
    d.expenses = [expense({ date: '2026-11-03', amount: 300 }), expense({ date: '2026-10-03', amount: 100 })]
    d.bills = [bill({ category: 'moradia', status: 'paga', paidDate: '2026-11-05', amount: 1000 })]
    expect(essentialMonthlyAvg(d, S(), r.essentialCategories, TODAY)?.months).toEqual(['2026-10', '2026-11'])
    expect(reserveGoal(r, d, S(), TODAY).goal).toBe(((1300 + 100) / 2) * 6)
  })
})
