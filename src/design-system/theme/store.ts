import { create } from 'zustand'
import type { TokenValues } from '../tokens/definitions'

/**
 * Rascunho de aparência: alterações ainda não salvas, usadas na prévia.
 * Quando livePreview está ligado, o rascunho é aplicado à tela inteira.
 */
interface DraftState {
  draft: TokenValues
  livePreview: boolean
  setToken: (key: string, value: string) => void
  setMany: (values: TokenValues) => void
  reset: () => void
  setLivePreview: (on: boolean) => void
  /** paleta própria sendo editada (as cores são ajustadas nas abas do editor) */
  editingPalette: { id: string; name: string } | null
  setEditingPalette: (p: { id: string; name: string } | null) => void
}

export const useAppearanceDraft = create<DraftState>((set) => ({
  draft: {},
  livePreview: false,
  setToken: (key, value) => set((s) => ({ draft: { ...s.draft, [key]: value } })),
  setMany: (values) => set((s) => ({ draft: { ...s.draft, ...values } })),
  reset: () => set({ draft: {}, livePreview: false, editingPalette: null }),
  setLivePreview: (on) => set({ livePreview: on }),
  editingPalette: null,
  setEditingPalette: (p) => set({ editingPalette: p }),
}))
