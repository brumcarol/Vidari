import type { TokenValues } from './definitions'

/**
 * Paletas prontas. Alteram SOMENTE cores gerais, menu e cards.
 * Nunca tocam nas cores dos pilares ou dos status.
 */
export interface Preset {
  id: string
  name: string
  description: string
  tokens: TokenValues
}

export const PRESETS: Preset[] = [
  {
    id: 'lilas', name: 'Lilás VIDARI', description: 'A paleta original: lilás claro, malva, vinho e ouro velho.',
    tokens: { 'color.bg': '#f4eef3', 'color.surface2': '#f8f3f8', 'color.ink': '#231a33', 'color.muted': '#6e6283', 'color.line': '#e2d6e4', 'color.brand': '#b04a82', 'color.brandInk': '#ffffff', 'color.strong': '#7a1f3d', 'color.ornament': '#9a7432', 'menu.bg': '#ebe2ee', 'menu.ink': '#6e6283', 'menu.active': '#ffffff', 'card.bg': '#ffffff', 'card.border': '#e2d6e4' },
  },
  {
    id: 'rosa-antigo', name: 'Rosa antigo', description: 'Rosado suave com detalhes em bordô.',
    tokens: { 'color.bg': '#f7eeee', 'color.surface2': '#fbf4f3', 'color.ink': '#2e1a22', 'color.muted': '#7c616b', 'color.line': '#ead8da', 'color.brand': '#a8325e', 'color.brandInk': '#ffffff', 'color.strong': '#6b1830', 'color.ornament': '#9a7432', 'menu.bg': '#f0e1e2', 'menu.ink': '#7c616b', 'menu.active': '#ffffff', 'card.bg': '#ffffff', 'card.border': '#ead8da' },
  },
  {
    id: 'azul-lunar', name: 'Azul lunar', description: 'Azul névoa com lavanda e prata.',
    tokens: { 'color.bg': '#eef1f7', 'color.surface2': '#f4f6fb', 'color.ink': '#1b2140', 'color.muted': '#5f6688', 'color.line': '#d9deec', 'color.brand': '#4a4fb0', 'color.brandInk': '#ffffff', 'color.strong': '#2a2f7a', 'color.ornament': '#8a7a4a', 'menu.bg': '#e3e8f3', 'menu.ink': '#5f6688', 'menu.active': '#ffffff', 'card.bg': '#ffffff', 'card.border': '#d9deec' },
  },
  {
    id: 'botanico', name: 'Jardim botânico', description: 'Verde sálvia, terra e rosa seco.',
    tokens: { 'color.bg': '#f0f2ec', 'color.surface2': '#f6f7f2', 'color.ink': '#1f2a22', 'color.muted': '#5f6b60', 'color.line': '#dce2d6', 'color.brand': '#3f6e52', 'color.brandInk': '#ffffff', 'color.strong': '#7a3b3b', 'color.ornament': '#9a7432', 'menu.bg': '#e5eade', 'menu.ink': '#5f6b60', 'menu.active': '#ffffff', 'card.bg': '#ffffff', 'card.border': '#dce2d6' },
  },
]
