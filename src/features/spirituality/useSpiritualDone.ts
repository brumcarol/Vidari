import { useRoutineForDay, useSpiritualForDay } from '@/domain/day'

/** Houve prática espiritual no dia? Conexão registrada ou atividade espiritual da rotina feita. (A data muda à meia-noite e a vela apaga.) */
export function useSpiritualDone(iso: string) {
  const { items: connections } = useSpiritualForDay(iso)
  const { items: routine } = useRoutineForDay(iso)
  return connections.length > 0 || routine.some((r) => r.block.spiritual && !!r.log?.done)
}
