/**
 * Fase da Lua calculada com a biblioteca astronomy-engine (modelos VSOP87 e
 * ELP/MPP02 resumidos): erro de menos de 1 minuto nos horários das fases e
 * de poucos segundos de arco na posição da Lua.
 */
import { EclipticGeoMoon, MoonPhase, SearchMoonPhase } from 'astronomy-engine'
import { LOCALE } from '@/config/locale'

export const SYNODIC_MONTH = 29.530588853

export type MoonPhaseName =
  | 'Lua nova'
  | 'Lua crescente'
  | 'Quarto crescente'
  | 'Crescente gibosa'
  | 'Lua cheia'
  | 'Minguante gibosa'
  | 'Quarto minguante'
  | 'Lua minguante'

export const MOON_PHASE_NAMES: MoonPhaseName[] = ['Lua nova', 'Lua crescente', 'Quarto crescente', 'Crescente gibosa', 'Lua cheia', 'Minguante gibosa', 'Quarto minguante', 'Lua minguante']
const NAMES = MOON_PHASE_NAMES

/** Elongação da Lua em relação ao Sol, em graus (0 = nova, 90 = quarto crescente, 180 = cheia, 270 = quarto minguante). */
export function moonElongation(date: Date): number {
  return MoonPhase(date)
}

/** Fração do ciclo lunar (0 = nova, 0,25 = quarto crescente, 0,5 = cheia, 0,75 = quarto minguante). */
export function moonPhase(date: Date = new Date()): number {
  return moonElongation(date) / 360
}

export function moonPhaseName(phase: number): MoonPhaseName {
  return NAMES[Math.round(phase * 8) % 8]!
}

/** Porcentagem iluminada do disco. */
export function moonIllumination(phase: number): number {
  return Math.round(((1 - Math.cos(2 * Math.PI * phase)) / 2) * 100)
}

export const PRINCIPAL_PHASES = [
  { name: 'Lua nova', angle: 0 },
  { name: 'Quarto crescente', angle: 90 },
  { name: 'Lua cheia', angle: 180 },
  { name: 'Quarto minguante', angle: 270 },
] as const
export type PrincipalPhase = (typeof PRINCIPAL_PHASES)[number]['name']

/** Próximo instante (a partir de `from`) em que a Lua atinge a fase principal indicada. */
export function nextPhaseAt(angle: number, from: Date): Date {
  const t = SearchMoonPhase(angle, from, 40)
  if (!t) throw new Error('fase não encontrada')
  return t.date
}

/** As quatro próximas fases principais, em ordem. */
export function upcomingPhases(from: Date) {
  return PRINCIPAL_PHASES.map((p) => ({ name: p.name as PrincipalPhase, at: nextPhaseAt(p.angle, from) })).sort((x, y) => x.at.getTime() - y.at.getTime())
}

/** Fases principais que acontecem em cada dia (data no fuso de Brasília) entre `start` e `end` (AAAA-MM-DD). */
export function principalPhasesBetween(startISO: string, endISO: string, toISODate: (d: Date) => string) {
  const out = new Map<string, { name: PrincipalPhase; at: Date }>()
  let t = new Date(startISO + 'T00:00:00-03:00')
  const end = new Date(endISO + 'T23:59:59-03:00')
  while (t < end) {
    const next = upcomingPhases(t)[0]!
    if (next.at > end) break
    out.set(toISODate(next.at), next)
    t = new Date(next.at.getTime() + 60_000)
  }
  return out
}

export interface MoonInfo {
  phase: number
  name: MoonPhaseName
  illumination: number
  ageDays: number
  waxing: boolean
  description: string
}

const DESCRIPTIONS: Record<MoonPhaseName, string> = {
  'Lua nova': 'A Lua está entre a Terra e o Sol, e a face voltada para nós fica praticamente escura. Marca o início de um novo ciclo lunar.',
  'Lua crescente': 'Um arco fino de luz aparece no fim da tarde, a oeste, e cresce a cada noite.',
  'Quarto crescente': 'Metade do disco está iluminada e a luz continua aumentando. A Lua nasce por volta do meio-dia e é vista no começo da noite.',
  'Crescente gibosa': 'Mais da metade do disco está iluminada, e a Lua segue crescendo rumo à cheia.',
  'Lua cheia': 'A Terra está entre o Sol e a Lua, e o disco aparece inteiro iluminado. A Lua nasce perto do pôr do sol e fica visível a noite toda.',
  'Minguante gibosa': 'Depois da cheia, a parte iluminada começa a diminuir. A Lua nasce já depois do anoitecer.',
  'Quarto minguante': 'Metade do disco está iluminada e a luz vai diminuindo. A Lua nasce por volta da meia-noite e é vista de madrugada e pela manhã.',
  'Lua minguante': 'Um arco fino que diminui a cada dia, visível de madrugada, antes do nascer do sol, até a próxima Lua nova.',
}

export function moonInfo(date: Date = new Date()): MoonInfo {
  const phase = moonPhase(date)
  const name = phaseNameOn(brtISO(date))
  return { phase, name, illumination: moonIllumination(phase), ageDays: phase * SYNODIC_MONTH, waxing: phase < 0.5, description: DESCRIPTIONS[name] }
}

export const southernHemisphere = LOCALE.southernHemisphere

/** Meio-dia (horário de Brasília) de uma data AAAA-MM-DD: referência para desenhar a Lua do dia. */
const noonOf = (iso: string) => new Date(iso + 'T12:00:00-03:00')
const shiftISO = (iso: string, days: number) => {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number]
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10)
}
/** Data AAAA-MM-DD de um instante no horário de Brasília. */
export const brtISO = (date: Date) => new Date(date.getTime() - 3 * 3_600_000).toISOString().slice(0, 10)

const nameCache = new Map<string, MoonPhaseName>()

/**
 * Nome da fase da Lua de um dia (horário de Brasília). Cada uma das 8 fases
 * começa no dia em que a Lua chega ao seu ângulo e vai até a próxima. A Lua
 * nova e a Lua cheia valem só no dia exato; no dia seguinte já começam a Lua
 * crescente e a minguante gibosa.
 */
export function phaseNameOn(iso: string): MoonPhaseName {
  const hit = nameCache.get(iso)
  if (hit) return hit
  const start = moonElongation(new Date(iso + 'T00:00:00-03:00'))
  const end = moonElongation(new Date(shiftISO(iso, 1) + 'T00:00:00-03:00'))
  let i = Math.floor(end / 45) % 8
  if (i === 0 && !(start > end)) i = 1 // a nova (0°) não aconteceu neste dia
  if (i === 4 && !(start < 180)) i = 5 // a cheia (180°) não aconteceu neste dia
  const name = NAMES[i]!
  if (nameCache.size > 2000) nameCache.clear()
  nameCache.set(iso, name)
  return name
}

export interface MoonDay {
  name: MoonPhaseName
  /** fração do ciclo, para desenhar o ícone */
  phase: number
  illumination: number
  /** 1 = primeiro dia desta fase */
  dayOfPhase: number
  isStart: boolean
  /** instante exato de uma fase principal que acontece neste dia, se houver */
  exact: { name: PrincipalPhase; at: Date } | null
}

/**
 * Informações da Lua para um dia do calendário: fase (entre as 8), em que dia
 * da fase estamos e o horário exato quando uma fase principal cai nesse dia.
 */
export function moonDay(iso: string, exactByDay?: Map<string, { name: PrincipalPhase; at: Date }>): MoonDay {
  const phase = moonPhase(noonOf(iso))
  const name = phaseNameOn(iso)
  let dayOfPhase = 1
  while (dayOfPhase < 8 && phaseNameOn(shiftISO(iso, -dayOfPhase)) === name) dayOfPhase++
  return { name, phase, illumination: moonIllumination(phase), dayOfPhase, isStart: dayOfPhase === 1, exact: exactByDay?.get(iso) ?? null }
}

/** Texto do aviso ao passar o mouse sobre a Lua de um dia. */
export function moonDayLabel(d: MoonDay, formatTime: (at: Date) => string): string {
  const oneDay = d.name === 'Lua nova' || d.name === 'Lua cheia'
  const first = oneDay ? d.name : d.isStart ? `1º dia: ${d.name}` : `${d.name} · ${d.dayOfPhase}º dia`
  const exact = d.exact ? ` · ${d.exact.name} ${d.exact.name.startsWith('Lua') ? 'exata' : 'exato'} às ${formatTime(d.exact.at)}` : ''
  return `${first}${exact} · ${d.illumination}% iluminada`
}

/** Dias (AAAA-MM-DD) em que começa cada uma das 8 fases, entre duas datas. */
export function phaseStartsBetween(startISO: string, endISO: string): { date: string; name: MoonPhaseName }[] {
  const out: { date: string; name: MoonPhaseName }[] = []
  let prev = phaseNameOn(shiftISO(startISO, -1))
  for (let iso = startISO; iso <= endISO; iso = shiftISO(iso, 1)) {
    const name = phaseNameOn(iso)
    if (name !== prev) out.push({ date: iso, name })
    prev = name
  }
  return out
}

/* ---------- Signo da Lua (zodíaco tropical) ---------- */
export const ZODIAC: { name: string; symbol: string }[] = [
  { name: 'Áries', symbol: '♈' }, { name: 'Touro', symbol: '♉' }, { name: 'Gêmeos', symbol: '♊' }, { name: 'Câncer', symbol: '♋' },
  { name: 'Leão', symbol: '♌' }, { name: 'Virgem', symbol: '♍' }, { name: 'Libra', symbol: '♎' }, { name: 'Escorpião', symbol: '♏' },
  { name: 'Sagitário', symbol: '♐' }, { name: 'Capricórnio', symbol: '♑' }, { name: 'Aquário', symbol: '♒' }, { name: 'Peixes', symbol: '♓' },
]
/** Longitude eclíptica da Lua em graus, no equinócio da data (zodíaco tropical). */
export function moonLongitude(date: Date): number {
  return EclipticGeoMoon(date).lon
}

/** Em que signo a Lua está neste momento. */
export const moonSign = (date: Date = new Date()) => ZODIAC[Math.floor(moonLongitude(date) / 30) % 12]!
