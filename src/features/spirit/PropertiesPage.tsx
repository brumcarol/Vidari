import { useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { Plus } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { Button } from '@/design-system/components'
import { CAMPOS_PROPRIEDADE, makeFields } from '@/domain/spirit-catalog'
import { nodeRoute } from '@/domain/spirit'
import { lookOf } from '@/domain/property'
import { matchesQuery } from '@/lib/search'
import { PageHeader } from '../common/PageHeader'
import { ViewTabs } from '../common/PageViews'
import { SearchBox } from '../common/SearchBox'
import { CapLinksFor } from './CapLinksFor'
import { useSpirit, useSpiritActions, useSpiritSearch, type SpiritActions, type SpiritData } from './data'
import { linkedTo, PropertyMark, PropertySheet, type Area } from './PropertySheet'
import { Loading, WRAP } from './ui'

const PARTS = [{ id: 'propriedades', label: 'Propriedades mágicas' }, { id: 'tipos', label: 'Tipos de prática' }]

/** Os dois catálogos, com o que é das duas tradições. */
export function PropertiesPage() {
  const data = useSpirit()
  const actions = useSpiritActions(data)
  const [search] = useSpiritSearch()
  const part = search.parte === 'tipos' ? 'tipos' : 'propriedades'
  return (
    <>
      <PageHeader page={pageByKey('propriedades-magicas')!} />
      <div className={WRAP}>
        {data.loading ? <Loading data={data} /> : <Properties kind={part === 'tipos' ? 'tipo' : 'propriedade'} part={part} data={data} actions={actions} tabs />}
      </div>
    </>
  )
}

/** A mesma lista serve à página geral, à de Bruxaria e à de Pombagira: muda o que cada folha mostra ligado. */
export function Properties({ kind, part, area, data, actions, tabs }: { /** as duas abas em cima */ tabs?: boolean;  kind: 'propriedade' | 'tipo'; part: string; area?: Area; data: SpiritData; actions: SpiritActions }) {
  const [search, go] = useSpiritSearch()
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  const [name, setName] = useState<string | null>(null)
  const list = data.of(kind)
  const cur = search.p ? data.byId.get(search.p) : undefined
  const open = (id: string) => (go({ parte: part, p: id }), window.scrollTo({ top: 0 }))
  const add = () => {
    if (name?.trim()) open(actions.add({ book: 'catalogo', kind, title: name.trim(), fields: kind === 'propriedade' ? makeFields(CAMPOS_PROPRIEDADE) : [] }))
    setName(null)
  }
  if (cur) return <CapLinksFor data={data} book={`${area ?? 'bruxaria'}-grimorio`} id={cur.id} onOpen={(n) => void navigate(nodeRoute(n) as never)}><PropertySheet key={cur.id} n={cur} list={list} area={area} data={data} actions={actions} tab={search.v} onTab={(v) => go({ parte: part, p: cur.id, v }, true)} onOpen={(n) => open(n.id)} onBack={() => go({ parte: part })} /></CapLinksFor>
  const what = kind === 'tipo' ? 'Tipo' : 'Propriedade'
  return (
    <>
    {tabs && (
      <div className="page-toolbar">
        <ViewTabs label="Catálogos" options={PARTS as never} enabled={PARTS.map((p) => p.id)} value={part} onChange={(p) => go({ parte: p })} />
      </div>
    )}
    <section aria-label={PARTS.find((p) => p.id === (kind === 'tipo' ? 'tipos' : 'propriedades'))!.label} className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="st-find">
          <SearchBox className="tb-search" label={kind === 'tipo' ? 'Buscar tipos' : 'Buscar propriedades'} value={q} onChange={setQ} />
          <Button onClick={() => setName('')}>
            <Plus aria-hidden /> {what}
          </Button>
        </span>
      </div>
      {name !== null && (
        <form className="flex gap-2" onSubmit={(e) => (e.preventDefault(), add())}>
          <input autoFocus className="input" aria-label={kind === 'tipo' ? 'Novo tipo' : 'Nova propriedade'} placeholder="Nome" maxLength={200} value={name} onChange={(e) => setName(e.target.value)} />
          <Button type="submit">Pôr</Button>
        </form>
      )}
      <ul className="props">
        {list.filter((n) => !q.trim() || matchesQuery(n.title, q)).map((n) => {
          const l = linkedTo(n, data, area)
          const total = l.shadows.length + l.grimoire.length
          return (
            <li key={n.id}>
              <button type="button" onClick={() => open(n.id)} style={{ '--c': lookOf(n).color } as React.CSSProperties}>
                <PropertyMark n={n} className="props-i" />
                <span>
                  <b>{n.title}</b>
                  <small>{total ? `${total} ${total === 1 ? 'ligada' : 'ligadas'}` : 'nada ligado'}</small>
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </section>
    </>
  )
}
