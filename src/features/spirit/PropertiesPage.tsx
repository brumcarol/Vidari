import { useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { ArrowLeft, Plus } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { Button } from '@/design-system/components'
import type { SpiritNode } from '@/domain/entities'
import { CAMPOS_PROPRIEDADE, makeFields } from '@/domain/spirit-catalog'
import { nodeRoute } from '@/domain/spirit'
import { PageHeader } from '../common/PageHeader'
import { ViewTabs } from '../common/PageViews'
import { useSpirit, useSpiritActions, useSpiritSearch } from './data'
import { NodeView } from './NodeView'
import { Heading, Loading, NodeRow, WRAP } from './ui'

const PARTS = [{ id: 'propriedades', label: 'Propriedades mágicas' }, { id: 'tipos', label: 'Tipos de prática' }]

/** Os dois catálogos: a página de cada um junta sozinha tudo o que se liga a ele. */
export function PropertiesPage() {
  const data = useSpirit()
  const actions = useSpiritActions(data)
  const [search, go] = useSpiritSearch()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const part = search.parte === 'tipos' ? 'tipos' : 'propriedades'
  const kind = part === 'tipos' ? 'tipo' : 'propriedade'
  const list = data.of(kind)
  const cur = search.p ? data.byId.get(search.p) : undefined
  const open = (n: SpiritNode) => (n.book === 'catalogo' ? (go({ parte: n.kind === 'tipo' ? 'tipos' : 'propriedades', p: n.id }), window.scrollTo({ top: 0 })) : void navigate(nodeRoute(n) as never))
  const add = () => {
    if (!name.trim()) return
    actions.add({ book: 'catalogo', kind, title: name.trim(), fields: kind === 'propriedade' ? makeFields(CAMPOS_PROPRIEDADE) : [] })
    setName('')
  }
  const count = (id: string) => data.nodes.filter((n) => n.kind !== 'modelo' && n.kind !== 'capitulo' && (n.propertyIds.includes(id) || n.typeId === id)).length
  return (
    <>
      <PageHeader page={pageByKey('propriedades-magicas')!} />
      <div className={WRAP}>
        <div className="page-toolbar">
          <ViewTabs label="Catálogos" options={PARTS as never} enabled={PARTS.map((p) => p.id)} value={part} onChange={(p) => go({ parte: p })} />
        </div>
        {data.loading ? (
          <Loading data={data} />
        ) : cur ? (
          <div className="sp-paper">
            <button type="button" className="sb-back is-dark" onClick={() => go({ parte: part })}>
              <ArrowLeft aria-hidden /> {PARTS.find((p) => p.id === part)!.label}
            </button>
            <NodeView key={cur.id} n={cur} data={data} actions={actions} onOpen={open} onGone={() => go({ parte: part })} recordId={search.r} onRecord={(r) => go({ parte: part, p: cur.id, ...(r ? { r } : {}) }, true)} />
          </div>
        ) : (
          <section aria-label={PARTS.find((p) => p.id === part)!.label}>
            <Heading title={PARTS.find((p) => p.id === part)!.label} count={list.length} />
            <ul className="sp-list is-3">
              {list.map((n) => (
                <NodeRow key={n.id} n={{ ...n, icon: n.icon ?? '✦' }} data={data} onOpen={() => open(n)} sub={`${count(n.id)} ${count(n.id) === 1 ? 'ligado' : 'ligados'}`} />
              ))}
            </ul>
            <div className="sp-ask">
              <input className="input" aria-label={kind === 'tipo' ? 'Novo tipo' : 'Nova propriedade'} placeholder={kind === 'tipo' ? 'novo tipo de prática' : 'nova propriedade'} maxLength={200} value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), add())} />
              <Button type="button" onClick={add}>
                <Plus aria-hidden /> Acrescentar
              </Button>
            </div>
          </section>
        )}
      </div>
    </>
  )
}
