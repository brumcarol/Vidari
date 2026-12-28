import { create } from 'zustand'

/** Abre o “Fechar o dia” de qualquer lugar (a faixa do início, o Diário, o atalho do ícone). `only`: só como ela está. */
export const useCloseDay = create<{ day: string | null; only?: 'humor'; open: (day: string, only?: 'humor') => void; close: () => void }>((set) => ({ day: null, open: (day, only) => set({ day, only }), close: () => set({ day: null, only: undefined }) }))
