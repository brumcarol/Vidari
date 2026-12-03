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
const shortDateFmt = new Intl.DateTimeFormat(LOCALE.language, {
  day: '2-digit',
  month: 'short',
  timeZone: LOCALE.timeZone,
})

export const formatCurrency = (value: number) => currencyFmt.format(value)
export const formatTime = (d: Date) => timeFmt.format(d)
export const formatLongDate = (d: Date) => longDateFmt.format(d)
export const formatShortDate = (d: Date) => shortDateFmt.format(d).replace('.', '')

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

/** "2026-12-03" → "3/12" */
export const dayMonth = (iso: string) => `${Number(iso.slice(8))}/${Number(iso.slice(5, 7))}`
