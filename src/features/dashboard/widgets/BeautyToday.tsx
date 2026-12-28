import { inBeautyBlock, useRoutineForDay } from '@/domain/day'
import { todayISO } from '@/lib/format'

/** As atividades da rotina com o pilar Beleza que caem hoje, para o número da Beleza (elas ficam só no bloco Beleza, não na Rotina geral). */
export function useBeautyToday() {
  const today = todayISO()
  const { items } = useRoutineForDay(today)
  const list = items.filter((i) => inBeautyBlock(i.block))
  return { today, items: list, count: list.length }
}
