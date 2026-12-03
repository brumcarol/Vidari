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
  /** bloco Agenda da página principal: hoje, semana ou mês */
  /** bloco Agenda: o dia de hoje como na visão semanal ou na mensal do Calendário */
  agendaRange: 'semana' | 'mes'
  setAgendaRange: (r: 'semana' | 'mes') => void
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
      agendaRange: 'semana',
      setAgendaRange: (agendaRange) => set({ agendaRange }),
      toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
      setMobileMenu: (open) => set({ mobileMenuOpen: open }),
      toggleGroup: (key) => set((s) => ({ closedGroups: flip(s.closedGroups, key) })),
      toggleSubs: (key) => set((s) => ({ closedSubs: flip(s.closedSubs, key) })),
    }),
    { name: 'vidari:ui', storage: safeStorage, partialize: (s) => ({ sidebarCollapsed: s.sidebarCollapsed, closedGroups: s.closedGroups, closedSubs: s.closedSubs, agendaRange: s.agendaRange }) },
  ),
)
