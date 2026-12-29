import { create } from 'zustand'

/** O Altar de hoje e a janela da vela, abertos de qualquer página (29/12). */
interface AltarState {
  altar: boolean
  vela: { tab: 'livros' | 'momento'; nodeId?: string } | null
  openAltar: () => void
  /** a janela da vela, já com uma folha escolhida ou no momento de conexão */
  openVela: (v?: { tab?: 'livros' | 'momento'; nodeId?: string }) => void
  close: () => void
}
export const useAltar = create<AltarState>()((set) => ({
  altar: false,
  vela: null,
  openAltar: () => set({ altar: true, vela: null }),
  openVela: (v) => set({ altar: false, vela: { tab: v?.tab ?? 'livros', nodeId: v?.nodeId } }),
  close: () => set({ altar: false, vela: null }),
}))
