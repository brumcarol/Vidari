import { create } from 'zustand'

/** Uma refeição marcada fora da página dela (Calendário, Início, Fechar o dia): o `MealDone`, no AppShell, marca o hábito das refeições e pergunta da baixa no estoque (31/12). */
export const useMealAsk = create<{ req: { id: string; done: boolean } | null; ask: (id: string, done: boolean) => void; close: () => void }>((set) => ({
  req: null,
  ask: (id, done) => set({ req: { id, done } }),
  close: () => set({ req: null }),
}))
