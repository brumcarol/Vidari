import { useCallback, useMemo } from 'react'
import { FOLGA_FALLBACK, folgaOn, toggleFolga, type FolgaPrefs } from '@/domain/folga'
import { usePreference } from '../prefs/usePreference'

/** Folgas guardadas na preferência 'folga'. */
export function useFolga() {
  const { value, save } = usePreference<FolgaPrefs>('folga', FOLGA_FALLBACK)
  const prefs = useMemo<FolgaPrefs>(() => ({ dates: Array.isArray(value.dates) ? value.dates : [] }), [value.dates])
  const on = useCallback((iso: string) => folgaOn(prefs, iso), [prefs])
  return { prefs, on, toggleDay: (iso: string) => save(toggleFolga(prefs, iso)) }
}
