import { DEFAULT_TOKENS, TOKEN_MAP, type TokenValues } from '../tokens/definitions'
import { fontById } from '../tokens/fonts'
import type { AppearanceLayer, SaveConflict, SaveScope } from './types'

/** Junta as camadas na ordem correta e devolve o valor final de cada token. */
export function resolveTokens(
  layers: Pick<AppearanceLayer, 'scope' | 'pageKey' | 'tokens'>[],
  pageKey: string | null,
  draft?: TokenValues,
  /** paleta do modo Automático (dia ou noite), entre a global e a da página */
  auto?: TokenValues,
): TokenValues {
  const global = layers.find((l) => l.scope === 'global')?.tokens ?? {}
  const page = pageKey ? (layers.find((l) => l.scope === 'page' && l.pageKey === pageKey)?.tokens ?? {}) : {}
  return { ...DEFAULT_TOKENS, ...global, ...(auto ?? {}), ...page, ...(draft ?? {}) }
}

/** Converte tokens em variáveis CSS e atributos data-* aplicados a um elemento. */
export function tokensToStyle(values: TokenValues): { vars: Record<string, string>; data: Record<string, string> } {
  const vars: Record<string, string> = {}
  const dark = isDarkColor(values['color.bg'] ?? DEFAULT_TOKENS['color.bg']!)
  const surface = values['card.bg'] ?? DEFAULT_TOKENS['card.bg']!
  const data: Record<string, string> = { scheme: dark ? 'dark' : 'light' }
  for (const [key, value] of Object.entries(values)) {
    const def = TOKEN_MAP.get(key)
    if (!def) continue
    // no escuro, pilares e status ficam mais claros para continuar legíveis
    const v = dark && def.type === 'color' && (def.group === 'pilares' || def.group === 'status') ? readableOn(value, surface) : value
    vars[def.cssVar] = def.type === 'font' ? fontById(v).stack : v
    if (def.dataAttr) data[def.dataAttr] = v
  }
  // a cor que ela escolheu para cada página no menu (`color.page.<página>`) vira `--v-page-<página>`:
  // o Calendário e os blocos pintam o que vem daquela página com ela (13/12)
  for (const [key, value] of Object.entries(values)) {
    if (!key.startsWith('color.page.') || !/^#[0-9a-f]{6}$/i.test(value)) continue
    vars[`--v-page-${key.slice('color.page.'.length)}`] = dark ? readableOn(value, surface) : value
  }
  // o menu: branco (a cor dos blocos, o padrão), lavanda, escuro ou a cor livre dela
  vars['--v-menu'] = menuColor(surface, values['color.ink'] ?? DEFAULT_TOKENS['color.ink']!, dark, values['menu.tone'], values['menu.bg'], values['color.brand'])
  // caligrafia só nos títulos grandes (página e saudação); o resto usa a Cormorant
  const display = fontById(values['font.display'] ?? DEFAULT_TOKENS['font.display']!)
  if (values['font.display']) {
    vars['--font-hero'] = display.stack
    if (display.script) vars['--font-display'] = fontById('cormorant').stack
  }
  // a Cormorant (e outras serifadas) são pequenas para o tamanho; as sem serifa aparecem maiores, então os títulos encolhem um pouco
  const shown = fontById(values['font.display'] ?? DEFAULT_TOKENS['font.display']!)
  vars['--dz'] = shown.kind === 'sans' ? '0.8' : '1'
  return { vars, data }
}

/** Cor do menu: Branco = a mesma dos blocos (pedido dela em 05/12, o padrão); Lavanda, Escuro ou a cor livre (07/12). */
export function menuColor(card: string, _ink?: string, dark?: boolean, tone?: string, free?: string, brand?: string): string {
  const hex = (c?: string) => (c && /^#[0-9a-f]{6}$/i.test(c) ? c : null)
  if (tone === 'lavanda') return mixHex(hex(card) ?? '#ffffff', hex(brand) ?? '#6b4c9a', dark ? 0.24 : 0.18)
  if (tone === 'escuro') return dark ? mixHex(hex(card) ?? '#2a2433', '#000000', 0.35) : mixHex('#231d2c', hex(brand) ?? '#6b4c9a', 0.14)
  if (tone === 'livre' && hex(free)) return free!
  return card
}

/** Fundo escuro? (decide o modo escuro de qualquer paleta, inclusive as criadas por ela) */
export const isDarkColor = (hex: string) => /^#[0-9a-f]{6}$/i.test(hex) && luminance(hex) < 0.2

/** Mistura duas cores hex (t = quanto da segunda). */
export function mixHex(a: string, b: string, t: number): string {
  const ch = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
  const [x, y] = [ch(a), ch(b)]
  return '#' + x.map((v, i) => Math.round(v * (1 - t) + y[i]! * t).toString(16).padStart(2, '0')).join('')
}

/** Clareia uma cor (no mínimo 20%) até ler bem sobre um fundo escuro. */
export function readableOn(color: string, bg: string): string {
  if (!/^#[0-9a-f]{6}$/i.test(color) || !/^#[0-9a-f]{6}$/i.test(bg)) return color
  let t = 0.2
  let out = mixHex(color, '#ffffff', t)
  while (contrastRatio(out, bg) < 4.5 && t < 0.9) out = mixHex(color, '#ffffff', (t += 0.05))
  return out
}

export function applyTokens(el: HTMLElement, values: TokenValues) {
  const { vars, data } = tokensToStyle(values)
  for (const [k, v] of Object.entries(vars)) el.style.setProperty(k, v)
  for (const [k, v] of Object.entries(data)) el.dataset[k] = v
}

/**
 * Antes de salvar uma alteração GLOBAL, descobre quais páginas têm exceções
 * para os mesmos tokens. Essas exceções nunca são apagadas sem perguntar.
 */
export function findConflicts(layers: AppearanceLayer[], changes: TokenValues, scope: SaveScope): SaveConflict[] {
  if (scope.mode !== 'global') return []
  const keys = Object.keys(changes)
  return layers
    .filter((l) => l.scope === 'page' && l.pageKey)
    .map((l) => ({ pageKey: l.pageKey!, keys: keys.filter((k) => k in l.tokens) }))
    .filter((c) => c.keys.length > 0)
}

export interface LayerWrite {
  scope: 'global' | 'page'
  pageKey: string | null
  tokens: TokenValues
}

/**
 * Calcula como cada camada deve ficar depois de salvar.
 * - global: grava na camada global; com 'replace', remove das páginas os mesmos tokens.
 * - pages: grava em cada página escolhida, sem tocar nas outras.
 * Valores iguais ao herdado são removidos da camada para mantê-la enxuta.
 */
export function planSave(
  layers: AppearanceLayer[],
  changes: TokenValues,
  scope: SaveScope,
  onConflict: 'keep' | 'replace' = 'keep',
): LayerWrite[] {
  const writes: LayerWrite[] = []
  const globalLayer = layers.find((l) => l.scope === 'global')
  if (scope.mode === 'global') {
    const tokens = { ...(globalLayer?.tokens ?? {}), ...changes }
    writes.push({ scope: 'global', pageKey: null, tokens: prune(tokens, DEFAULT_TOKENS) })
    if (onConflict === 'replace') {
      for (const c of findConflicts(layers, changes, scope)) {
        const layer = layers.find((l) => l.scope === 'page' && l.pageKey === c.pageKey)!
        const next = { ...layer.tokens }
        c.keys.forEach((k) => delete next[k])
        writes.push({ scope: 'page', pageKey: c.pageKey, tokens: next })
      }
    }
  } else {
    const inherited = { ...DEFAULT_TOKENS, ...(globalLayer?.tokens ?? {}) }
    for (const pageKey of scope.pages) {
      const layer = layers.find((l) => l.scope === 'page' && l.pageKey === pageKey)
      const tokens = { ...(layer?.tokens ?? {}), ...changes }
      writes.push({ scope: 'page', pageKey, tokens: prune(tokens, inherited) })
    }
  }
  return writes
}

function prune(tokens: TokenValues, base: TokenValues): TokenValues {
  return Object.fromEntries(Object.entries(tokens).filter(([k, v]) => base[k] !== v))
}

/** Contraste WCAG entre duas cores hex (para avisos no editor). */
export function contrastRatio(a: string, b: string): number {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number]
  return (l1 + 0.05) / (l2 + 0.05)
}

function luminance(hex: string): number {
  const n = hex.replace('#', '')
  const full = n.length === 3 ? n.split('').map((c) => c + c).join('') : n
  const [r, g, bl] = [0, 2, 4].map((i) => {
    const c = parseInt(full.slice(i, i + 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * bl
}

/** Matiz (0–360), saturação e luminosidade (0–1) de uma cor hex. */
export function hexToHsl(hex: string): [number, number, number] {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number]
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  if (max === min) return [0, 0, l]
  const d = max - min
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return [h * 60, s, l]
}

export function hslToHex(h: number, s: number, l: number): string {
  const k = (n: number) => (n + h / 30) % 12
  const a = s * Math.min(l, 1 - l)
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))
  return '#' + [0, 8, 4].map((n) => Math.round(f(n) * 255).toString(16).padStart(2, '0')).join('')
}

/** Dourado, amarelo ou mostarda? (ela não gosta: o dourado fica só nas luas) */
export const isGoldish = (hex: string) => {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return false
  const [h, s] = hexToHsl(hex)
  return h >= 34 && h <= 64 && s >= 0.3
}

/** Troca um dourado/amarelo por um marrom de mesma luminosidade. */
export const goldToBrown = (hex: string) => {
  if (!isGoldish(hex)) return hex
  const [, s, l] = hexToHsl(hex)
  return hslToHex(22, Math.min(s, 0.45), l)
}
