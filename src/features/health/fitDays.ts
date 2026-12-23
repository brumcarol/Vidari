import { useUpdate } from '@/data/hooks'
import type { FitSession } from '@/domain/entities'

/** Os dias da semana de um treino, num lugar só: Treinos, Rotina, Montar a rotina e Calendário leem daqui; o hábito ligado acompanha. */
export function useFitDays() {
  const update = useUpdate('fit_sessions')
  const habit = useUpdate('habits')
  return (s: Pick<FitSession, 'id' | 'habitId'>, days: number[]) => {
    const weekdays = [...new Set(days)].sort()
    update.mutate({ id: s.id, patch: { weekdays } })
    if (s.habitId) habit.mutate({ id: s.habitId, patch: { weekdays, frequency: weekdays.length ? 'semanal' : 'diario' } })
  }
}
