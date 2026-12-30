import { useEffect, useMemo, useRef } from 'react'
import { useCollection, useInsert, useUpdate } from '@/data/hooks'
import { enqueue } from '@/data/write-queue'
import type { FinBill, FinIncome, FinRecurrence } from '@/domain/entities'
import { DEFAULT_SETTINGS, datesToGenerate, occurrenceId, type FinCat, type FinCatKind, type FinData, type FinSettings } from '@/domain/finance'
import { syncInvoices } from '@/domain/credit-card'
import { nowISO } from '@/lib/id'
import { todayISO } from '@/lib/format'
import { usePreference } from '../prefs/usePreference'

const EMPTY: never[] = []

/** Todos os registros das Finanças (as mesmas coleções em todas as páginas e no painel). */
export function useFinData(): { data: FinData; loading: boolean } {
  const incomes = useCollection('fin_incomes')
  const bills = useCollection('fin_bills')
  const expenses = useCollection('fin_expenses')
  const recurrences = useCollection('fin_recurrences')
  const investments = useCollection('fin_investments')
  const investMoves = useCollection('fin_investment_moves')
  const reserves = useCollection('fin_reserves')
  const reserveMoves = useCollection('fin_reserve_moves')
  const data = useMemo<FinData>(
    () => ({
      incomes: incomes.data ?? EMPTY,
      bills: bills.data ?? EMPTY,
      expenses: expenses.data ?? EMPTY,
      recurrences: recurrences.data ?? EMPTY,
      investments: investments.data ?? EMPTY,
      investMoves: investMoves.data ?? EMPTY,
      reserves: reserves.data ?? EMPTY,
      reserveMoves: reserveMoves.data ?? EMPTY,
    }),
    [incomes.data, bills.data, expenses.data, recurrences.data, investments.data, investMoves.data, reserves.data, reserveMoves.data],
  )
  const loading = [incomes, bills, expenses, recurrences, investments, investMoves, reserves, reserveMoves].some((q) => q.isLoading)
  return { data, loading }
}

/** Saldo inicial, data de início, limite do mês, formas de pagamento e categorias (preferência "financas"). */
export function useFinSettings() {
  const { value, save, loading } = usePreference<FinSettings>('financas', DEFAULT_SETTINGS)
  const saveCats = (kind: FinCatKind, list: FinCat[]) => save({ cats: { ...(value.cats ?? {}), [kind]: list } })
  return { settings: value, save, saveCats, loading }
}

/**
 * Cria os próximos vencimentos das séries (contas fixas e entradas que se repetem), até o fim do mês que vem.
 * Cada vencimento é um registro próprio, com id fixo (série + data): dois aparelhos ao mesmo tempo não duplicam,
 * e `generatedUntil` guarda até onde já foi criado, para que um vencimento excluído não volte.
 */
export function useFinSync() {
  const recs = useCollection('fin_recurrences')
  const bills = useCollection('fin_bills')
  const incomes = useCollection('fin_incomes')
  const insertBill = useInsert('fin_bills')
  const insertIncome = useInsert('fin_incomes')
  const updateRec = useUpdate('fin_recurrences')
  const done = useRef(new Set<string>())
  useEffect(() => {
    if (recs.isLoading || bills.isLoading || incomes.isLoading || !recs.data) return
    const today = todayISO()
    for (const r of recs.data) {
      const key = `${r.id}|${r.generatedUntil ?? ''}|${r.updatedAt}`
      if (done.current.has(key)) continue
      done.current.add(key)
      const list: (FinBill | FinIncome)[] = r.kind === 'fixa' ? (bills.data ?? []) : (incomes.data ?? [])
      const existing = new Set(list.filter((x) => x.recurrenceId === r.id).map((x) => x.recurrenceDate ?? ''))
      const dates = datesToGenerate(r, existing, today)
      if (!dates.length) continue
      for (const d of dates) createOccurrence(r, d, insertBill, insertIncome)
      updateRec.mutate({ id: r.id, patch: { generatedUntil: dates[dates.length - 1]! } })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recs.data, recs.isLoading, bills.isLoading, incomes.isLoading])
}

/** As faturas dos cartões são contas a pagar feitas das compras: o valor acompanha as parcelas sozinho (31/12). */
export function useInvoiceSync() {
  const cards = useCollection('fin_cards')
  const bills = useCollection('fin_bills')
  const expenses = useCollection('fin_expenses')
  // só com as três listas completas e em dia: uma lista pela metade mudaria o valor à toa
  const ready = !!cards.data && !!bills.data && !!expenses.data && !cards.isFetching && !bills.isFetching && !expenses.isFetching
  useEffect(() => {
    if (!ready) return
    const t = window.setTimeout(() => {
      const now = nowISO()
      for (const op of syncInvoices(cards.data!, expenses.data!, bills.data!, todayISO())) {
        if (op.kind === 'insert') enqueue('fin_bills', 'insert', op.data.id, { ...op.data, createdAt: now, updatedAt: now })
        else if (op.kind === 'update') enqueue('fin_bills', 'update', op.id, { ...op.patch, updatedAt: now })
        else enqueue('fin_bills', 'remove', op.bill.id, { ...op.bill })
      }
    }, 700)
    return () => window.clearTimeout(t)
  }, [ready, cards.data, bills.data, expenses.data])
}

export function createOccurrence(r: FinRecurrence, d: string, insertBill: ReturnType<typeof useInsert<'fin_bills'>>, insertIncome: ReturnType<typeof useInsert<'fin_incomes'>>) {
  const id = occurrenceId(r.id, d)
  if (r.kind === 'fixa') insertBill.mutate({ id, recurrenceId: r.id, recurrenceDate: d, name: r.name, amount: r.amount, dueDate: d, category: r.category ?? null, paymentMethod: r.paymentMethod ?? null, status: 'pendente', paidDate: null, notes: null })
  else insertIncome.mutate({ id, recurrenceId: r.id, recurrenceDate: d, description: r.name, amount: r.amount, expectedDate: d, receivedDate: null, category: r.category ?? null, source: r.source ?? null, incomeType: r.incomeType ?? null, status: 'previsto', notes: null })
}

/**
 * Mudar uma série a partir de um vencimento: a série muda (para os próximos que ainda vão ser criados) e os vencimentos
 * dela a partir dessa data que ainda não foram pagos/recebidos mudam junto. Os pagos/recebidos nunca mudam.
 */
export function useSeriesEdit() {
  const updateRec = useUpdate('fin_recurrences')
  const updateBill = useUpdate('fin_bills')
  const updateIncome = useUpdate('fin_incomes')
  const insertRec = useInsert('fin_recurrences')
  const bills = useCollection('fin_bills').data ?? EMPTY
  const incomes = useCollection('fin_incomes').data ?? EMPTY
  /** Valor, nome, categoria e forma de pagamento: vale para este vencimento e os próximos ainda abertos. */
  const applyFrom = (r: FinRecurrence, from: string, patch: Partial<Pick<FinRecurrence, 'name' | 'amount' | 'category' | 'paymentMethod' | 'source' | 'incomeType' | 'notes'>>) => {
    updateRec.mutate({ id: r.id, patch })
    if (r.kind === 'fixa') {
      for (const b of bills) if (b.recurrenceId === r.id && b.status !== 'paga' && (b.recurrenceDate ?? b.dueDate) >= from) updateBill.mutate({ id: b.id, patch: { ...(patch.name != null ? { name: patch.name } : {}), ...(patch.amount != null ? { amount: patch.amount } : {}), ...('category' in patch ? { category: patch.category ?? null } : {}), ...('paymentMethod' in patch ? { paymentMethod: patch.paymentMethod ?? null } : {}) } })
    } else {
      for (const i of incomes) if (i.recurrenceId === r.id && i.status !== 'recebido' && (i.recurrenceDate ?? i.expectedDate) >= from) updateIncome.mutate({ id: i.id, patch: { ...(patch.name != null ? { description: patch.name } : {}), ...(patch.amount != null ? { amount: patch.amount } : {}), ...('category' in patch ? { category: patch.category ?? null } : {}), ...('source' in patch ? { source: patch.source ?? null } : {}), ...('incomeType' in patch ? { incomeType: patch.incomeType ?? null } : {}) } })
    }
  }
  /**
   * Mudar a repetição (frequência, dia, início) a partir de uma data: a série antiga termina na véspera (o histórico fica como está),
   * os vencimentos abertos dela daí em diante vão para a Lixeira, e uma série nova começa com a regra nova.
   */
  const reschedule = (r: FinRecurrence, from: string, next: Omit<FinRecurrence, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt' | 'generatedUntil'>) => {
    const dayBefore = new Date(Date.UTC(+from.slice(0, 4), +from.slice(5, 7) - 1, +from.slice(8, 10) - 1)).toISOString().slice(0, 10)
    updateRec.mutate({ id: r.id, patch: { endDate: dayBefore < r.startDate ? r.startDate : dayBefore, active: dayBefore >= r.startDate } })
    // vão para a Lixeira em silêncio (um aviso por vencimento encheria a tela); dá para restaurar de lá
    if (r.kind === 'fixa') {
      for (const b of bills) if (b.recurrenceId === r.id && b.status !== 'paga' && (b.recurrenceDate ?? b.dueDate) >= from) enqueue('fin_bills', 'remove', b.id, { ...b })
    } else for (const i of incomes) if (i.recurrenceId === r.id && i.status !== 'recebido' && (i.recurrenceDate ?? i.expectedDate) >= from) enqueue('fin_incomes', 'remove', i.id, { ...i })
    return insertRec.mutate({ ...next, generatedUntil: null })
  }
  return { applyFrom, reschedule }
}
