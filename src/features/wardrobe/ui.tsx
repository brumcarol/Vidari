import { createContext, useContext } from 'react'

/** As janelas que qualquer parte do Guarda-roupa pode abrir (cadastro, lote, uso, ficha, editor de look, calendário). */
export type WardrobeUI = {
  openAdd: (mode: 'rapido' | 'guiado') => void
  openBatch: () => void
  openWear: (seed?: { itemIds?: string[]; lookId?: string | null; date?: string }) => void
  openItem: (id: string) => void
  /** a ficha da peça para editar (do lado) */
  editItem: (id: string) => void
  /** o editor do look */
  editLook: (id: string) => void
  openLook: (id: string | 'novo', seed?: { itemIds: string[]; occasion?: string | null; climate?: string | null }) => void
  openPlan: (seed?: { date?: string; lookId?: string | null }) => void
}
export const WardrobeUICtx = createContext<WardrobeUI | null>(null)
export const useWardrobeUI = () => {
  const ui = useContext(WardrobeUICtx)
  if (!ui) throw new Error('WardrobeUI fora do Guarda-roupa')
  return ui
}
