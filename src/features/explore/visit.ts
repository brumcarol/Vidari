import type { CalendarEvent } from '@/domain/entities'
import { weekdayOfISO, formatHM } from '@/lib/format'

const WD = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
const dm = (iso: string) => `${iso.slice(8)}/${iso.slice(5, 7)}`
/** "sáb, 13/12 às 14:00" */
export const visitLabel = (e: Pick<CalendarEvent, 'date' | 'startTime'>) => `${WD[weekdayOfISO(e.date)]}, ${dm(e.date)}${e.startTime ? ` às ${formatHM(e.startTime)}` : ''}`
export const shortDate = dm
