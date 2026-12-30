import type { CalendarEvent, FinExpense, TherapyEntry } from './entities'
import { fold } from '@/lib/search'

/** “O de sempre” (28/12): o que ela mais registra vem primeiro nas janelas. */
export function usualExpenses(list: FinExpense[], max = 5) {
  const cats = new Map<string, number>()
  const by = new Map<string, { n: number; last: FinExpense }>()
  for (const e of list) {
    if (e.deletedAt || (e.parcel ?? 1) > 1) continue
    if (e.category) cats.set(e.category, (cats.get(e.category) ?? 0) + 1)
    const k = fold(e.description.trim())
    const cur = by.get(k)
    by.set(k, { n: (cur?.n ?? 0) + 1, last: cur && cur.last.date > e.date ? cur.last : e })
  }
  const top = [...by.values()].filter((x) => x.n > 1).sort((a, b) => b.n - a.n).slice(0, max).map((x) => ({ description: x.last.description, category: x.last.category ?? null, paymentMethod: x.last.paymentMethod ?? null }))
  return { cats, top }
}
export function usedEmotions(list: TherapyEntry[]): Map<string, number> {
  const out = new Map<string, number>()
  for (const e of list) if (!e.deletedAt && e.kind === 'emocao' && Array.isArray(e.data?.emotions)) for (const x of e.data.emotions as unknown[]) if (typeof x === 'string') out.set(x, (out.get(x) ?? 0) + 1)
  return out
}
/** Compromissos que ela já marcou mais de uma vez à mão (os que repetem sozinhos não entram). */
export function usualEvents(list: CalendarEvent[], max = 5): CalendarEvent[] {
  const by = new Map<string, CalendarEvent[]>()
  for (const e of list) if (!e.deletedAt && !e.recurrence && e.title.trim()) by.set(fold(e.title.trim()), [...(by.get(fold(e.title.trim())) ?? []), e])
  return [...by.values()].filter((x) => x.length > 1).sort((a, b) => b.length - a.length).slice(0, max).map((x) => x.sort((a, b) => b.date.localeCompare(a.date))[0]!)
}
