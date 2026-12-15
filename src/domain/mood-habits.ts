import type { Habit, HabitLog, TherapyEntry } from './entities'
import { localDayOf } from '@/lib/format'

export type MoodByHabit = { habitId: string; name: string; withDays: number; withAvg: number; withoutDays: number; withoutAvg: number }

/**
 * Diário ↔ Hábitos (16/12, M5): para cada hábito, a intensidade média das emoções nos dias em que ela fez e nos dias em que não fez.
 * Só conta dias com registro emocional com intensidade (a maior do dia) entre `from` e `to`, e só mostra o hábito com
 * pelo menos `min` dias de cada lado. Não interpreta: só mostra os números dela.
 */
export function moodByHabit(entries: TherapyEntry[], habits: Habit[], logs: HabitLog[], from: string, to: string, min = 5): MoodByHabit[] {
  const dayMax = new Map<string, number>()
  for (const e of entries) {
    if (e.deletedAt || e.kind !== 'emocao') continue
    const i = Number(e.data?.intensity) || 0
    if (!i) continue
    const d = localDayOf(e.at)
    if (d < from || d > to) continue
    dayMax.set(d, Math.max(dayMax.get(d) ?? 0, i))
  }
  if (!dayMax.size) return []
  const out: MoodByHabit[] = []
  for (const h of habits) {
    if (h.deletedAt || h.archived) continue
    const done = new Set(logs.filter((l) => !l.deletedAt && l.habitId === h.id && l.done).map((l) => l.date))
    let ws = 0
    let wn = 0
    let os = 0
    let on = 0
    for (const [d, i] of dayMax) {
      if (done.has(d)) {
        ws += i
        wn++
      } else {
        os += i
        on++
      }
    }
    if (wn >= min && on >= min) out.push({ habitId: h.id, name: h.name, withDays: wn, withAvg: Math.round((ws / wn) * 10) / 10, withoutDays: on, withoutAvg: Math.round((os / on) * 10) / 10 })
  }
  return out.sort((a, b) => Math.abs(b.withAvg - b.withoutAvg) - Math.abs(a.withAvg - a.withoutAvg))
}
