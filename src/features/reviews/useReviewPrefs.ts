import type { ReviewGroup } from '@/domain/review-questions'
import { usePreference } from '../prefs/usePreference'

export type CustomQuestion = { step: string; label: string }
type ReviewPrefs = { hidden: Partial<Record<ReviewGroup, string[]>>; custom: Partial<Record<ReviewGroup, CustomQuestion[]>> }

/** Perguntas escondidas e perguntas próprias, por tipo (filme, série, livro, lugar). Valem para todas as avaliações daquele tipo. */
export function useReviewPrefs(group: ReviewGroup) {
  const { value, save } = usePreference<ReviewPrefs>('reviews', { hidden: {}, custom: {} })
  const hidden = value.hidden?.[group] ?? []
  const custom = value.custom?.[group] ?? []
  return {
    hidden,
    custom,
    hide: (id: string) => save({ hidden: { ...value.hidden, [group]: [...new Set([...hidden, id])] } }),
    unhide: (ids: string[]) => save({ hidden: { ...value.hidden, [group]: hidden.filter((x) => !ids.includes(x)) } }),
    addCustom: (q: CustomQuestion) => save({ custom: { ...value.custom, [group]: [...custom.filter((c) => c.label !== q.label), q] } }),
    removeCustom: (label: string) => save({ custom: { ...value.custom, [group]: custom.filter((c) => c.label !== label) } }),
  }
}
