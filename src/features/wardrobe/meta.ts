import { BarChart3, CalendarDays, LayoutGrid, Settings2, Shirt, Sparkles, Star, type LucideIcon } from 'lucide-react'
import type { WardrobePart } from './search'

/** As partes do Guarda-roupa (abas do topo). */
export const PARTS: { key: WardrobePart; label: string; short: string; icon: LucideIcon; color: string }[] = [
  { key: 'inicio', label: 'Visão geral', short: 'Visão geral', icon: Sparkles, color: '#a8336a' },
  { key: 'acervo', label: 'Meu acervo', short: 'Meu acervo', icon: Shirt, color: '#5b3f94' },
  { key: 'looks', label: 'Montar looks', short: 'Looks', icon: LayoutGrid, color: '#e07a5f' },
  { key: 'calendario', label: 'Calendário', short: 'Calendário', icon: CalendarDays, color: '#2a9d8f' },
  { key: 'favoritos', label: 'Favoritos', short: 'Favoritos', icon: Star, color: '#c9a227' },
  { key: 'estatisticas', label: 'Estatísticas', short: 'Estatísticas', icon: BarChart3, color: '#1f3a5f' },
  { key: 'organizar', label: 'Organizar', short: 'Organizar', icon: Settings2, color: '#5b7a99' },
]
