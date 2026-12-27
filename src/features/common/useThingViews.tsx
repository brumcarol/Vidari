import { useState } from 'react'
import { todayISO } from '@/lib/format'
import type { GItem } from '../catalog/ItemViews'
import { NO_DATES } from '../catalog/adapters'
import { ForeignView } from '../catalog/ForeignView'
import { allViewOptions, type AnyView } from '../catalog/options'
import { usePageViews, ViewsMenu, ViewTabs } from './PageViews'

/** O jeito próprio da página (“cards”) mais todas as visualizações do app, com a régua e o olho (27/12). */
export function useThingViews(pageKey: string, label: string, cardsHint: string) {
  const [options] = useState(() => allViewOptions<'cards'>(['cards'], { cards: cardsHint }, { cards: 'Cartões' }, { things: true }))
  const views = usePageViews(pageKey, pageKey, options, ['cards', 'list', 'sheet'] as ('cards' | AnyView)[])
  const [picked, setPicked] = useState<'cards' | AnyView | null>(null)
  const view = picked && views.enabled.includes(picked) ? picked : (views.enabled[0] ?? 'cards')
  return {
    view,
    tabs: <ViewTabs label={`Visualização: ${label}`} options={options} enabled={views.enabled} value={view} onChange={setPicked} />,
    menu: <ViewsMenu pageLabel={label} options={options} enabled={views.enabled} onToggle={views.toggle} onMove={views.move} />,
    body: (items: GItem[]) => <ForeignView key={view} id={view as AnyView} data={NO_DATES} today={todayISO()} options={views.optionsOf(view)} setOptions={(p) => views.setOptions(view, p)} items={items} />,
  }
}
