import { useCollection } from '@/data/hooks'
import { useRoutineForDay, useSpiritualForDay } from '@/domain/day'

/** Houve prática espiritual no dia? Conexão registrada, prática do Livro das Sombras realizada, celebração vivida ou atividade espiritual da rotina feita. (A data muda à meia-noite e a vela apaga.) */
export function useSpiritualDone(iso: string) {
  const { items: connections } = useSpiritualForDay(iso)
  const { items: routine } = useRoutineForDay(iso)
  const records = useCollection('spirit_records').data ?? []
  return records.some((r) => r.done && r.date === iso && (r.kind === 'realizacao' || r.kind === 'ano')) || connections.length > 0 || routine.some((r) => r.block.spiritual && !!r.log?.done)
}
