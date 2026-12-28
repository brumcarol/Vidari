import type { AutoKind } from '@/domain/habit-auto'
import { usePreference } from '../prefs/usePreference'

/** Que hábito se marca sozinho com o quê (28/12). Fica nas preferências, por hábito. */
export function useHabitAuto() {
  const { value, save, loading } = usePreference<{ map: Record<string, AutoKind> }>('habitos-automaticos', { map: {} })
  const set = (habitId: string, kind: AutoKind | null) => {
    const rest = { ...value.map }
    delete rest[habitId]
    save({ map: kind ? { ...rest, [habitId]: kind } : rest })
  }
  return { map: value.map, set, loading }
}
