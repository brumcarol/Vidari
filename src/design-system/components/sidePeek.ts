import { create } from 'zustand'

/** Verdadeiro enquanto a página lateral está aberta: as janelas abertas dali (ex.: “Editar”) vêm do lado, como ela. */
export const useSidePeekOpen = create<{ on: boolean; set: (on: boolean) => void }>((set) => ({ on: false, set: (on) => set({ on }) }))
