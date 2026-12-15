import { useEffect } from 'react'
import { create } from 'zustand'

/** A busca geral: só o “aberta/fechada” fica aqui; a janela carrega quando abre (17/12). */
export const useSearchBox = create<{ open: boolean; setOpen: (open: boolean) => void }>((set) => ({
  open: false,
  setOpen: (open) => set({ open }),
}))

export const openSearch = () => useSearchBox.getState().setOpen(true)

/** Ctrl+K (ou ⌘K no Mac) abre e fecha a busca de qualquer página. */
export function useSearchShortcut() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        const s = useSearchBox.getState()
        s.setOpen(!s.open)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}
