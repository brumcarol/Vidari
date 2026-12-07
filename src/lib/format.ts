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
export const formatTime = (d: Date) => timeFmt.format(d)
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

/** "2026-12-03" → "03/12" */
export const dayMonth = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`

const WEEKDAY_SHORT = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
/** "03/12"; com o ano ("14/01/2027") quando não é o ano de hoje. */
export const dateShort = (iso: string, today: string = todayISO()) => (iso.slice(0, 4) === today.slice(0, 4) ? dayMonth(iso) : `${dayMonth(iso)}/${iso.slice(0, 4)}`)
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
