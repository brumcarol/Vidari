/** Os endereços das páginas do Diário (?j=, ?aba=, ?rodada=…). Fica separado para as páginas carregarem só quando abertas. */
import { journeyByKey } from './content/journeys'
import { REVIEW_TYPES, type ReviewType } from './content/tools'

export type JourneysSearch = { j?: string }
export const validateJourneysSearch = (s: Record<string, unknown>): JourneysSearch => (typeof s.j === 'string' && journeyByKey(s.j) ? { j: s.j } : {})

export type SessionSearch = { rodada?: number }
export const validateSessionSearch = (s: Record<string, unknown>): SessionSearch => {
  const n = Number(s.rodada)
  return Number.isInteger(n) && n > 0 ? { rodada: n } : {}
}

export const TOOL_TABS = [
  { key: 'gatilhos', label: 'Mapa dos meus gatilhos' },
  { key: 'padroes', label: 'Identificando meus padrões' },
  { key: 'caixa', label: 'Caixa de ferramentas' },
  { key: 'inventario', label: 'Meu inventário pessoal' },
  { key: 'descobertas', label: 'Arquivo de descobertas' },
] as const
export type ToolTab = (typeof TOOL_TABS)[number]['key']
export type ToolsSearch = { aba?: ToolTab }
export const validateToolsSearch = (s: Record<string, unknown>): ToolsSearch => (TOOL_TABS.some((t) => t.key === s.aba) ? { aba: s.aba as ToolTab } : {})

export type ReviewsSearch = { tipo?: ReviewType; j?: string; abrir?: string }
export const validateReviewsSearch = (s: Record<string, unknown>): ReviewsSearch => ({
  ...(REVIEW_TYPES.some((r) => r.key === s.tipo) ? { tipo: s.tipo as ReviewType } : {}),
  ...(typeof s.j === 'string' && journeyByKey(s.j) ? { j: s.j } : {}),
  ...(typeof s.abrir === 'string' ? { abrir: s.abrir } : {}),
})

export type ArchiveSearch = { abrir?: string }
export const validateArchiveSearch = (s: Record<string, unknown>): ArchiveSearch => (typeof s.abrir === 'string' ? { abrir: s.abrir } : {})
