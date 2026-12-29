import type { DayPeriod } from '@/domain/entities'
import { enqueue } from '@/data/write-queue'
import type { CalendarData } from '@/domain/calendar'
import { DAY_PERIODS_FALLBACK, type DayMove, type DayPeriodPrefs } from '@/domain/day-order'
import { nowISO } from '@/lib/id'
import { usePreference } from '../prefs/usePreference'

/**
 * Período e lugar escolhidos (arrastando) para o que não tem horário. Da Casa, o período muda o "quando" da própria tarefa do Catálogo;
 * do resto (rotina, pendência), fica guardado na preferência 'dia-periodos'. O lugar entre as com horário fica em `after`.
 */
export function useDayPeriods() {
  const { value, save } = usePreference<DayPeriodPrefs>('dia-periodos', DAY_PERIODS_FALLBACK)
  const after = value.after ?? {}
  const apply = (m: DayMove, data: CalendarData) => {
    const now = nowISO()
    const items = { ...value.items }
    const nextAfter = { ...after }
    if (m.slot) {
      const house = m.item.kind === 'routine' ? data.routine.find((b) => b.id === m.item.id)?.houseTaskId : null
      if (house) {
        enqueue('house_tasks', 'update', house, { period: m.slot === 'sem' ? null : m.slot, updatedAt: now })
        delete items[m.item.key]
      } else if (m.slot === 'sem') delete items[m.item.key]
      else items[m.item.key] = m.slot
    }
    if (m.anchor) nextAfter[m.item.key] = m.anchor
    else delete nextAfter[m.item.key]
    if (m.slot || (after[m.item.key] ?? null) !== m.anchor) save({ items, after: nextAfter })
    for (const p of m.positions) enqueue(p.item.kind === 'task' ? 'tasks' : 'routine_blocks', 'update', p.item.id, { position: p.position, updatedAt: now })
  }
  /** muda o turno de várias coisas de uma vez (null = tira a escolha) */
  const assign = (next: Record<string, DayPeriod | null>) => {
    const items = { ...value.items }
    for (const [k, v] of Object.entries(next)) if (v) items[k] = v
      else delete items[k]
    save({ items, after })
  }
  return { items: value.items, after, apply, assign }
}
