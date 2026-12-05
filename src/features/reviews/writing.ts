import { usePreference } from '../prefs/usePreference'

/** Os 3 jeitos de escrever (avaliações e diário dos hobbies). Fica salvo; dá para trocar a qualquer momento. */
export const WRITING_STYLES = [
  { value: 'diario', label: 'Folha de diário' },
  { value: 'conversa', label: 'Conversa' },
  { value: 'cartao', label: 'Cartão com etiqueta' },
] as const
export type WritingStyle = (typeof WRITING_STYLES)[number]['value']

/** Nas avaliações não tem a Folha de diário (só no diário dos hobbies). */
export const REVIEW_STYLES = WRITING_STYLES.filter((w) => w.value !== 'diario')

/** O jeito de escrever salvo. Com `reviews`, a Folha de diário vira Conversa. */
export function useWritingStyle(reviews = false): [WritingStyle, (s: WritingStyle) => void] {
  const { value, save } = usePreference<{ style: WritingStyle }>('writing', { style: reviews ? 'conversa' : 'diario' })
  const saved = WRITING_STYLES.some((w) => w.value === value.style) ? value.style : 'diario'
  const style = reviews && saved === 'diario' ? 'conversa' : saved
  return [style, (s) => save({ style: s })]
}
