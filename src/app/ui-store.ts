import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'

/** Preferências de interface do dispositivo (não são dados pessoais). */
interface UIState {
  sidebarCollapsed: boolean
  mobileMenuOpen: boolean
  /** grupos do menu fechados (setinha) */
  closedGroups: string[]
  /** páginas com subpáginas recolhidas no menu */
  closedSubs: string[]
  /** páginas em que ela fechou a caixa "Como usar" */
  helpClosed: string[]
  toggleHelp: (key: string) => void
  toggleSidebar: () => void
  setMobileMenu: (open: boolean) => void
  toggleGroup: (key: string) => void
  toggleSubs: (key: string) => void
}

const safeStorage = createJSONStorage(() => {
  try {
    return window.localStorage
  } catch {
    return { getItem: () => null, setItem: () => undefined, removeItem: () => undefined }
  }
})

const flip = (list: string[], key: string) => (list.includes(key) ? list.filter((k) => k !== key) : [...list, key])

export const useUI = create<UIState>()(
  persist(
    (set) => ({
      sidebarCollapsed: false,
      mobileMenuOpen: false,
      closedGroups: [],
      closedSubs: [],
      helpClosed: [],
      toggleHelp: (key) => set((s) => ({ helpClosed: flip(s.helpClosed, key) })),
      toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
      setMobileMenu: (open) => set({ mobileMenuOpen: open }),
      toggleGroup: (key) => set((s) => ({ closedGroups: flip(s.closedGroups, key) })),
      toggleSubs: (key) => set((s) => ({ closedSubs: flip(s.closedSubs, key) })),
    }),
    { name: 'vidari:ui', storage: safeStorage, partialize: (s) => ({ sidebarCollapsed: s.sidebarCollapsed, closedGroups: s.closedGroups, closedSubs: s.closedSubs, helpClosed: s.helpClosed }) },
  ),
)
