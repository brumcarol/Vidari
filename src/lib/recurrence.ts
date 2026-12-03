/**
 * Recorrência de compromissos (subconjunto de RRULE, RFC 5545):
 *   FREQ=DAILY | WEEKLY | MONTHLY | YEARLY
 *   INTERVAL=n            (a cada n dias/semanas/meses/anos; padrão 1)
 *   BYDAY=SU,MO,…         (semanal: dias da semana; padrão = dia da data inicial)
 *   BYMONTHDAY=n          (mensal: dia do mês; padrão = dia da data inicial)
 *   UNTIL=AAAAMMDD        (última data possível)
 * A data inicial é o campo `date` do compromisso.
 */
import { weekdayOfISO } from './format'

const DAY_CODES = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA']

export interface Rule {
  freq: 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY'
  interval: number
  byDay: number[] | null
  byMonthDay: number | null
  until: string | null
}

export function parseRule(rrule: string | null | undefined): Rule | null {
  if (!rrule) return null
  const parts = Object.fromEntries(
    rrule
      .replace(/^RRULE:/i, '')
      .split(';')
      .map((p) => p.split('=') as [string, string])
      .map(([k, v]) => [k?.toUpperCase(), v?.toUpperCase()]),
  ) as Record<string, string | undefined>
  const freq = parts.FREQ as Rule['freq'] | undefined
  if (!freq || !['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY'].includes(freq)) return null
  const until = parts.UNTIL?.match(/^(\d{4})(\d{2})(\d{2})/)
  return {
    freq,
    interval: Math.max(1, Number(parts.INTERVAL) || 1),
    byDay: parts.BYDAY
      ? parts.BYDAY.split(',')
          .map((d) => DAY_CODES.indexOf(d.slice(-2)))
          .filter((d) => d >= 0)
      : null,
    byMonthDay: parts.BYMONTHDAY ? Number(parts.BYMONTHDAY) || null : null,
    until: until ? `${until[1]}-${until[2]}-${until[3]}` : null,
  }
}

const daysBetween = (a: string, b: string) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86_400_000)
const ymd = (iso: string) => iso.split('-').map(Number) as [number, number, number]

/** O compromisso acontece nesta data? */
export function occursOn(item: { date: string; recurrence?: string | null; exdates?: string[] | null }, iso: string): boolean {
  // datas puladas ("excluir só este dia")
  if (item.exdates?.includes(iso)) return false
  if (iso === item.date) return true
  const rule = parseRule(item.recurrence)
  if (!rule || iso < item.date || (rule.until && iso > rule.until)) return false
  const [sy, sm, sd] = ymd(item.date)
  const [y, m, d] = ymd(iso)
  switch (rule.freq) {
    case 'DAILY':
      return daysBetween(item.date, iso) % rule.interval === 0
    case 'WEEKLY': {
      const days = rule.byDay ?? [weekdayOfISO(item.date)]
      if (!days.includes(weekdayOfISO(iso))) return false
      // semanas contadas a partir do domingo da semana inicial
      const startSunday = daysBetween('1970-01-04', item.date) - weekdayOfISO(item.date)
      const week = Math.floor((daysBetween('1970-01-04', iso) - startSunday) / 7)
      return week % rule.interval === 0
    }
    case 'MONTHLY': {
      const months = (y - sy) * 12 + (m - sm)
      return months % rule.interval === 0 && d === (rule.byMonthDay ?? sd)
    }
    case 'YEARLY':
      return (y - sy) % rule.interval === 0 && m === sm && d === sd
  }
}

/** Descrição curta em português, para exibir junto ao compromisso. */
export function describeRule(rrule: string | null | undefined): string | null {
  const r = parseRule(rrule)
  if (!r) return null
  const every = (one: string, many: string) => (r.interval === 1 ? one : `a cada ${r.interval} ${many}`)
  switch (r.freq) {
    case 'DAILY':
      return every('todo dia', 'dias')
    case 'WEEKLY':
      return every('semanal', 'semanas')
    case 'MONTHLY':
      return every('mensal', 'meses')
    case 'YEARLY':
      return every('anual', 'anos')
  }
}
