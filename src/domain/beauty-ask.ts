import { create } from 'zustand'
import type { RoutineBlock } from './entities'

/**
 * Pergunta "Registrar o uso destes produtos?" (14/12, opção 2a): ao dar check numa tarefa de beleza ou numa etapa
 * de rotina ligada a um cuidado, abre a janelinha com os produtos do cuidado já marcados. Fica fora das páginas
 * da Beleza para funcionar em qualquer lugar onde o check é dado (Rotina, Calendário, página inicial…).
 */
export type UseAsk = { blockId: string; date: string; careIds: string[]; beautyTaskId?: string | null }
export const useBeautyAsk = create<{ ask: UseAsk | null; open: (a: UseAsk) => void; close: () => void }>((set) => ({
  ask: null,
  open: (ask) => set({ ask }),
  close: () => set({ ask: null }),
}))

/**
 * Depois do check: decide se pergunta. `before`/`after` são as etapas feitas antes e depois.
 * Check da atividade inteira: o cuidado da tarefa e os das etapas que ainda não estavam feitas.
 * Check de uma etapa: só o cuidado dessa etapa.
 */
export function askAfterCheck(block: RoutineBlock | undefined, date: string, done: boolean, before: string[], after: string[] | undefined) {
  if (!block || !done) return
  const isBeauty = !!block.beautyTaskId || block.pillar === 'beleza' || !!block.steps?.some((s) => s.careId)
  if (!isBeauty) return
  const steps = block.steps ?? []
  const fresh = after ? after.filter((k) => !before.includes(k)) : steps.map((s) => s.id).filter((k) => !before.includes(k))
  const careIds = steps.filter((s) => s.careId && fresh.includes(s.id)).map((s) => s.careId!)
  // tarefa de beleza: as etapas vêm do cuidado da tarefa (a janelinha acha o cuidado pela tarefa)
  if (!careIds.length && !block.beautyTaskId) return
  useBeautyAsk.getState().open({ blockId: block.id, date, careIds: [...new Set(careIds)], beautyTaskId: after ? null : (block.beautyTaskId ?? null) })
}
