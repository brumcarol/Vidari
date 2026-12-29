import { useCollection } from '@/data/hooks'
import { useRoutineForDay, useSpiritualForDay } from '@/domain/day'

/** Quantas práticas espirituais houve no dia: conexões registradas, práticas do Livro das Sombras realizadas, tiragens, celebrações vividas e atividades espirituais da rotina feitas. */
export function useSpiritualCount(iso: string): number {
  const { items: connections } = useSpiritualForDay(iso)
  const { items: routine } = useRoutineForDay(iso)
  const records = useCollection('spirit_records').data ?? []
  return records.filter((r) => !r.deletedAt && r.done && r.date === iso && (r.kind === 'realizacao' || r.kind === 'ano' || r.kind === 'tiragem')).length + connections.filter((c) => !c.deletedAt).length + routine.filter((r) => r.block.spiritual && !!r.log?.done).length
}
/** Houve prática espiritual no dia? (A data muda à meia-noite e a vela apaga.) */
export const useSpiritualDone = (iso: string) => useSpiritualCount(iso) > 0
