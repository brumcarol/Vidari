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

/** Chaves que uma paleta pode alterar (nunca pilares nem status). */
export const PALETTE_KEYS = ['color.bg', 'color.surface2', 'color.ink', 'color.muted', 'color.line', 'color.brand', 'color.brandInk', 'color.strong', 'color.ornament', 'menu.bg', 'menu.ink', 'menu.active', 'card.bg', 'card.border'] as const

/** Mantém só as chaves de paleta (protege pilares e status). */
export const pickPalette = (t: TokenValues): TokenValues => Object.fromEntries(PALETTE_KEYS.filter((k) => t[k]).map((k) => [k, t[k]!]))

const light = (id: string, name: string, description: string, c: { bg: string; s2: string; ink: string; muted: string; line: string; brand: string; strong: string; orn: string; menu: string }): Preset => ({
  id, name, description,
  tokens: { 'color.bg': c.bg, 'color.surface2': c.s2, 'color.ink': c.ink, 'color.muted': c.muted, 'color.line': c.line, 'color.brand': c.brand, 'color.brandInk': '#ffffff', 'color.strong': c.strong, 'color.ornament': c.orn, 'menu.bg': c.menu, 'menu.ink': c.muted, 'menu.active': '#ffffff', 'card.bg': '#ffffff', 'card.border': c.line },
})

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
  light('rosa-quartzo', 'Rosa quartzo', 'Rosa delicado com bordô e ouro.', { bg: '#f8eef1', s2: '#fcf5f7', ink: '#2c1a24', muted: '#735a69', line: '#ecd9e0', brand: '#b14f77', strong: '#7d2347', orn: '#9a7432', menu: '#f2e2e8' }),
  light('algodao-doce', 'Algodão-doce', 'Rosa mais vivo, com framboesa e vinho.', { bg: '#fbf0f5', s2: '#fdf6f9', ink: '#2d1a26', muted: '#7c6072', line: '#f1dbe6', brand: '#b8407a', strong: '#842052', orn: '#9a7432', menu: '#f6e3ec' }),
  light('lavanda', 'Lavanda', 'Lilás azulado, calmo e luminoso.', { bg: '#f1eff8', s2: '#f7f5fc', ink: '#221d38', muted: '#66608a', line: '#dfdbee', brand: '#6f52ad', strong: '#4a2f80', orn: '#94733d', menu: '#e7e3f4' }),
  light('ametista', 'Ametista clara', 'Roxo de cristal com ouro velho.', { bg: '#f3edf6', s2: '#f9f4fb', ink: '#251a30', muted: '#6c5b7d', line: '#e3d5ea', brand: '#8a419c', strong: '#5b1f6b', orn: '#9a7432', menu: '#eadff0' }),
  light('vinho-ouro', 'Vinho e ouro', 'Fundo rosado com vinho profundo e dourado.', { bg: '#f6eef0', s2: '#fbf5f6', ink: '#2a1419', muted: '#76585f', line: '#e9d6da', brand: '#8e2742', strong: '#5c1225', orn: '#9c7a2c', menu: '#eedfe3' }),
  light('areia-malva', 'Areia e malva', 'Bege suave com a malva do VIDARI.', { bg: '#f5f0ea', s2: '#faf7f3', ink: '#2a2022', muted: '#6b5d60', line: '#e6ddd3', brand: '#b04a82', strong: '#7a1f3d', orn: '#9a7432', menu: '#ede5dc' }),
  light('perola', 'Pérola', 'Quase branco, neutro, com detalhes ameixa.', { bg: '#f5f4f6', s2: '#fafafb', ink: '#1f1d24', muted: '#66636e', line: '#e4e2e8', brand: '#8a4f7d', strong: '#5a2650', orn: '#8f7d58', menu: '#ecebef' }),
  light('champanhe', 'Champanhe', 'Dourado claro com caramelo e canela.', { bg: '#f7f2e9', s2: '#fbf8f2', ink: '#2a2318', muted: '#6c604d', line: '#e9dfcc', brand: '#8f6129', strong: '#6e3b1f', orn: '#9a7432', menu: '#efe6d6' }),
  light('pessego', 'Pêssego', 'Pêssego quente com coral queimado.', { bg: '#fbf1ec', s2: '#fdf7f3', ink: '#2e1d18', muted: '#7a5f55', line: '#f0ddd3', brand: '#b0533e', strong: '#8a3324', orn: '#9a7432', menu: '#f5e5dc' }),
  light('terracota', 'Terracota suave', 'Terra rosada, argila e ouro.', { bg: '#f8f0ea', s2: '#fcf7f3', ink: '#2b1c16', muted: '#75605a', line: '#ecdcd2', brand: '#a3513a', strong: '#6e2c1c', orn: '#94733d', menu: '#f1e3d9' }),
  light('salvia', 'Sálvia', 'Verde acinzentado e sereno.', { bg: '#eff3ee', s2: '#f6f8f5', ink: '#1c2620', muted: '#5d6b62', line: '#dae3d8', brand: '#45735a', strong: '#2f5240', orn: '#8c7a3c', menu: '#e3ebe1' }),
  light('eucalipto', 'Eucalipto', 'Verde-água frio com rosa seco.', { bg: '#eef3f2', s2: '#f5f9f8', ink: '#182826', muted: '#586b68', line: '#d7e3e1', brand: '#36706a', strong: '#8a3b5a', orn: '#8c7a3c', menu: '#e1ebe9' }),
  light('alvorada', 'Céu de alvorada', 'Azul claro com toque rosado.', { bg: '#eef3f8', s2: '#f5f8fb', ink: '#18233a', muted: '#5a6782', line: '#d8e2ee', brand: '#4566a0', strong: '#a3445f', orn: '#94733d', menu: '#e2eaf3' }),
]
