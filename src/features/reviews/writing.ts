import { usePreference } from '../prefs/usePreference'

/** Os 3 jeitos de escrever (avaliações e diário dos hobbies). Fica salvo; dá para trocar a qualquer momento. */
export const WRITING_STYLES = [
  { value: 'diario', label: 'Folha de diário' },
  { value: 'conversa', label: 'Conversa' },
  { value: 'cartao', label: 'Cartão com etiqueta' },
] as const
export type WritingStyle = (typeof WRITING_STYLES)[number]['value']

export function useWritingStyle(): [WritingStyle, (s: WritingStyle) => void] {
  const { value, save } = usePreference<{ style: WritingStyle }>('writing', { style: 'diario' })
  const style = WRITING_STYLES.some((w) => w.value === value.style) ? value.style : 'diario'
  return [style, (s) => save({ style: s })]
}
