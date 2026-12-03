/** Cálculo aproximado da fase da Lua (precisão de algumas horas, suficiente para exibição). */
const SYNODIC = 29.530588853
const KNOWN_NEW_MOON = Date.UTC(2000, 0, 6, 18, 14)

export type MoonPhaseName =
  | 'Lua nova'
  | 'Lua crescente'
  | 'Quarto crescente'
  | 'Crescente gibosa'
  | 'Lua cheia'
  | 'Minguante gibosa'
  | 'Quarto minguante'
  | 'Lua minguante'

const NAMES: MoonPhaseName[] = [
  'Lua nova',
  'Lua crescente',
  'Quarto crescente',
  'Crescente gibosa',
  'Lua cheia',
  'Minguante gibosa',
  'Quarto minguante',
  'Lua minguante',
]

/** Retorna a fração do ciclo lunar (0 = nova, 0.5 = cheia). */
export function moonPhase(date: Date = new Date()): number {
  const days = (date.getTime() - KNOWN_NEW_MOON) / 86_400_000
  const age = ((days % SYNODIC) + SYNODIC) % SYNODIC
  return age / SYNODIC
}

export function moonPhaseName(phase: number): MoonPhaseName {
  return NAMES[Math.round(phase * 8) % 8]!
}

export function moonIllumination(phase: number): number {
  return Math.round(((1 - Math.cos(2 * Math.PI * phase)) / 2) * 100)
}

export const SYNODIC_MONTH = SYNODIC
