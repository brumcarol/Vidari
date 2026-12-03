import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'

/** Preferências de interface do dispositivo (não são dados pessoais). */
interface UIState {
  sidebarCollapsed: boolean
  mobileMenuOpen: boolean
  toggleSidebar: () => void
  setMobileMenu: (open: boolean) => void
}

const safeStorage = createJSONStorage(() => {
  try {
    return window.localStorage
  } catch {
    return { getItem: () => null, setItem: () => undefined, removeItem: () => undefined }
  }
})

export const useUI = create<UIState>()(
  persist(
    (set) => ({
      sidebarCollapsed: false,
      mobileMenuOpen: false,
      toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
      setMobileMenu: (open) => set({ mobileMenuOpen: open }),
    }),
    { name: 'vidari:ui', storage: safeStorage, partialize: (s) => ({ sidebarCollapsed: s.sidebarCollapsed }) },
  ),
)
