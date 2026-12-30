import type { HealthMed, HealthMedLog } from './entities'
import { occurrenceId } from './finance'
import { addDaysISO, weekdayOfISO } from '@/lib/format'

/** Remédios (31/12): só o que ela escreveu. O app marca, conta a caixa e avisa; nunca sugere remédio nem dose. */
export interface Dose { med: HealthMed; time: string; taken: boolean; logId: string }
export const doseId = (medId: string, date: string, time: string) => occurrenceId(medId, `${date} ${time}`)
export const medOn = (m: HealthMed, date: string) => !m.archived && !m.deletedAt && m.startsOn <= date && (!m.endsOn || m.endsOn >= date) && (!m.weekdays.length || m.weekdays.includes(weekdayOfISO(date)))

/** As doses de um dia, em ordem de horário. */
export function dosesOn(meds: HealthMed[], logs: HealthMedLog[], date: string): Dose[] {
  const taken = new Set(logs.filter((l) => l.taken && !l.deletedAt).map((l) => l.id))
  return meds
    .filter((m) => medOn(m, date))
    .flatMap((med) => med.times.map((time) => ({ med, time, logId: doseId(med.id, date, time), taken: taken.has(doseId(med.id, date, time)) })))
    .sort((a, b) => a.time.localeCompare(b.time) || a.med.name.localeCompare(b.med.name))
}
/** Quanto resta na caixa: o que ela contou menos o que foi tomado depois. */
export function stockLeft(m: HealthMed, logs: HealthMedLog[]): number | null {
  if (m.stock == null) return null
  const from = m.stockAt ? Date.parse(m.stockAt) : 0
  const used = logs.filter((l) => l.medId === m.id && l.taken && !l.deletedAt && l.takenAt && Date.parse(l.takenAt) > from).length
  return Math.max(0, Math.round((m.stock - used * m.perDose) * 100) / 100)
}
/** Está acabando: dá para cinco dias ou menos. */
export function runningOut(m: HealthMed, left: number | null): boolean {
  if (left == null || !m.times.length) return false
  const perDay = (m.times.length * m.perDose * (m.weekdays.length || 7)) / 7
  return left / perDay <= 5
}
/** Os sete dias da semana de `date` (domingo a sábado): quantas doses e quantas tomadas. */
export function medWeek(meds: HealthMed[], logs: HealthMedLog[], date: string) {
  const sunday = addDaysISO(date, -weekdayOfISO(date))
  return Array.from({ length: 7 }, (_, i) => {
    const iso = addDaysISO(sunday, i)
    const list = dosesOn(meds, logs, iso)
    return { iso, total: list.length, taken: list.filter((d) => d.taken).length }
  })
}
