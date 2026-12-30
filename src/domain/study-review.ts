import type { StudyTopic } from './entities'
import { addDaysISO } from '@/lib/format'

/** Quando revisar o que já foi estudado (31/12): uma semana, um mês e três meses. Depois disso, não volta mais. */
export const REVIEW_DAYS = [7, 30, 90]
type T = Pick<StudyTopic, 'info' | 'reviewed' | 'studied' | 'status' | 'completedOn' | 'updatedAt'>
const roundOf = (t: T) => Math.max(0, Number(t.info.revisoes) || 0)
export function nextReview(t: T, today: string): Record<string, string> {
  const n = roundOf(t) + 1, days = REVIEW_DAYS[n]
  return { revisoes: String(n), revisarEm: days ? addDaysISO(today, days) : '' }
}
/** A próxima revisão, quando ela existe e está a no máximo uma semana. Quem já estava revisado antes das datas continua fora. */
export function reviewOf<X extends T>(t: X, today: string): { t: X; due: string; round: number } | null {
  if (!(t.studied || t.status === 'concluido' || t.status === 'revisado')) return null
  const round = roundOf(t), date = t.info.revisarEm
  if (!date && (round || t.reviewed || t.status === 'revisado')) return null
  const due = date || addDaysISO((t.completedOn ?? t.updatedAt).slice(0, 10), REVIEW_DAYS[0]!)
  return due <= addDaysISO(today, 7) ? { t, due, round } : null
}
