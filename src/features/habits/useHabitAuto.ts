import { useMemo } from 'react'
import { usePreference } from '../prefs/usePreference'

/** Que hábito se marca sozinho com o quê. Desde 01/01 cada hábito pode ter várias ligações; a escolha única de antes continua valendo. */
export function useHabitAuto() {
  const old = usePreference<{ map: Record<string, string> }>('habitos-automaticos', { map: {} })
  const now = usePreference<{ de: Record<string, string[]> }>('habitos-vinculos', { de: {} })
  const map = old.value.map
  const de = now.value.de
  const links = useMemo(() => ({ ...Object.fromEntries(Object.entries(map).map(([id, k]) => [id, [k]])), ...de }) as Record<string, string[]>, [map, de])
  return { links, set: (habitId: string, keys: string[]) => now.save({ de: { ...de, [habitId]: keys } }), ready: old.ready && now.ready }
}
