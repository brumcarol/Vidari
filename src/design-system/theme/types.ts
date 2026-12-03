import type { TokenValues } from '../tokens/definitions'

/**
 * Uma camada de aparência. Guarda apenas os tokens que foram alterados.
 * Ordem de aplicação: padrão do VIDARI → camada global → camada da página → rascunho.
 */
export interface AppearanceLayer {
  id: string
  scope: 'global' | 'page'
  pageKey: string | null
  tokens: TokenValues
  createdAt: string
  updatedAt: string
  deletedAt?: string | null
}

/** Paleta criada pela usuária (só cores gerais, menu e cards). */
export interface Palette {
  id: string
  name: string
  tokens: TokenValues
  createdAt: string
  updatedAt: string
  deletedAt?: string | null
}

export type SaveScope =
  | { mode: 'global' }
  | { mode: 'pages'; pages: string[] }

export interface SaveConflict {
  pageKey: string
  keys: string[]
}

/** Ornamento enviado por ela (PNG ou SVG guardado como data URL). */
export interface CustomOrnament {
  id: string
  name: string
  dataUrl: string
  createdAt: string
  updatedAt: string
  deletedAt?: string | null
}
