import { useCollection, useInsert, useUpdate } from '@/data/hooks'
import { DEFAULT_LAYOUT, WIDGETS } from './registry'
import { WIDGET_SIZES, type WidgetPlacement, type WidgetSize } from './types'

/** Largura efetiva de um bloco: a escolhida pela usuária ou a padrão do registro. */
export function sizeOf(w: WidgetPlacement): WidgetSize {
  return (WIDGET_SIZES as string[]).includes(w.size) ? (w.size as WidgetSize) : (WIDGETS.find((d) => d.id === w.widgetId)?.width ?? 'half')
}

/**
 * Layout salvo do Dashboard.
 * Layouts salvos antes da reorganização (sem o mini calendário) passam a usar
 * a nova ordem padrão, preservando quais blocos estavam ocultos.
 */
export function resolveLayout(saved: WidgetPlacement[] | undefined): WidgetPlacement[] {
  if (!saved) return DEFAULT_LAYOUT
  const isLegacy = !saved.some((w) => w.widgetId === 'minicalendario')
  // layouts da 1ª versão de teste (ainda com "Próximos acontecimentos") voltam a mostrar o resumo dos pilares
  const fromFirstPreview = saved.some((w) => w.widgetId === 'proximos')
  const base0 = isLegacy ? DEFAULT_LAYOUT.map((d) => ({ ...d, visible: saved.find((w) => w.widgetId === d.widgetId)?.visible ?? d.visible })) : saved.map((w) => ({ ...w, size: sizeOf(w) }))
  const base = fromFirstPreview ? base0.map((w) => (w.widgetId === 'pilares' ? { ...w, visible: true, size: 'wide' as const } : w)) : base0
  const known = new Set(base.map((w) => w.widgetId))
  return [
    ...base.filter((w) => WIDGETS.some((d) => d.id === w.widgetId)),
    ...WIDGETS.filter((d) => !known.has(d.id)).map((d) => ({ widgetId: d.id, visible: true, size: d.width })),
  ]
}

export function useDashboardLayout() {
  const q = useCollection('dashboard_layouts')
  const insert = useInsert('dashboard_layouts')
  const update = useUpdate('dashboard_layouts')
  const saved = q.data?.[0]
  const widgets = resolveLayout(saved?.widgets)
  const save = (next: WidgetPlacement[]) => {
    if (saved) update.mutate({ id: saved.id, patch: { widgets: next } })
    else insert.mutate({ name: 'Principal', widgets: next })
  }
  return { widgets, save, isLoading: q.isLoading }
}
