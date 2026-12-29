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
  /** dentro de Estudos, o menu lateral é o de Estudos (ela pode voltar ao menu geral) */
  studyMenu: boolean
  setStudyMenu: (on: boolean) => void
  /** dentro de Espiritualidade e de Bruxaria, o menu lateral é o delas */
  spiritMenu: boolean
  setSpiritMenu: (on: boolean) => void
  /** o alfinete: o menu geral fica aberto em vez de escondido na beirada (29/12) */
  menuPinned: boolean
  setMenuPinned: (on: boolean) => void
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
      studyMenu: true,
      setStudyMenu: (on) => set({ studyMenu: on }),
      spiritMenu: true,
      setSpiritMenu: (on) => set({ spiritMenu: on }),
      menuPinned: false,
      setMenuPinned: (on) => set({ menuPinned: on }),
      toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
      setMobileMenu: (open) => set({ mobileMenuOpen: open }),
      toggleGroup: (key) => set((s) => ({ closedGroups: flip(s.closedGroups, key) })),
      toggleSubs: (key) => set((s) => ({ closedSubs: flip(s.closedSubs, key) })),
    }),
    { name: 'vidari:ui', storage: safeStorage, partialize: (s) => ({ sidebarCollapsed: s.sidebarCollapsed, menuPinned: s.menuPinned, studyMenu: s.studyMenu, spiritMenu: s.spiritMenu, closedGroups: s.closedGroups, closedSubs: s.closedSubs }) },
  ),
)
