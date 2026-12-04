/**
 * Fase da Lua calculada pela posição do Sol e da Lua (Meeus, Astronomical
 * Algorithms, cap. 47–48, termos principais). Precisão: cerca de 1% na
 * iluminação e poucos minutos nos horários das fases principais.
 */
import { LOCALE } from '@/config/locale'

export const SYNODIC_MONTH = 29.530588853
const RAD = Math.PI / 180

export type MoonPhaseName =
  | 'Lua nova'
  | 'Lua crescente'
  | 'Quarto crescente'
  | 'Crescente gibosa'
  | 'Lua cheia'
  | 'Minguante gibosa'
  | 'Quarto minguante'
  | 'Lua minguante'

const NAMES: MoonPhaseName[] = ['Lua nova', 'Lua crescente', 'Quarto crescente', 'Crescente gibosa', 'Lua cheia', 'Minguante gibosa', 'Quarto minguante', 'Lua minguante']

const norm = (deg: number) => ((deg % 360) + 360) % 360

/** Elongação da Lua em relação ao Sol, em graus (0 = nova, 90 = quarto crescente, 180 = cheia, 270 = quarto minguante). */
export function moonElongation(date: Date): number {
  const jd = date.getTime() / 86_400_000 + 2440587.5
  const T = (jd - 2451545) / 36525
  const D = norm(297.8501921 + 445267.1114034 * T)
  const M = norm(357.5291092 + 35999.0502909 * T)
  const Mp = norm(134.9633964 + 477198.8675055 * T)
  const i =
    180 -
    D -
    6.289 * Math.sin(Mp * RAD) +
    2.1 * Math.sin(M * RAD) -
    1.274 * Math.sin((2 * D - Mp) * RAD) -
    0.658 * Math.sin(2 * D * RAD) -
    0.214 * Math.sin(2 * Mp * RAD) -
    0.11 * Math.sin(D * RAD)
  return norm(180 - i)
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
  const diff = (d: Date) => ((moonElongation(d) - angle + 540) % 360) - 180 // −180..180
  const step = 6 * 3_600_000
  let a = from.getTime()
  let fa = diff(new Date(a))
  for (let k = 0; k < 4 * 32; k++) {
    const b = a + step
    const fb = diff(new Date(b))
    // cruza de negativo para positivo (sem o salto de +180 para −180)
    if (fa < 0 && fb >= 0 && fb - fa < 90) {
      let lo = a
      let hi = b
      for (let j = 0; j < 30; j++) {
        const mid = (lo + hi) / 2
        if (diff(new Date(mid)) < 0) lo = mid
        else hi = mid
      }
      return new Date(hi)
    }
    a = b
    fa = fb
  }
  throw new Error('fase não encontrada')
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
  const name = moonPhaseName(phase)
  return { phase, name, illumination: moonIllumination(phase), ageDays: phase * SYNODIC_MONTH, waxing: phase < 0.5, description: DESCRIPTIONS[name] }
}

export const southernHemisphere = LOCALE.southernHemisphere

/** Meio-dia (horário de Brasília) de uma data AAAA-MM-DD: referência para a fase "do dia". */
const noonOf = (iso: string) => new Date(iso + 'T12:00:00-03:00')
const shiftISO = (iso: string, days: number) => {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number]
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10)
}

/** Nome da fase da Lua de um dia (ao meio-dia de Brasília). */
export const phaseNameOn = (iso: string): MoonPhaseName => moonPhaseName(moonPhase(noonOf(iso)))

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
  const name = moonPhaseName(phase)
  let dayOfPhase = 1
  while (dayOfPhase < 8 && phaseNameOn(shiftISO(iso, -dayOfPhase)) === name) dayOfPhase++
  return { name, phase, illumination: moonIllumination(phase), dayOfPhase, isStart: dayOfPhase === 1, exact: exactByDay?.get(iso) ?? null }
}

/** Texto do aviso ao passar o mouse sobre a Lua de um dia. */
export function moonDayLabel(d: MoonDay, formatTime: (at: Date) => string): string {
  const first = d.isStart ? `1º dia: ${d.name}` : `${d.name} · ${d.dayOfPhase}º dia`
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
const rad = (deg: number) => (deg * Math.PI) / 180

/** Longitude eclíptica da Lua em graus (fórmula curta de Meeus, erro de ~0,5°). */
export function moonLongitude(date: Date): number {
  const d = date.getTime() / 86_400_000 + 2440587.5 - 2451545.0
  const L = 218.316 + 13.176396 * d
  const M = rad(134.963 + 13.064993 * d)
  const D = rad(297.85 + 12.190749 * d)
  const Ms = rad(357.529 + 0.98560028 * d)
  const F = rad(93.272 + 13.22935 * d)
  const lon =
    L + 6.289 * Math.sin(M) - 1.274 * Math.sin(M - 2 * D) + 0.658 * Math.sin(2 * D) - 0.186 * Math.sin(Ms) - 0.059 * Math.sin(2 * M - 2 * D) - 0.057 * Math.sin(M - 2 * D + Ms) + 0.053 * Math.sin(M + 2 * D) + 0.046 * Math.sin(2 * D - Ms) + 0.041 * Math.sin(M - Ms) - 0.035 * Math.sin(D) - 0.031 * Math.sin(M + Ms) - 0.015 * Math.sin(2 * F - 2 * D) + 0.011 * Math.sin(M - 4 * D)
  return ((lon % 360) + 360) % 360
}

/** Em que signo a Lua está neste momento. */
export const moonSign = (date: Date = new Date()) => ZODIAC[Math.floor(moonLongitude(date) / 30) % 12]!
