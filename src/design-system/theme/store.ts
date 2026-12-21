import { create } from 'zustand'
import type { TokenValues } from '../tokens/definitions'

/**
 * Rascunho de aparência: alterações ainda não salvas, usadas na prévia.
 * O rascunho aparece na tela inteira (o próprio app é a prévia) e só é gravado no Salvar.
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
  /** página escolhida em “Página por página” (null = aparência geral) */
  draftPage: string | null
  setDraftPage: (p: string | null) => void
  /** “Várias páginas”: as outras páginas escolhidas junto com draftPage (o Salvar grava em todas) */
  draftExtra: string[]
  setDraftPages: (pages: string[]) => void
  /** “Ver nas páginas”: passeando pelo app com a prévia ainda ligada */
  touring: boolean
  setTouring: (on: boolean) => void
}

export const useAppearanceDraft = create<DraftState>((set) => ({
  draft: {},
  livePreview: true,
  setToken: (key, value) => set((s) => ({ draft: { ...s.draft, [key]: value } })),
  setMany: (values) => set((s) => ({ draft: { ...s.draft, ...values } })),
  reset: () => set({ draft: {}, editingPalette: null, touring: false }),
  setLivePreview: (on) => set({ livePreview: on }),
  editingPalette: null,
  setEditingPalette: (p) => set({ editingPalette: p }),
  draftPage: null,
  setDraftPage: (p) => set({ draftPage: p, draftExtra: [] }),
  draftExtra: [],
  setDraftPages: (pages) => set({ draftPage: pages[0] ?? null, draftExtra: pages.slice(1) }),
  touring: false,
  setTouring: (on) => set({ touring: on }),
}))
