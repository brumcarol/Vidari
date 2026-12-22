import { create } from 'zustand'
import type { PillarKey } from '@/domain/pillars'
import type { WeekSource } from './WeekPlanner'
import { useMiniWeek } from './weekSources'

/** A janela de mini rotina: sem `id`, cria uma nova (já no pilar da página, se vier). */
export const useMiniDialog = create<{ target: { id?: string; pillar?: PillarKey } | null; open: (t?: { id?: string; pillar?: PillarKey }) => void; close: () => void }>((set) => ({
  target: null,
  open: (t) => set({ target: t ?? {} }),
  close: () => set({ target: null }),
}))

/** O quadro “Mini rotinas” do Montar a rotina (geral, Casa e Beleza): “+ Nova” e o lápis abrem a janela. */
export function useMiniBox(pillar?: PillarKey): WeekSource {
  const open = useMiniDialog((s) => s.open)
  const week = useMiniWeek('#8a5a9e')
  return { ...week, box: true, onNew: () => open({ pillar }), items: week.items.map((i) => ({ ...i, onEdit: () => open({ id: i.id }) })) }
}
