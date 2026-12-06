import { weekdayOfISO } from '@/lib/format'

/**
 * Folgas do Calendário (guardadas como preferência 'folga'):
 * dias fixos da semana (0 = domingo), datas marcadas à mão e datas tiradas de um dia fixo.
 * Na folga nada some: o dia só ganha a marca "Folga" no começo.
 */
export interface FolgaPrefs extends Record<string, unknown> {
  weekdays: number[]
  dates: string[]
  removed: string[]
}

export const FOLGA_FALLBACK: FolgaPrefs = { weekdays: [], dates: [], removed: [] }

export type FolgaKind = 'fixa' | 'marcada'

/** É folga nesse dia? 'fixa' = dia fixo da semana; 'marcada' = marcada à mão; null = não. */
export function folgaOn(p: FolgaPrefs, iso: string): FolgaKind | null {
  if (p.dates.includes(iso)) return 'marcada'
  if (p.weekdays.includes(weekdayOfISO(iso)) && !p.removed.includes(iso)) return 'fixa'
  return null
}

/** Liga ou desliga a folga de um dia, sem mexer nos dias fixos da semana. */
export function toggleFolga(p: FolgaPrefs, iso: string): Pick<FolgaPrefs, 'dates' | 'removed'> {
  const fixed = p.weekdays.includes(weekdayOfISO(iso))
  if (folgaOn(p, iso)) {
    return { dates: p.dates.filter((d) => d !== iso), removed: fixed ? [...p.removed.filter((d) => d !== iso), iso] : p.removed }
  }
  return fixed ? { dates: p.dates, removed: p.removed.filter((d) => d !== iso) } : { dates: [...p.dates, iso].sort(), removed: p.removed }
}

/** Liga ou desliga um dia fixo da semana. */
export const toggleFolgaWeekday = (p: FolgaPrefs, wd: number): Pick<FolgaPrefs, 'weekdays'> => ({
  weekdays: p.weekdays.includes(wd) ? p.weekdays.filter((d) => d !== wd) : [...p.weekdays, wd].sort(),
})
