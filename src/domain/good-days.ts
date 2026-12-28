import type { DayMark } from './day-marks'
import { MARKS } from './day-marks'
import type { Habit, HabitLog } from './entities'

/** As emoções da lista do Diário que contam como dia bom e como dia difícil; as que ela criou ficam de fora, porque só ela sabe. */
const GOOD = new Set(['Alegria', 'Calma', 'Tranquilidade', 'Entusiasmo', 'Gratidão', 'Esperança', 'Alívio'])
const HARD = new Set(['Tristeza', 'Ansiedade', 'Medo', 'Raiva', 'Frustração', 'Solidão', 'Insegurança', 'Culpa', 'Vergonha', 'Confusão', 'Cansaço'])
export interface GoodMatch { key: string; label: string; withDays: number; withGood: number; withoutDays: number; withoutGood: number }

/**
 * O que combina com os dias bons (28/12): de cada coisa do dia (treino, leitura, um hábito…), em quantos % dos dias com ela a emoção
 * mais forte foi boa, e em quantos % dos dias sem ela. Só entra com pelo menos `min` dias de cada lado. É só conta, sem dizer causa.
 */
export function goodDays(best: Map<string, { emotion: string }>, marksOn: (iso: string) => DayMark[], habits: Habit[], logs: HabitLog[], from: string, to: string, min = 5): GoodMatch[] {
  const days = [...best].filter(([d, b]) => d >= from && d <= to && (GOOD.has(b.emotion) || HARD.has(b.emotion))).map(([d, b]) => ({ d, good: GOOD.has(b.emotion) }))
  if (days.length < min * 2) return []
  const has = new Map<string, { label: string; days: Set<string> }>()
  const put = (key: string, label: string, d: string) => {
    const x = has.get(key) ?? { label, days: new Set<string>() }
    x.days.add(d)
    has.set(key, x)
  }
  // o próprio registro do diário não conta: é nele que a emoção foi escrita
  for (const { d } of days) for (const m of marksOn(d)) if (m.kind !== 'terapeutico' && m.kind !== 'diario') put(m.kind, MARKS[m.kind].label, d)
  for (const h of habits) if (!h.deletedAt && !h.archived) for (const l of logs) if (!l.deletedAt && l.done && l.habitId === h.id) put(`h:${h.id}`, h.name, l.date)
  const pct = (xs: { good: boolean }[]) => Math.round((xs.filter((x) => x.good).length / xs.length) * 100)
  const out: GoodMatch[] = []
  for (const [key, x] of has) {
    const yes = days.filter((d) => x.days.has(d.d))
    const no = days.filter((d) => !x.days.has(d.d))
    if (yes.length < min || no.length < min) continue
    const m = { key, label: x.label, withDays: yes.length, withGood: pct(yes), withoutDays: no.length, withoutGood: pct(no) }
    if (m.withGood > m.withoutGood) out.push(m)
  }
  return out.sort((a, b) => b.withGood - b.withoutGood - (a.withGood - a.withoutGood))
}
