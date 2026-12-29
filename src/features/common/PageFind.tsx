import { useState, type ReactNode } from 'react'
import { todayISO } from '@/lib/format'
import { matchesQuery } from '@/lib/search'
import type { CalendarData } from '@/domain/calendar'
import { ForeignView } from '../catalog/ForeignView'
import { allViewOptions, type AnyView } from '../catalog/options'
import { usePageViews, ViewsMenu, ViewTabs } from './PageViews'
import { SearchBox } from './SearchBox'

const OWN = ['summary'] as const
type HomeView = (typeof OWN)[number] | AnyView
const OPTIONS = allViewOptions<'summary'>(OWN)
const DEFAULTS: HomeView[] = ['summary', 'list', 'month']

export interface FindGroup {
  title: string
  items: { id: string; label: string; sub?: string | null; open: () => void }[]
}

/**
 * A barra de cima das páginas principais (29/12): as visões, a busca nas subpáginas, o olho e, do lado, a engrenagem e o lápis do painel.
 * No Resumo aparecem os blocos da página; nas outras visões, a rotina e as pendências dela.
 */
export function HomeFrame({ pageKey, label, data, groups, children }: { pageKey: string; label: string; data: CalendarData; /** onde a busca procura: cada subpágina com as suas coisas */ groups: FindGroup[]; children: (tools: HTMLElement | null) => ReactNode }) {
  const views = usePageViews<HomeView>(pageKey, 'tasks', OPTIONS, DEFAULTS)
  const [picked, setPicked] = useState<HomeView | null>(null)
  const view = picked && views.enabled.includes(picked) ? picked : (views.enabled[0] ?? 'summary')
  const [find, setFind] = useState('')
  const [tools, setTools] = useState<HTMLElement | null>(null)
  const q = find.trim()
  return (
    <>
      <div className="page-toolbar">
        <ViewTabs label={`Visualização: ${label}`} options={OPTIONS} enabled={views.enabled} value={view} onChange={setPicked} />
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <SearchBox className="tb-search" label={`Buscar em ${label}`} value={find} onChange={setFind} />
          <ViewsMenu pageLabel={label} options={OPTIONS} enabled={views.enabled} onToggle={views.toggle} onMove={views.move} />
          <span ref={setTools} className="contents" />
        </div>
      </div>
      {q ? <Results q={q} groups={groups} /> : view === 'summary' ? children(tools) : <ForeignView key={view} id={view} notionList={view === 'list'} data={data} today={todayISO()} options={views.optionsOf(view)} setOptions={(p) => views.setOptions(view, p)} />}
    </>
  )
}

function Results({ q, groups }: { q: string; groups: FindGroup[] }) {
  const found = groups.map((g) => ({ ...g, items: g.items.filter((i) => matchesQuery(`${i.label} ${i.sub ?? ''}`, q)) })).filter((g) => g.items.length)
  if (!found.length) return <p className="card m-0 text-sm text-muted">Nada encontrado para “{q}”.</p>
  return (
    <div className="esh-three" role="region" aria-label="Resultados da busca">
      {found.map((g) => (
        <section key={g.title} className="card" aria-label={g.title}>
          <h2 className="card-title">
            {g.title} <span className="card-count">{g.items.length}</span>
          </h2>
          <ul className="hs-list pg-pend">
            {g.items.slice(0, 12).map((i) => (
              <li key={i.id} className="hs-it">
                <button type="button" onClick={i.open}>
                  {i.label}
                </button>
                {i.sub && <small>{i.sub}</small>}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
