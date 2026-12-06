import type { TokenValues } from './definitions'
import { goldToBrown, isGoldish } from '../theme/engine'
import { THEMED_PRESETS } from './presets-themed'

/**
 * Paletas prontas. Alteram SOMENTE cores gerais, menu e cards.
 * Nunca tocam nas cores dos pilares ou dos status.
 */
export interface Preset {
  id: string
  name: string
  description?: string
  /** clara ou escura: as escuras clareiam as cores dos pilares e status para dar leitura */
  scheme: 'light' | 'dark'
  /** tema da paleta (Místicos, Natureza…); sem tema = clássicas do VIDARI */
  group?: string
  tokens: TokenValues
}

/** Chaves que uma paleta pode alterar (nunca pilares nem status). */
export const PALETTE_KEYS = ['color.bg', 'color.surface2', 'color.ink', 'color.muted', 'color.line', 'color.brand', 'color.brandInk', 'color.strong', 'color.ornament', 'menu.bg', 'menu.ink', 'menu.active', 'card.bg', 'card.border'] as const

/** Mantém só as chaves de paleta (protege pilares e status). */
export const pickPalette = (t: TokenValues): TokenValues => Object.fromEntries(PALETTE_KEYS.filter((k) => t[k]).map((k) => [k, t[k]!]))

const light = (id: string, name: string, description: string, c: { bg: string; s2: string; ink: string; muted: string; line: string; brand: string; strong: string; orn: string; menu: string }): Preset => ({
  id, name, description, scheme: 'light',
  tokens: { 'color.bg': c.bg, 'color.surface2': c.s2, 'color.ink': c.ink, 'color.muted': c.muted, 'color.line': c.line, 'color.brand': c.brand, 'color.brandInk': '#ffffff', 'color.strong': c.strong, 'color.ornament': c.orn, 'menu.bg': c.menu, 'menu.ink': c.muted, 'menu.active': '#ffffff', 'card.bg': '#ffffff', 'card.border': c.line },
})

type Colors = { bg: string; s2: string; card: string; ink: string; muted: string; line: string; brand: string; brandInk?: string; strong: string; orn: string; menu: string }
const make = (scheme: Preset['scheme'], id: string, name: string, c: Colors): Preset => ({
  id, name, scheme,
  tokens: { 'color.bg': c.bg, 'color.surface2': c.s2, 'color.ink': c.ink, 'color.muted': c.muted, 'color.line': c.line, 'color.brand': c.brand, 'color.brandInk': c.brandInk ?? '#ffffff', 'color.strong': c.strong, 'color.ornament': c.orn, 'menu.bg': c.menu, 'menu.ink': c.muted, 'menu.active': c.card, 'card.bg': c.card, 'card.border': c.line },
})
/** Paletas claras aprovadas em 03/12/2026 (fundo, card, linha, texto e cor principal da prévia; o resto derivado com contraste conferido). */
const light2 = (id: string, name: string, c: Colors) => make('light', id, name, c)
/** Paletas escuras: texto dos botões principais escuro, para dar leitura sobre a cor principal. */
const dark = (id: string, name: string, c: Colors) => make('dark', id, name, c)

/** Paletas novas aprovadas em 06/12/2026 (Parte 1 da revisão). A Lavanda e ameixa é a principal. */
const NEW_0612: Preset[] = [
  { ...light2('lavanda-e-ameixa', 'Lavanda e ameixa', { bg: '#efedf5', s2: '#f6f4fa', card: '#ffffff', ink: '#241d33', muted: '#5f5872', line: '#dedae8', brand: '#6b4c9a', strong: '#4b3270', orn: '#4b3270', menu: '#e6e2ef' }), description: 'Lilás bem claro com roxo ameixa. A paleta principal.' },
  { ...light2('salvia-e-floresta', 'Sálvia e floresta', { bg: '#edf1ec', s2: '#f5f8f4', card: '#ffffff', ink: '#1d2a22', muted: '#56645b', line: '#d8e0d6', brand: '#3c7a5a', strong: '#2a5a41', orn: '#2a5a41', menu: '#e2e8e0' }), description: 'Verde bem claro com verde floresta.' },
  { ...dark('noite-de-vinho', 'Noite de vinho', { bg: '#1d171b', s2: '#352b31', card: '#2a2127', ink: '#f1e7ec', muted: '#b6a8af', line: '#3b3036', brand: '#d27a9c', brandInk: '#1d171b', strong: '#e3a6bd', orn: '#e3a6bd', menu: '#18131a' }), description: 'Escura, para a noite, com rosa vinho.' },
  { ...light2('linho-e-vinho', 'Linho e vinho', { bg: '#f3eee7', s2: '#f8f5f0', card: '#ffffff', ink: '#2a2228', muted: '#675b5e', line: '#e4ddd3', brand: '#7a2948', strong: '#5a1c34', orn: '#5a1c34', menu: '#ebe5dc' }), description: 'Bege claro com vinho nos botões.' },
  { ...light2('cacau', 'Cacau', { bg: '#f1ebe6', s2: '#f7f3ef', card: '#ffffff', ink: '#2e231d', muted: '#665850', line: '#e2d8d0', brand: '#7a5338', strong: '#5a3b27', orn: '#5a3b27', menu: '#e9e1da' }), description: 'Bege rosado com marrom.' },
  { ...light2('nevoa-e-rosa', 'Névoa e rosa', { bg: '#f2f1ef', s2: '#f8f7f6', card: '#ffffff', ink: '#26212a', muted: '#625c66', line: '#e2e0dd', brand: '#b04a82', strong: '#7a2948', orn: '#7a2948', menu: '#e9e8e5' }), description: 'Cinza quente com rosa e vinho.' },
]

/**
 * Sem dourado nem amarelo (pedido de 06/12/2026; o dourado fica só nas luas):
 * a cor dos ornamentos passa a ser a cor forte, e principais douradas viram marrom.
 */
function noGold(p: Preset): Preset {
  const t = { ...p.tokens }
  for (const k of ['color.brand', 'color.strong'] as const) if (t[k] && isGoldish(t[k])) t[k] = goldToBrown(t[k])
  if (!t['color.ornament'] || isGoldish(t['color.ornament']) || t['color.ornament'].toLowerCase() === '#9a7432') t['color.ornament'] = t['color.strong']!
  return { ...p, tokens: t, description: p.description?.replace(/ (e|com) (ouro velho|ouro|dourado)/g, '').replace('Dourado claro', 'Bege claro') }
}

const ALL: Preset[] = [
  ...NEW_0612,
  {
    id: 'lilas', name: 'Lilás VIDARI', description: 'A paleta original: lilás claro, malva e vinho.',
    scheme: 'light',
    tokens: { 'color.bg': '#f4eef3', 'color.surface2': '#f8f3f8', 'color.ink': '#231a33', 'color.muted': '#6e6283', 'color.line': '#e2d6e4', 'color.brand': '#b04a82', 'color.brandInk': '#ffffff', 'color.strong': '#7a1f3d', 'color.ornament': '#9a7432', 'menu.bg': '#ebe2ee', 'menu.ink': '#6e6283', 'menu.active': '#ffffff', 'card.bg': '#ffffff', 'card.border': '#e2d6e4' },
  },
  {
    id: 'rosa-antigo', name: 'Rosa antigo', description: 'Rosado suave com detalhes em bordô.',
    scheme: 'light',
    tokens: { 'color.bg': '#f7eeee', 'color.surface2': '#fbf4f3', 'color.ink': '#2e1a22', 'color.muted': '#7c616b', 'color.line': '#ead8da', 'color.brand': '#a8325e', 'color.brandInk': '#ffffff', 'color.strong': '#6b1830', 'color.ornament': '#9a7432', 'menu.bg': '#f0e1e2', 'menu.ink': '#7c616b', 'menu.active': '#ffffff', 'card.bg': '#ffffff', 'card.border': '#ead8da' },
  },
  {
    id: 'azul-lunar', name: 'Azul lunar', description: 'Azul névoa com lavanda e prata.',
    scheme: 'light',
    tokens: { 'color.bg': '#eef1f7', 'color.surface2': '#f4f6fb', 'color.ink': '#1b2140', 'color.muted': '#5f6688', 'color.line': '#d9deec', 'color.brand': '#4a4fb0', 'color.brandInk': '#ffffff', 'color.strong': '#2a2f7a', 'color.ornament': '#8a7a4a', 'menu.bg': '#e3e8f3', 'menu.ink': '#5f6688', 'menu.active': '#ffffff', 'card.bg': '#ffffff', 'card.border': '#d9deec' },
  },
  {
    id: 'botanico', name: 'Jardim botânico', description: 'Verde sálvia, terra e rosa seco.',
    scheme: 'light',
    tokens: { 'color.bg': '#f0f2ec', 'color.surface2': '#f6f7f2', 'color.ink': '#1f2a22', 'color.muted': '#5f6b60', 'color.line': '#dce2d6', 'color.brand': '#3f6e52', 'color.brandInk': '#ffffff', 'color.strong': '#7a3b3b', 'color.ornament': '#9a7432', 'menu.bg': '#e5eade', 'menu.ink': '#5f6b60', 'menu.active': '#ffffff', 'card.bg': '#ffffff', 'card.border': '#dce2d6' },
  },
  light('rosa-quartzo', 'Rosa quartzo', 'Rosa delicado com bordô e ouro.', { bg: '#f8eef1', s2: '#fcf5f7', ink: '#2c1a24', muted: '#735a69', line: '#ecd9e0', brand: '#b14f77', strong: '#7d2347', orn: '#9a7432', menu: '#f2e2e8' }),
  light('algodao-doce', 'Algodão-doce', 'Rosa mais vivo, com framboesa e vinho.', { bg: '#fbf0f5', s2: '#fdf6f9', ink: '#2d1a26', muted: '#7c6072', line: '#f1dbe6', brand: '#b8407a', strong: '#842052', orn: '#9a7432', menu: '#f6e3ec' }),
  light('lavanda', 'Lavanda', 'Lilás azulado, calmo e luminoso.', { bg: '#f1eff8', s2: '#f7f5fc', ink: '#221d38', muted: '#66608a', line: '#dfdbee', brand: '#6f52ad', strong: '#4a2f80', orn: '#94733d', menu: '#e7e3f4' }),
  light('ametista', 'Ametista clara', 'Roxo de cristal com ouro velho.', { bg: '#f3edf6', s2: '#f9f4fb', ink: '#251a30', muted: '#6c5b7d', line: '#e3d5ea', brand: '#8a419c', strong: '#5b1f6b', orn: '#9a7432', menu: '#eadff0' }),
  light('vinho-ouro', 'Vinho', 'Fundo rosado com vinho profundo.', { bg: '#f6eef0', s2: '#fbf5f6', ink: '#2a1419', muted: '#76585f', line: '#e9d6da', brand: '#8e2742', strong: '#5c1225', orn: '#9c7a2c', menu: '#eedfe3' }),
  light('areia-malva', 'Areia e malva', 'Bege suave com a malva do VIDARI.', { bg: '#f5f0ea', s2: '#faf7f3', ink: '#2a2022', muted: '#6b5d60', line: '#e6ddd3', brand: '#b04a82', strong: '#7a1f3d', orn: '#9a7432', menu: '#ede5dc' }),
  light('perola', 'Pérola', 'Quase branco, neutro, com detalhes ameixa.', { bg: '#f5f4f6', s2: '#fafafb', ink: '#1f1d24', muted: '#66636e', line: '#e4e2e8', brand: '#8a4f7d', strong: '#5a2650', orn: '#8f7d58', menu: '#ecebef' }),
  light('champanhe', 'Champanhe', 'Dourado claro com caramelo e canela.', { bg: '#f7f2e9', s2: '#fbf8f2', ink: '#2a2318', muted: '#6c604d', line: '#e9dfcc', brand: '#8f6129', strong: '#6e3b1f', orn: '#9a7432', menu: '#efe6d6' }),
  light('pessego', 'Pêssego', 'Pêssego quente com coral queimado.', { bg: '#fbf1ec', s2: '#fdf7f3', ink: '#2e1d18', muted: '#7a5f55', line: '#f0ddd3', brand: '#b0533e', strong: '#8a3324', orn: '#9a7432', menu: '#f5e5dc' }),
  light('salvia', 'Sálvia', 'Verde acinzentado e sereno.', { bg: '#eff3ee', s2: '#f6f8f5', ink: '#1c2620', muted: '#5d6b62', line: '#dae3d8', brand: '#45735a', strong: '#2f5240', orn: '#8c7a3c', menu: '#e3ebe1' }),
  light('eucalipto', 'Eucalipto', 'Verde-água frio com rosa seco.', { bg: '#eef3f2', s2: '#f5f9f8', ink: '#182826', muted: '#586b68', line: '#d7e3e1', brand: '#36706a', strong: '#8a3b5a', orn: '#8c7a3c', menu: '#e1ebe9' }),
  light('alvorada', 'Céu de alvorada', 'Azul claro com toque rosado.', { bg: '#eef3f8', s2: '#f5f8fb', ink: '#18233a', muted: '#5a6782', line: '#d8e2ee', brand: '#4566a0', strong: '#a3445f', orn: '#94733d', menu: '#e2eaf3' }),

  // ---- claras novas ----
  light2('pessego-e-salvia', 'Pêssego e sálvia', { bg: '#f7efe8', s2: '#f6ece3', card: '#fffaf5', ink: '#2f2620', muted: '#675e58', line: '#dfd7d0', brand: '#a96451', strong: '#784b3d', orn: '#9a7432', menu: '#ede5de' }), // aprovada #c0705a
  light2('lavanda-e-creme', 'Lavanda e creme', { bg: '#f2eff8', s2: '#efebf7', card: '#fdfcff', ink: '#27223a', muted: '#646073', line: '#dad6e1', brand: '#7a63b8', strong: '#594986', orn: '#9a7432', menu: '#e8e5ef' }),
  light2('ceu-da-manha', 'Céu da manhã', { bg: '#ecf3f8', s2: '#e8f0f6', card: '#fbfdff', ink: '#1d2a36', muted: '#57626c', line: '#d3dbe1', brand: '#3e7aac', strong: '#315a7d', orn: '#9a7432', menu: '#e2e9ee' }), // aprovada #3f7cae
  light2('terracota', 'Terracota suave', { bg: '#f6ece6', s2: '#f3e5dd', card: '#fffaf7', ink: '#34231c', muted: '#6a5b55', line: '#dfd4ce', brand: '#b0573c', strong: '#7e422f', orn: '#9a7432', menu: '#ece2dc' }),
  light2('cha-verde', 'Chá verde', { bg: '#eef3ec', s2: '#e8efe5', card: '#fbfdf9', ink: '#1f2b22', muted: '#59635b', line: '#d5dbd4', brand: '#4b825b', strong: '#395f44', orn: '#9a7432', menu: '#e4e9e2' }), // aprovada #4f8a60
  light2('areia-e-ouro', 'Areia e cacau', { bg: '#f5f0e4', s2: '#f1ead9', card: '#fffcf4', ink: '#2e2716', muted: '#665f50', line: '#ddd8cb', brand: '#947129', strong: '#6b5321', orn: '#9a7432', menu: '#ebe6da' }), // aprovada #a27b2c
  light2('quartzo-rosa', 'Quartzo rosa', { bg: '#f8ecef', s2: '#f5e4e8', card: '#fffafb', ink: '#36202a', muted: '#705d65', line: '#e1d4d7', brand: '#c0506f', strong: '#893d53', orn: '#9a7432', menu: '#eee2e5' }),
  light2('nuvem', 'Nuvem', { bg: '#f0f0f3', s2: '#ececf1', card: '#ffffff', ink: '#24232b', muted: '#616167', line: '#d8d7db', brand: '#6b6592', strong: '#4f4b69', orn: '#9a7432', menu: '#e6e6e9' }),
  light2('lilas-e-prata', 'Lilás e prata', { bg: '#f1eef6', s2: '#ede9f4', card: '#fdfcff', ink: '#29243a', muted: '#615d6f', line: '#d9d6df', brand: '#846aac', strong: '#604e7e', orn: '#9a7432', menu: '#e7e4ed' }), // aprovada #8a6fb3
  light2('coral-e-creme', 'Coral e creme', { bg: '#fbefe9', s2: '#f8e7df', card: '#fffaf6', ink: '#352420', muted: '#6c5d58', line: '#e3d7d1', brand: '#b75c4a', strong: '#834639', orn: '#9a7432', menu: '#f1e5df' }), // aprovada #d86a55
  light2('menta-e-lavanda', 'Menta e lavanda', { bg: '#edf5f2', s2: '#e6f0ec', card: '#fbfefd', ink: '#1f2c28', muted: '#596461', line: '#d4ddda', brand: '#4b8071', strong: '#395e54', orn: '#9a7432', menu: '#e3ebe8' }), // aprovada #5a9e8a
  light2('baunilha', 'Baunilha', { bg: '#f8f3e8', s2: '#f3ecdc', card: '#fffdf7', ink: '#2f2a1e', muted: '#676257', line: '#e0dbd0', brand: '#916f34', strong: '#6a532b', orn: '#9a7432', menu: '#eee9de' }), // aprovada #b78a3d
  light2('ameixa-clara', 'Ameixa clara', { bg: '#f5eef3', s2: '#f1e6ee', card: '#fffbfd', ink: '#2f1f2a', muted: '#6a5d66', line: '#ddd5db', brand: '#94406f', strong: '#6c3353', orn: '#9a7432', menu: '#ebe4e9' }),
  light2('azul-porcelana', 'Azul porcelana', { bg: '#eef2f8', s2: '#e7edf6', card: '#fcfdff', ink: '#1e2738', muted: '#5c6472', line: '#d5dae1', brand: '#4e6fa8', strong: '#3b527b', orn: '#9a7432', menu: '#e4e8ee' }),
  light2('oliva-e-linho', 'Oliva e linho', { bg: '#f2f1e8', s2: '#ebe9dc', card: '#fdfcf6', ink: '#2a2a1e', muted: '#626257', line: '#dad9d0', brand: '#73794a', strong: '#565938', orn: '#9a7432', menu: '#e8e7de' }), // aprovada #7d8450
  light2('por-do-sol', 'Pôr do sol', { bg: '#fbeee8', s2: '#f7e3da', card: '#fff9f5', ink: '#36231d', muted: '#6d5c56', line: '#e3d6d0', brand: '#af5f44', strong: '#7f4734', orn: '#9a7432', menu: '#f1e4de' }), // aprovada #d1704f

  // ---- escuras ----
  dark('noite-de-lua-escura', 'Noite de lua', { bg: '#1b1726', s2: '#322b41', card: '#272037', ink: '#f1eaf6', muted: '#b1abb8', line: '#393542', brand: '#c46a9e', brandInk: '#1b1726', strong: '#d697bb', orn: '#d8b46a', menu: '#16121e' }),
  dark('ametista-profunda-escura', 'Ametista profunda', { bg: '#1c1228', s2: '#362846', card: '#2b1d3c', ink: '#f3ebfa', muted: '#b3aabb', line: '#3a3144', brand: '#9a6cc8', brandInk: '#1c1228', strong: '#b898d9', orn: '#d8b46a', menu: '#160e20' }),
  dark('vinho-e-ouro-escura', 'Vinho profundo', { bg: '#200f15', s2: '#3a252c', card: '#301a21', ink: '#f8ecee', muted: '#b7aaad', line: '#3d2e33', brand: '#c85b77', brandInk: '#200f15', strong: '#d98ca0', orn: '#d8b46a', menu: '#1a0c11' }), // aprovada #c65471
  dark('floresta-noturna-escura', 'Floresta noturna', { bg: '#101a17', s2: '#25322e', card: '#1a2723', ink: '#e9f3ee', muted: '#a8b2ae', line: '#2f3835', brand: '#4f9a76', brandInk: '#101a17', strong: '#84b89f', orn: '#d8b46a', menu: '#0d1512' }),
  dark('oceano-a-meia-noite-escura', 'Oceano à meia-noite', { bg: '#0f1623', s2: '#252e3f', card: '#192335', ink: '#eaf0fa', muted: '#a8afba', line: '#2e3440', brand: '#5382c5', brandInk: '#0f1623', strong: '#87a8d6', orn: '#d8b46a', menu: '#0c121c' }), // aprovada #4f7fc4
  dark('grafite-e-rosa-escura', 'Grafite e rosa', { bg: '#18171a', s2: '#2f2d32', card: '#242227', ink: '#f2eff4', muted: '#b1aeb3', line: '#363538', brand: '#c35e8c', brandInk: '#18171a', strong: '#d58eaf', orn: '#d8b46a', menu: '#131215' }), // aprovada #c25b8a
  dark('ceu-estrelado-escura', 'Céu estrelado', { bg: '#111427', s2: '#262b42', card: '#1b2038', ink: '#edf0fb', muted: '#abaebb', line: '#303343', brand: '#6f86d6', brandInk: '#111427', strong: '#9aaae2', orn: '#d8b46a', menu: '#0e101f' }),
  dark('chocolate-e-cobre-escura', 'Chocolate e cobre', { bg: '#1c1512', s2: '#352b26', card: '#2a201b', ink: '#f5ece6', muted: '#b4aca6', line: '#3a3331', brand: '#c27a4f', brandInk: '#1c1512', strong: '#d4a284', orn: '#d8b46a', menu: '#16110e' }),
  dark('musgo-e-ouro-escura', 'Musgo', { bg: '#151a12', s2: '#2b3227', card: '#20271c', ink: '#eef2e7', muted: '#adb1a7', line: '#333831', brand: '#9aa85a', brandInk: '#151a12', strong: '#b8c28c', orn: '#d8b46a', menu: '#11150e' }),
  dark('berinjela-escura', 'Berinjela', { bg: '#1d1320', s2: '#37283b', card: '#2c1d31', ink: '#f4eaf6', muted: '#b3a9b6', line: '#3a323d', brand: '#b3669e', brandInk: '#1d1320', strong: '#ca94bb', orn: '#d8b46a', menu: '#170f1a' }), // aprovada #b0609a

  // ---- temáticas (Místicos, Natureza, Roda do Ano, Whimsical, Estéticas) ----
  ...THEMED_PRESETS,
]

export const PRESETS: Preset[] = ALL.map(noGold)
