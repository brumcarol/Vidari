import { LOCALE } from '@/config/locale'

const currencyFmt = new Intl.NumberFormat(LOCALE.language, {
  style: 'currency',
  currency: LOCALE.currency,
})
const timeFmt = new Intl.DateTimeFormat(LOCALE.language, {
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: LOCALE.hourCycle,
  timeZone: LOCALE.timeZone,
})
const longDateFmt = new Intl.DateTimeFormat(LOCALE.language, {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  timeZone: LOCALE.timeZone,
})

export const formatCurrency = (value: number) => currencyFmt.format(value)
/**
 * Preferências de horário e data escolhidas em Sistema › Configurações (21/12): 12 ou 24 horas, o primeiro dia
 * da semana e o jeito de escrever a data. O idioma, o fuso (Brasília) e a moeda (Real) continuam fixos.
 * Ficam numa cópia no navegador (para a primeira tela já sair certa) e na preferência `regiao` (salva na conta).
 */
export type RegionPrefs = { hour12: boolean; weekStart: 0 | 1; dateStyle: 'numero' | 'texto' }
export const DEFAULT_REGION: RegionPrefs = { hour12: false, weekStart: 0, dateStyle: 'numero' }
const REGION_LS = 'vidari:regiao'
const cleanRegion = (v: Partial<RegionPrefs> | null | undefined): RegionPrefs => ({
  hour12: v?.hour12 === true,
  weekStart: v?.weekStart === 1 ? 1 : 0,
  dateStyle: v?.dateStyle === 'texto' ? 'texto' : 'numero',
})
let region: RegionPrefs = (() => {
  try {
    return cleanRegion(JSON.parse(globalThis.localStorage?.getItem(REGION_LS) ?? 'null') as Partial<RegionPrefs> | null)
  } catch {
    return DEFAULT_REGION
  }
})()
export const regionPrefs = () => region
/** Troca as preferências (devolve true se mudou alguma coisa). */
export function setRegionPrefs(v: Partial<RegionPrefs>): boolean {
  const next = cleanRegion(v)
  if (next.hour12 === region.hour12 && next.weekStart === region.weekStart && next.dateStyle === region.dateStyle) return false
  region = next
  try {
    globalThis.localStorage?.setItem(REGION_LS, JSON.stringify(next))
  } catch {
    /* sem armazenamento: vale só nesta aba */
  }
  return true
}

/** "08:30" → "08:30" (24 h) ou "8:30 am" (12 h). Aceita "HH:MM" ou "HH:MM:SS". */
export function formatHM(hhmm: string | null | undefined): string {
  if (!hhmm) return ''
  const m = /^(\d{1,2}):(\d{2})/.exec(hhmm)
  if (!m) return hhmm
  const h = Number(m[1])
  if (!region.hour12) return `${String(h).padStart(2, '0')}:${m[2]}`
  return `${h % 12 || 12}:${m[2]} ${h < 12 ? 'am' : 'pm'}`
}
export const formatTime = (d: Date) => formatHM(timeFmt.format(d))

/** Quantos dias antes do começo da semana está a data (0 = é o primeiro dia da semana escolhido). */
export const weekLead = (iso: string) => (weekdayOfISO(iso) - region.weekStart + 7) % 7
/** O primeiro dia da semana (domingo ou segunda, como escolhido) da semana de uma data. */
export const startOfWeekISO = (iso: string) => addDaysISO(iso, -weekLead(iso))
/** Os dias da semana na ordem de exibição: [0..6] ou [1..6, 0]. */
export const weekOrder = () => (region.weekStart === 1 ? [1, 2, 3, 4, 5, 6, 0] : [0, 1, 2, 3, 4, 5, 6])
/** Uma lista de 7 nomes (de domingo a sábado) na ordem de exibição. */
export const inWeekOrder = <T,>(names: readonly T[]): T[] => weekOrder().map((i) => names[i]!)
export const formatLongDate = (d: Date) => longDateFmt.format(d)
export const formatShortDate = (d: Date) => dateWithWeekday(toISODateInTZ(d))

/** Data de hoje (AAAA-MM-DD) no fuso de Brasília, independente do fuso do dispositivo. */
export function todayISO(now: Date = new Date()): string {
  return toISODateInTZ(now)
}

export function toISODateInTZ(d: Date): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: LOCALE.timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d)
  return parts // en-CA já gera AAAA-MM-DD
}

/** O dia (no fuso do app) de um carimbo de hora salvo em UTC, como createdAt. */
export const localDayOf = (stamp: string) => (stamp.length <= 10 ? stamp : toISODateInTZ(new Date(stamp)))

/** Soma dias a uma data ISO (AAAA-MM-DD) sem depender de fuso. */
export function addDaysISO(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number]
  const dt = new Date(Date.UTC(y, m - 1, d + days))
  return dt.toISOString().slice(0, 10)
}

/** O mesmo dia, meses antes ou depois (31 vira o último dia do mês mais curto). */
export function addMonthsISO(iso: string, n: number): string {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number]
  const last = new Date(Date.UTC(y, m + n, 0)).getUTCDate()
  return new Date(Date.UTC(y, m - 1 + n, Math.min(d, last))).toISOString().slice(0, 10)
}

/** Dia da semana (0 = domingo) de uma data ISO. */
export function weekdayOfISO(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number]
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay()
}

/** Hora (0–23) no horário de Brasília. */
export function hourInBrasilia(now: Date = new Date()): number {
  return Number(new Intl.DateTimeFormat('en-US', { hour: 'numeric', hourCycle: 'h23', timeZone: LOCALE.timeZone }).format(now))
}

export function greeting(now: Date = new Date()): string {
  const hour = hourInBrasilia(now)
  if (hour < 5) return 'Boa noite'
  if (hour < 12) return 'Bom dia'
  if (hour < 18) return 'Boa tarde'
  return 'Boa noite'
}

const MONTH_SHORT = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
/** "2026-12-03" → "03/12" (ou "3 dez", com a data por extenso) */
export const dayMonth = (iso: string) => (region.dateStyle === 'texto' ? `${Number(iso.slice(8, 10))} ${MONTH_SHORT[Number(iso.slice(5, 7)) - 1]}` : `${iso.slice(8, 10)}/${iso.slice(5, 7)}`)

const WEEKDAY_SHORT = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
/** "03/12"; com o ano ("14/01/2027") quando não é o ano de hoje. */
export const dateShort = (iso: string, today: string = todayISO()) =>
  iso.slice(0, 4) === today.slice(0, 4) ? dayMonth(iso) : `${dayMonth(iso)}${region.dateStyle === 'texto' ? ' ' : '/'}${iso.slice(0, 4)}`
/** "qui 03/12" (e o ano quando não é o de hoje). */
export const dateWithWeekday = (iso: string, today: string = todayISO()) => `${WEEKDAY_SHORT[weekdayOfISO(iso)]} ${dateShort(iso, today)}`
/** Perto de hoje, em palavras: hoje, amanhã, ontem, em 3 dias, há 2 dias (até 6 dias); longe, null. */
export function relativeDay(iso: string, today: string = todayISO()): string | null {
  const n = Math.round((Date.parse(iso + 'T12:00:00Z') - Date.parse(today + 'T12:00:00Z')) / 86400000)
  if (n === 0) return 'hoje'
  if (n === 1) return 'amanhã'
  if (n === -1) return 'ontem'
  if (n > 1 && n <= 6) return `em ${n} dias`
  if (n < -1 && n >= -6) return `há ${-n} dias`
  return null
}
/** "sex 11/12 · em 6 dias" (o "em… dias" só perto de hoje). */
export const dateFriendly = (iso: string, today: string = todayISO()) => {
  const r = relativeDay(iso, today)
  return r ? `${dateWithWeekday(iso, today)} · ${r}` : dateWithWeekday(iso, today)
}
