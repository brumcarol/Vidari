import { LOCALE } from '@/config/locale'
import { addDaysISO } from '@/lib/format'
import { monthEndOf, monthStartOf, weekStartOf } from './habits'

/** O pedaço de tempo da Evolução dos Hábitos. */
export type PeriodUnit = 'dia' | 'semana' | 'mes' | 'ano'
export const PERIOD_UNITS: { value: PeriodUnit; label: string }[] = [
  { value: 'dia', label: 'Dia' },
  { value: 'semana', label: 'Semana' },
  { value: 'mes', label: 'Mês' },
  { value: 'ano', label: 'Ano' },
]

export interface PeriodRange {
  from: string
  to: string
}

/** O dia, a semana, o mês ou o ano que contém `iso`. */
export function rangeOf(unit: PeriodUnit, iso: string): PeriodRange {
  if (unit === 'dia') return { from: iso, to: iso }
  if (unit === 'semana') return { from: weekStartOf(iso), to: addDaysISO(weekStartOf(iso), 6) }
  if (unit === 'mes') return { from: monthStartOf(iso), to: monthEndOf(iso) }
  return { from: `${iso.slice(0, 4)}-01-01`, to: `${iso.slice(0, 4)}-12-31` }
}

/** Anda `delta` períodos para frente (+) ou para trás (−) a partir de `iso`; devolve o começo do período. */
export function shiftPeriod(unit: PeriodUnit, iso: string, delta: number): string {
  const r = rangeOf(unit, iso)
  if (unit === 'dia') return addDaysISO(iso, delta)
  if (unit === 'semana') return addDaysISO(r.from, 7 * delta)
  const [y, m] = r.from.split('-').map(Number) as [number, number]
  if (unit === 'mes') return new Date(Date.UTC(y, m - 1 + delta, 1)).toISOString().slice(0, 10)
  return `${String(y + delta).padStart(4, '0')}-01-01`
}

const dayFmt = new Intl.DateTimeFormat(LOCALE.language, { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })
const dmFmt = new Intl.DateTimeFormat(LOCALE.language, { day: 'numeric', month: 'short', timeZone: 'UTC' })
const monthFmt = new Intl.DateTimeFormat(LOCALE.language, { month: 'long', year: 'numeric', timeZone: 'UTC' })
const at = (iso: string) => new Date(iso + 'T12:00:00Z')
const clean = (s: string) => s.replace(/\./g, '')

/** Nome do período: "sáb, 6 de dez", "30 nov – 6 dez", "Dezembro de 2026", "2026". */
export function periodLabel(unit: PeriodUnit, iso: string): string {
  const r = rangeOf(unit, iso)
  if (unit === 'dia') return clean(dayFmt.format(at(iso)))
  if (unit === 'semana') {
    const sameMonth = r.from.slice(0, 7) === r.to.slice(0, 7)
    return sameMonth ? `${Number(r.from.slice(8))} – ${clean(dmFmt.format(at(r.to)))}` : `${clean(dmFmt.format(at(r.from)))} – ${clean(dmFmt.format(at(r.to)))}`
  }
  if (unit === 'mes') {
    const s = monthFmt.format(at(r.from))
    return s.charAt(0).toUpperCase() + s.slice(1)
  }
  return r.from.slice(0, 4)
}

/** Como chamar o período de antes, quando o de agora é o atual: "ontem", "semana passada"… */
export const PREVIOUS_LABEL: Record<PeriodUnit, string> = { dia: 'o dia anterior', semana: 'a semana anterior', mes: 'o mês anterior', ano: 'o ano anterior' }
export const THIS_LABEL: Record<PeriodUnit, string> = { dia: 'este dia', semana: 'esta semana', mes: 'este mês', ano: 'este ano' }

/** A diferença entre dois números, escrita para ler: "+2 ▲", "−1 ▼" ou "=". */
export function deltaLabel(now: number, before: number): { text: string; dir: 'up' | 'down' | 'same' } {
  const d = now - before
  if (d === 0) return { text: '=', dir: 'same' }
  return d > 0 ? { text: `+${d} ▲`, dir: 'up' } : { text: `−${-d} ▼`, dir: 'down' }
}
