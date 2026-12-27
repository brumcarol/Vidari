import { create } from 'zustand'
import type { RoutineBlock } from './entities'

/**
 * Usos dos produtos pelo check (14/12, opção 1A): cada check de um cuidado de beleza conta 1 uso de cada produto dele,
 * sem perguntar; desmarcar tira esse uso. Fica fora das páginas da Beleza para valer em qualquer lugar onde o check
 * é dado (Rotina de beleza, Calendário, página inicial…). Quem grava é o `AutoUses`, montado no AppShell.
 */
export type UseEvent = { key: string; blockId: string; beautyTaskId?: string; houseTaskId?: string; date: string; delta: number }
export const useBeautyUses = create<{ queue: UseEvent[]; push: (e: Omit<UseEvent, 'key'>) => void; take: (key: string) => void }>((set) => ({
  queue: [],
  push: (e) => set((s) => ({ queue: [...s.queue, { ...e, key: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}` }] })),
  take: (key) => set((s) => ({ queue: s.queue.filter((x) => x.key !== key) })),
}))

/** Depois do check: quantas vezes mudou (1 ou −1; nas de várias vezes no dia, a diferença de vezes). */
export function usesAfterCheck(block: RoutineBlock | undefined, date: string, delta: number) {
  if (!delta) return
  if (block?.beautyTaskId) useBeautyUses.getState().push({ blockId: block.id, beautyTaskId: block.beautyTaskId, date, delta })
  // tarefa da casa: os produtos do Estoque dela (quem desconta é o `HouseAutoUses`)
  else if (block?.houseTaskId) useBeautyUses.getState().push({ blockId: block.id, houseTaskId: block.houseTaskId, date, delta })
}
