import { create } from 'zustand'

/**
 * "Lançar como gasto" de qualquer página (16/12): quem pede guarda aqui o gasto já preenchido; o `ExpenseAsk`,
 * montado no AppShell, abre o gasto de Finanças para ela conferir. Nunca grava sozinho.
 * `cats` são os começos de nome de categoria que servem (ex.: vestuario, roupa); sem nenhuma, fica em Compras.
 */
export type ExpenseAskSeed = { description: string; amount?: number | null; date?: string | null; notes?: string | null; cats?: string[]; fallback?: string; from?: { type: string; id: string }; linkNote?: string }
export const useExpenseAsk = create<{ seed: ExpenseAskSeed | null; ask: (s: ExpenseAskSeed) => void; close: () => void }>((set) => ({
  seed: null,
  ask: (seed) => set({ seed }),
  close: () => set({ seed: null }),
}))
export const askExpense = (s: ExpenseAskSeed) => useExpenseAsk.getState().ask(s)
