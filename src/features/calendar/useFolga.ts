import { useCallback } from 'react'
import { FOLGA_FALLBACK, folgaOn, toggleFolga, toggleFolgaWeekday, type FolgaPrefs } from '@/domain/folga'
import { usePreference } from '../prefs/usePreference'

/** Folgas guardadas na preferência 'folga'. */
export function useFolga() {
  const { value, save } = usePreference<FolgaPrefs>('folga', FOLGA_FALLBACK)
  const on = useCallback((iso: string) => folgaOn(value, iso), [value])
  return {
    prefs: value,
    on,
    toggleDay: (iso: string) => save(toggleFolga(value, iso)),
    toggleWeekday: (wd: number) => save(toggleFolgaWeekday(value, wd)),
  }
}
