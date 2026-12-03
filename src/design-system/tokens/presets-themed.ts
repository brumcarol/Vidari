import { contrastRatio, mixHex } from '../theme/engine'
import type { Preset } from './presets'

/**
 * Paletas temáticas aprovadas em 03/12/2026 (prancha "Paletas").
 * Cada uma vem com 5 cores da prévia (fundo, card, texto, principal e ornamento);
 * o resto (linhas, menu, texto suave, cor forte) é derivado aqui, sempre conferindo o contraste.
 */
export const THEME_GROUPS = ['Místicos', 'Natureza', 'Roda do Ano', 'Whimsical', 'Estéticas'] as const
export type ThemeGroup = (typeof THEME_GROUPS)[number]

type Row = [name: string, dark: 0 | 1, bg: string, card: string, ink: string, brand: string, orn: string]

/** Move `c` em direção a `to` até ter o contraste pedido contra `bg`. */
function push(c: string, to: string, bg: string, min: number) {
  let t = 0
  let out = c
  while (contrastRatio(out, bg) < min && t < 1) out = mixHex(c, to, (t += 0.04))
  return out
}
/** O tom mais suave entre `ink` e `bg` que ainda lê bem sobre todos os fundos dados. */
function softest(ink: string, toward: string, bgs: string[], min: number) {
  let best = ink
  for (let t = 0.05; t <= 0.7; t += 0.05) {
    const c = mixHex(ink, toward, t)
    if (bgs.every((b) => contrastRatio(c, b) >= min)) best = c
    else break
  }
  return best
}
const slug = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')

export function themedPreset(group: ThemeGroup, [name, isDark, bg, card, ink0, brand0, orn]: Row): Preset {
  const dark = isDark === 1
  const ink = push(ink0, dark ? '#ffffff' : '#000000', bg, 7)
  const menu = dark ? mixHex(bg, '#000000', 0.18) : mixHex(bg, ink, 0.045)
  const s2 = dark ? mixHex(card, ink, 0.07) : mixHex(bg, ink, 0.025)
  const line = mixHex(dark ? card : bg, ink, dark ? 0.12 : 0.11)
  const muted = softest(ink, dark ? bg : card, [card, bg, menu], 4.6)
  const brandInk = dark ? bg : '#ffffff'
  const brand = push(brand0, dark ? '#ffffff' : '#000000', brandInk, 4.6)
  const strong = dark ? push(mixHex(brand, '#ffffff', 0.3), '#ffffff', card, 4.6) : push(mixHex(brand, ink, 0.35), ink, card, 4.6)
  return {
    id: `t-${slug(name)}`,
    name,
    group,
    scheme: dark ? 'dark' : 'light',
    tokens: { 'color.bg': bg, 'color.surface2': s2, 'color.ink': ink, 'color.muted': muted, 'color.line': line, 'color.brand': brand, 'color.brandInk': brandInk, 'color.strong': strong, 'color.ornament': orn, 'menu.bg': menu, 'menu.ink': muted, 'menu.active': card, 'card.bg': card, 'card.border': line },
  }
}

const ROWS: Record<ThemeGroup, Row[]> = {
  Místicos: [
    ['Tarô', 1, '#1d1726', '#2a2236', '#efe6d8', '#c9a45c', '#8e6bbf'],
    ['Cristal de ametista', 0, '#f3eef8', '#ffffff', '#2b1f3d', '#7b4fb0', '#b9a3dd'],
    ['Lua de sangue', 1, '#1c1012', '#2a1719', '#f2dfdc', '#c0394b', '#e0a458'],
    ['Eclipse', 1, '#111217', '#1c1d25', '#e8e6ef', '#a8a3c7', '#d9c27a'],
    ['Oráculo', 0, '#f6f1e7', '#fffdf8', '#2c2418', '#8a5a2b', '#5f7d6b'],
    ['Céu astral', 1, '#121a33', '#1b2546', '#e6ebff', '#8fa8ff', '#f0c97a'],
    ['Alquimia', 0, '#f1ede4', '#fbf8f1', '#26211b', '#4d6b55', '#b07a2e'],
    ['Incenso e mirra', 0, '#f5ede6', '#fffaf5', '#3a2a20', '#a0522d', '#7a5c8a'],
  ],
  Natureza: [
    ['Floresta encantada', 0, '#eef3ec', '#ffffff', '#1f2b22', '#2f6b45', '#a07c3b'],
    ['Campo de lavanda', 0, '#f2f0f8', '#ffffff', '#28243a', '#7766b8', '#9bb38a'],
    ['Mar e areia', 0, '#f4f1ea', '#ffffff', '#1d2a33', '#2a7f8f', '#d2a76a'],
    ['Outono', 0, '#f7efe6', '#fffaf4', '#33241a', '#b5562c', '#7a8a3a'],
    ['Flor de cerejeira', 0, '#fbf0f2', '#ffffff', '#3a2229', '#d0667f', '#7d9a6b'],
    ['Cogumelos do bosque', 0, '#f2ece6', '#fdf9f5', '#2e241e', '#9c4a3c', '#6b7b4b'],
    ['Musgo e pedra', 1, '#171c18', '#222922', '#e3e9e0', '#8fb07c', '#c4b28a'],
    ['Girassol', 0, '#fbf6e8', '#fffdf6', '#2d2716', '#c98a12', '#5d7a3a'],
  ],
  'Roda do Ano': [
    ['Samhain', 1, '#1a1214', '#261b1d', '#f0e2d6', '#d06a2b', '#8a5aa8'],
    ['Yule', 1, '#121a17', '#1c2622', '#ece9df', '#b8333b', '#d4af5a'],
    ['Imbolc', 0, '#f6f5f2', '#ffffff', '#26262b', '#6f8fb5', '#c9a6b8'],
    ['Ostara', 0, '#f5f7ee', '#ffffff', '#262b1e', '#7fae5a', '#e7a9c0'],
    ['Beltane', 0, '#f9f0ee', '#ffffff', '#33201f', '#d0473f', '#4f9a63'],
    ['Litha', 0, '#fbf5e5', '#fffdf5', '#2e2612', '#e09b17', '#3e8db0'],
    ['Lughnasadh', 0, '#f6efe2', '#fffaf0', '#2f2416', '#b07a1e', '#8a5a33'],
    ['Mabon', 0, '#f5ede4', '#fffaf4', '#30221c', '#9b3f2c', '#9a7a2e'],
  ],
  Whimsical: [
    ['Algodão-doce encantado', 0, '#fdf1f6', '#ffffff', '#3a2a3a', '#e07aa8', '#8fc7e8'],
    ['Chá com a Alice', 0, '#f2f6f4', '#ffffff', '#2a2f33', '#6aa6c9', '#e6a3b5'],
    ['Jardim das fadas', 0, '#f5f3fb', '#ffffff', '#2d2a40', '#9a7ad6', '#f2c36b'],
    ['Livro de histórias', 0, '#f8f2e6', '#fffcf5', '#3a2e22', '#d0805a', '#7aa58c'],
    ['Arco-íris pastel', 0, '#f7f4fb', '#ffffff', '#2e2a3a', '#7fb3d9', '#f0a6c0'],
    ['Sonho lunar', 1, '#1a1830', '#25223f', '#ece8ff', '#c7a8f0', '#f6d98c'],
    ['Cogumelo encantado', 0, '#fbf0ec', '#ffffff', '#3a2522', '#d65a4a', '#8cb38a'],
    ['Nuvem de pêssego', 0, '#fdf3ec', '#ffffff', '#3a2a24', '#f09a7a', '#a6b8e8'],
  ],
  Estéticas: [
    ['Dark academia', 1, '#1b1714', '#26201b', '#ece2d2', '#a8794a', '#6d7a5a'],
    ['Cottagecore', 0, '#f6f2e8', '#fffdf6', '#2e2a1f', '#8a9a5b', '#d9918d'],
    ['Vintage', 0, '#f3ebdd', '#fbf6ec', '#3a2e22', '#a35b4a', '#5f7f86'],
    ['Boho', 0, '#f5ece3', '#fdf8f2', '#3a2a20', '#c0703f', '#7b8f6a'],
    ['Art déco', 1, '#141518', '#1e2024', '#efe8d8', '#c9a55a', '#4f8a83'],
    ['Fada', 0, '#f6f1fb', '#ffffff', '#2d2540', '#b06ad0', '#78c2b0'],
    ['Grimório', 1, '#18141b', '#231d27', '#e9e1d4', '#7f9c6b', '#b2873f'],
    ['Romântico', 0, '#fbf1f1', '#ffffff', '#3a2328', '#b4566a', '#c79d6a'],
  ],
}

export const THEMED_PRESETS: Preset[] = THEME_GROUPS.flatMap((g) => ROWS[g].map((r) => themedPreset(g, r)))
