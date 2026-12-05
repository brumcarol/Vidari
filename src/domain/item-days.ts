import { calendarItemsOn, type CalendarData, type CalendarItemKind } from './calendar'
import { addDaysISO } from '@/lib/format'

export type DayState = 'done' | 'missed' | 'off' | 'future'
export type ItemDay = { date: string; state: DayState }

/** Como foi cada dia de uma coisa do Calendário: feita, não feita (era dia dela), não era dia dela ou ainda vai chegar. */
export function itemDays(data: CalendarData, kind: CalendarItemKind, id: string, from: string, to: string, today: string): ItemDay[] {
  const out: ItemDay[] = []
  for (let d = from; d <= to; d = addDaysISO(d, 1)) {
    const it = calendarItemsOn(data, d, null).find((i) => i.kind === kind && i.id === id)
    out.push({ date: d, state: !it ? 'off' : it.done ? 'done' : d > today ? 'future' : 'missed' })
  }
  return out
}

/** Sequência: dias seguidos feitos (contando só os dias que eram dela); hoje ainda não feito não quebra. */
export function streakOf(days: ItemDay[], today: string): number {
  let n = 0
  for (let i = days.length - 1; i >= 0; i--) {
    const d = days[i]!
    if (d.state === 'off' || d.state === 'future') continue
    if (d.state === 'done') n++
    else if (d.date === today) continue
    else break
  }
  return n
}

/** Vezes feitas no mês de `today` e quanto dos dias dela (até hoje) foram feitos. */
export function monthStats(days: ItemDay[], today: string) {
  const month = today.slice(0, 7)
  const inMonth = days.filter((d) => d.date.startsWith(month) && d.date <= today)
  const done = inMonth.filter((d) => d.state === 'done').length
  const due = inMonth.filter((d) => d.state === 'done' || d.state === 'missed').length
  return { done, pct: due ? Math.round((done / due) * 100) : 0 }
}

/** Dias antes de a coisa existir não contam como “não feito”. */
export function sinceCreated(days: ItemDay[], createdAt: string | null | undefined): ItemDay[] {
  const from = createdAt?.slice(0, 10)
  if (!from) return days
  return days.map((d) => (d.date < from && d.state === 'missed' ? { ...d, state: 'off' } : d))
}
