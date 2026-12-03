import { PRESETS, pickPalette } from '../tokens/presets'
import type { TokenValues } from '../tokens/definitions'
import { isDarkColor } from './engine'
import type { Palette } from './types'

/**
 * Modo "Automático": uma paleta clara de dia e uma escura à noite
 * (horário de Brasília). Fica guardado na camada global de aparência.
 */
export const AUTO_KEYS = { on: 'scheme.auto', day: 'scheme.day', night: 'scheme.night' } as const
export const DEFAULT_DAY = 'lilas'
export const DEFAULT_NIGHT = 'noite-de-lua-escura'
/** De dia: das 6h às 17h59. À noite: das 18h às 5h59. */
export const DAY_START = 6
export const NIGHT_START = 18
export const isNightHour = (hour: number) => hour < DAY_START || hour >= NIGHT_START

export interface PaletteChoice {
  id: string
  name: string
  scheme: 'light' | 'dark'
  tokens: TokenValues
  mine?: boolean
}

/** Paletas prontas + as dela (a escura é reconhecida pela cor do fundo). */
export function paletteChoices(mine: Pick<Palette, 'id' | 'name' | 'tokens'>[]): PaletteChoice[] {
  return [
    ...PRESETS.map((p) => ({ id: p.id, name: p.name, scheme: p.scheme, tokens: p.tokens })),
    ...mine.map((p) => ({ id: p.id, name: p.name, scheme: isDarkColor(p.tokens['color.bg'] ?? '') ? ('dark' as const) : ('light' as const), tokens: pickPalette(p.tokens), mine: true })),
  ]
}

export function autoSettings(global: TokenValues) {
  return { on: global[AUTO_KEYS.on] === 'on', day: global[AUTO_KEYS.day] ?? DEFAULT_DAY, night: global[AUTO_KEYS.night] ?? DEFAULT_NIGHT }
}

/** Cores da paleta que vale agora, ou nada se o automático estiver desligado. */
export function autoPalette(global: TokenValues, night: boolean, choices: PaletteChoice[]): TokenValues | undefined {
  const s = autoSettings(global)
  if (!s.on) return undefined
  const id = night ? s.night : s.day
  const found = choices.find((c) => c.id === id) ?? choices.find((c) => c.id === (night ? DEFAULT_NIGHT : DEFAULT_DAY))
  return found?.tokens
}
