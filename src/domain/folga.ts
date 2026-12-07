/**
 * Folgas do Calendário (guardadas como preferência 'folga'): ela marca, em cada mês, quais dias são folga.
 * Não há mais dias fixos da semana (pedido de 07/12); os campos antigos `weekdays`/`removed` são ignorados.
 * Na folga nada some: o dia só ganha a xícara no começo.
 */
export interface FolgaPrefs extends Record<string, unknown> {
  dates: string[]
}

export const FOLGA_FALLBACK: FolgaPrefs = { dates: [] }

/** É folga nesse dia? */
export const folgaOn = (p: FolgaPrefs, iso: string): boolean => p.dates.includes(iso)

/** Marca ou desmarca a folga de um dia. */
export const toggleFolga = (p: FolgaPrefs, iso: string): Pick<FolgaPrefs, 'dates'> => ({
  dates: p.dates.includes(iso) ? p.dates.filter((d) => d !== iso) : [...p.dates, iso].sort(),
})

/** Folgas de um mês ('2026-12'). */
export const folgasInMonth = (p: FolgaPrefs, ym: string): string[] => p.dates.filter((d) => d.startsWith(ym))

/** Os dias de um mês ('2026-12') e o dia da semana do dia 1 (0 = domingo). */
export function monthGrid(ym: string): { days: string[]; firstWeekday: number } {
  const [y, m] = ym.split('-').map(Number) as [number, number]
  const n = new Date(Date.UTC(y, m, 0)).getUTCDate()
  const days = Array.from({ length: n }, (_, i) => `${ym}-${String(i + 1).padStart(2, '0')}`)
  return { days, firstWeekday: new Date(Date.UTC(y, m - 1, 1)).getUTCDay() }
}

/** Mês vizinho: shiftMonth('2026-12', 1) = '2027-01'. */
export function shiftMonth(ym: string, delta: number): string {
  const [y, m] = ym.split('-').map(Number) as [number, number]
  const d = new Date(Date.UTC(y, m - 1 + delta, 1))
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
}
