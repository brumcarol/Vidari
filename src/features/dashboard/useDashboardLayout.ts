import { useCollection, useInsert, useUpdate } from '@/data/hooks'
import { DEFAULT_LAYOUT, WIDGETS } from './registry'
import type { WidgetPlacement } from './types'

/** Layout salvo do Dashboard, completado com blocos novos que ainda não existiam no layout. */
export function useDashboardLayout() {
  const q = useCollection('dashboard_layouts')
  const insert = useInsert('dashboard_layouts')
  const update = useUpdate('dashboard_layouts')
  const saved = q.data?.[0]
  const base = saved?.widgets ?? DEFAULT_LAYOUT
  const known = new Set(base.map((w) => w.widgetId))
  const widgets: WidgetPlacement[] = [
    ...base.filter((w) => WIDGETS.some((d) => d.id === w.widgetId)),
    ...WIDGETS.filter((d) => !known.has(d.id)).map((d) => ({ widgetId: d.id, visible: true, size: 'md' as const })),
  ]
  const save = (next: WidgetPlacement[]) => {
    if (saved) update.mutate({ id: saved.id, patch: { widgets: next } })
    else insert.mutate({ name: 'Principal', widgets: next })
  }
  return { widgets, save, isLoading: q.isLoading }
}
