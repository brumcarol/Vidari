import { useState } from 'react'
import { todayISO } from '@/lib/format'
import { usePageViews, ViewsMenu, ViewTabs } from '../common/PageViews'
import { ForeignView } from './ForeignView'
import { NO_DATES } from './adapters'
import type { GItem } from './ItemViews'
import { allViewOptions, type AnyView } from './options'

type V = 'board' | AnyView

/**
 * Olho de visualizações numa página de coisas sem datas: a visão própria da página (id `board`, com o nome dela)
 * e todas as visões gerais do app, alimentadas pelos `GItem` da página.
 */
export function useItemViews(pageKey: string, ownLabel: string, ownHint: string, defaults: V[] = ['board', 'sheet', 'covercards']) {
  const [options] = useState(() => allViewOptions(['board'] as const, { board: ownHint }, { board: ownLabel }))
  const views = usePageViews(pageKey, pageKey, options, defaults)
  const [picked, setPicked] = useState<V | null>(null)
  const view: V = picked && views.enabled.includes(picked) ? picked : (views.enabled[0] ?? 'board')
  const tabs = <ViewTabs label={`Visualização: ${ownLabel}`} options={options} enabled={views.enabled} value={view} onChange={setPicked} />
  const menu = <ViewsMenu pageLabel={ownLabel} options={options} enabled={views.enabled} onToggle={views.toggle} />
  const foreign = (items: GItem[], newItem?: { title: string; create: (v: { title: string }) => void }) => (
    <ForeignView key={view} id={view} data={NO_DATES} today={todayISO()} options={views.optionsOf(view)} setOptions={(p) => views.setOptions(view, p)} items={items} newItem={newItem ? { ...newItem, withDate: false } : undefined} />
  )
  return { own: view === 'board', tabs, menu, foreign }
}
