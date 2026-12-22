import { LOCALE } from '@/config/locale'
import type { Task } from '@/domain/entities'
import { addDaysISO, dateShort } from '@/lib/format'
import { capturedOn } from './inbox'

const timeFmt = new Intl.DateTimeFormat(LOCALE.language, { hour: '2-digit', minute: '2-digit', hourCycle: LOCALE.hourCycle, timeZone: LOCALE.timeZone })
export const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000)

/** “Registrado hoje às 10:32” */
export function capturedLabel(t: Task, today: string) {
  const day = capturedOn(t)
  const time = timeFmt.format(new Date(t.createdAt))
  if (day === today) return `Registrado hoje às ${time}`
  if (day === addDaysISO(today, -1)) return `Registrado ontem às ${time}`
  return `Registrado em ${dateShort(day)} às ${time}`
}
