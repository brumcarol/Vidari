import { usePreference } from '../prefs/usePreference'

/**
 * Mostrar ou esconder as atrasadas (28/12, pedido dela), em todos os lugares de rotina. A escolha fica guardada por lugar
 * (preferência `atrasadas`). Na página inicial começam escondidas; nas páginas de rotina, à mostra.
 */
export function useLateShown(place: string, start = true): [boolean, (v: boolean) => void] {
  const pref = usePreference<Record<string, boolean>>('atrasadas', {})
  return [pref.value[place] ?? start, (v) => pref.save({ [place]: v })]
}

/** O que já passou e ficou sem fazer (numa semana ou num mês). */
export const isPastUndone = (iso: string, done: boolean, today: string) => iso < today && !done

/** O botão aparece sempre, mesmo sem nada atrasado, para a escolha ficar pronta. */
export function LateToggle({ count, shown, onChange, word = 'atrasadas' }: { count: number; shown: boolean; onChange: (v: boolean) => void; word?: string }) {
  return (
    <button type="button" className="late-toggle" aria-pressed={shown} onClick={() => onChange(!shown)}>
      {shown ? `Esconder ${word}` : `Mostrar ${word}`} {count > 0 && <b>{count}</b>}
    </button>
  )
}
