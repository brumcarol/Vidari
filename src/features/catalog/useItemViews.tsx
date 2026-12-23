import { useState } from 'react'
import { todayISO } from '@/lib/format'
import { usePageViews, ViewsMenu, ViewTabs } from '../common/PageViews'
import { ForeignView } from './ForeignView'
import { MyOrderScope, useMyOrder } from '../common/MyOrder'
import { NO_DATES } from './adapters'
import type { GItem } from './ItemViews'
import { allViewOptions, type AnyView } from './options'
import type { ViewTypeId } from '@/views/types'

type V = AnyView | ViewTypeId
/** Mais visões próprias da página, além da `board` (ex.: Sons tem Mesa de som e Prateleiras). Elas vêm antes da `board` na régua. */
export type OwnView = { id: ViewTypeId; label?: string; hint?: string; /** vem depois da `board` na régua */ after?: boolean }

/**
 * Olho de visualizações numa página de coisas sem datas: a visão própria da página (id `board`, com o nome dela)
 * e todas as visões gerais do app, alimentadas pelos `GItem` da página.
 */
export function useItemViews(pageKey: string, ownLabel: string, ownHint: string, defaults: V[] = ['board', 'sheet', 'covercards'], extra: OwnView[] = [], withForm = false, /** a chave das abas, quando elas precisam recomeçar sem perder a “Minha ordem” (que fica em `pageKey`) */ viewsKey = pageKey) {
  const [options] = useState(() =>
    allViewOptions<ViewTypeId>(
      [...extra.filter((e) => !e.after).map((e) => e.id), 'board', ...extra.filter((e) => e.after).map((e) => e.id)],
      { board: ownHint, ...Object.fromEntries(extra.filter((e) => e.hint).map((e) => [e.id, e.hint])) },
      { board: ownLabel, ...Object.fromEntries(extra.filter((e) => e.label).map((e) => [e.id, e.label])) },
      { things: true, form: withForm },
    ),
  )
  const views = usePageViews(viewsKey, viewsKey, options, defaults, viewsKey === pageKey ? undefined : pageKey)
  // “Minha ordem”: a ordem arrastada pelo ⋮⋮ vale nas visões gerais e nas próprias (use `order.apply`)
  const order = useMyOrder(pageKey)
  const [picked, setPicked] = useState<V | null>(null)
  const view: V = picked && views.enabled.includes(picked) ? picked : (views.enabled[0] ?? 'board')
  const tabs = <ViewTabs label={`Visualização: ${ownLabel}`} options={options} enabled={views.enabled} value={view} onChange={setPicked} />
  const menu = <ViewsMenu pageLabel={ownLabel} options={options} enabled={views.enabled} onToggle={views.toggle} onMove={views.move} />
  const foreign = (items: GItem[], newItem?: { title: string; create: (v: { title: string }) => void }) => (
    <MyOrderScope order={order}>
      <ForeignView key={view} id={view} data={NO_DATES} today={todayISO()} options={views.optionsOf(view)} setOptions={(p) => views.setOptions(view, p)} items={order.apply(items, (i) => i.key)} newItem={newItem ? { ...newItem, withDate: false } : undefined} />
    </MyOrderScope>
  )
  const ownIds = new Set<ViewTypeId>(['board', ...extra.map((e) => e.id)])
  return { own: ownIds.has(view), view, tabs, menu, foreign, order }
}
