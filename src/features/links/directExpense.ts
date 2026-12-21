import { useCollection, useInsert, useRemove, useUpdate } from '@/data/hooks'
import { catsOf, type FinSettings } from '@/domain/finance'
import type { FinExpense } from '@/domain/entities'
import { fold } from '@/lib/search'
import { toast } from '@/design-system/components/Toaster'
import { useFinSettings } from '../finance/useFinance'

/** A categoria de gasto variável que serve (pelo começo do nome), ou a de reserva (ex.: compras). */
export function pickExpenseCategory(settings: FinSettings, wanted: string[], fallback = 'compras'): string | null {
  const cats = catsOf(settings, 'variavel')
  const w = wanted.map(fold)
  return cats.find((c) => w.some((x) => fold(c.name).startsWith(x)))?.id ?? cats.find((c) => c.id === fallback)?.id ?? null
}

export type DirectExpense = { description: string; amount: number; date: string; cats: string[]; fallback?: string; notes?: string | null }

/**
 * Gasto que vai direto para Finanças (Etapa 3C, resposta Q1: sem janela para conferir). Uma fonte só: quem pede guarda
 * o id do gasto; mudar o valor atualiza o mesmo gasto; tirar o valor manda o gasto para a Lixeira (com Desfazer).
 */
export function useDirectExpense() {
  const expenses = useCollection('fin_expenses').data
  const insert = useInsert('fin_expenses')
  const update = useUpdate('fin_expenses')
  const remove = useRemove('fin_expenses')
  const { settings } = useFinSettings()
  const find = (id: string | null | undefined): FinExpense | null => (id ? (expenses?.find((e) => e.id === id && !e.deletedAt) ?? null) : null)
  /** Cria ou atualiza o gasto; devolve o id (ou null quando o valor foi tirado). */
  const sync = (currentId: string | null | undefined, data: DirectExpense | null, quiet = false): string | null => {
    const cur = find(currentId)
    if (!data || !(data.amount > 0)) {
      if (cur) remove.mutate(cur, 'Gasto tirado de Finanças')
      return null
    }
    if (cur) {
      if (cur.amount !== data.amount || cur.date !== data.date || cur.description !== data.description) update.mutate({ id: cur.id, patch: { amount: data.amount, date: data.date, description: data.description.slice(0, 200) } })
      return cur.id
    }
    const id = insert.mutate({ description: data.description.slice(0, 200), amount: data.amount, date: data.date, category: pickExpenseCategory(settings, data.cats, data.fallback), paymentMethod: null, notes: data.notes ?? null, receipt: null })
    if (!quiet) toast({ message: 'Gasto lançado em Finanças.' })
    return id
  }
  return { find, sync, expenses: expenses ?? [] }
}
