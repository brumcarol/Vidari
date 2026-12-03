import { useCollection } from '@/data/hooks'
import { getAdapter } from '@/data'
import { useQueryClient } from '@tanstack/react-query'
import { DEFAULT_LAYOUT, WIDGETS } from './registry'
import type { WidgetPlacement } from './types'

/** Layout salvo do Dashboard, completado com blocos novos que ainda não existiam no layout. */
export function useDashboardLayout() {
  const qc = useQueryClient()
  const q = useCollection('dashboard_layouts')
  const saved = q.data?.[0]
  const base = saved?.widgets ?? DEFAULT_LAYOUT
  const known = new Set(base.map((w) => w.widgetId))
  const widgets: WidgetPlacement[] = [
    ...base.filter((w) => WIDGETS.some((d) => d.id === w.widgetId)),
    ...WIDGETS.filter((d) => !known.has(d.id)).map((d) => ({ widgetId: d.id, visible: true, size: 'md' as const })),
  ]
  const save = async (next: WidgetPlacement[]) => {
    const db = getAdapter()
    if (saved) await db.update('dashboard_layouts', saved.id, { widgets: next })
    else await db.insert('dashboard_layouts', { name: 'Principal', widgets: next })
    await qc.invalidateQueries({ queryKey: ['dashboard_layouts'] })
  }
  return { widgets, save, isLoading: q.isLoading }
}
