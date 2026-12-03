import { DEFAULT_TOKENS, TOKEN_MAP, type TokenValues } from '../tokens/definitions'
import { fontById } from '../tokens/fonts'
import type { AppearanceLayer, SaveConflict, SaveScope } from './types'

/** Junta as camadas na ordem correta e devolve o valor final de cada token. */
export function resolveTokens(
  layers: Pick<AppearanceLayer, 'scope' | 'pageKey' | 'tokens'>[],
  pageKey: string | null,
  draft?: TokenValues,
): TokenValues {
  const global = layers.find((l) => l.scope === 'global')?.tokens ?? {}
  const page = pageKey ? (layers.find((l) => l.scope === 'page' && l.pageKey === pageKey)?.tokens ?? {}) : {}
  return { ...DEFAULT_TOKENS, ...global, ...page, ...(draft ?? {}) }
}

/** Converte tokens em variáveis CSS e atributos data-* aplicados a um elemento. */
export function tokensToStyle(values: TokenValues): { vars: Record<string, string>; data: Record<string, string> } {
  const vars: Record<string, string> = {}
  const data: Record<string, string> = {}
  for (const [key, value] of Object.entries(values)) {
    const def = TOKEN_MAP.get(key)
    if (!def) continue
    vars[def.cssVar] = def.type === 'font' ? fontById(value).stack : value
    if (def.dataAttr) data[def.dataAttr] = value
  }
  return { vars, data }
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
  const lum = (hex: string) => {
    const n = hex.replace('#', '')
    const full = n.length === 3 ? n.split('').map((c) => c + c).join('') : n
    const [r, g, bl] = [0, 2, 4].map((i) => {
      const c = parseInt(full.slice(i, i + 2), 16) / 255
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
    }) as [number, number, number]
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl
  }
  const [l1, l2] = [lum(a), lum(b)].sort((x, y) => y - x) as [number, number]
  return (l1 + 0.05) / (l2 + 0.05)
}
