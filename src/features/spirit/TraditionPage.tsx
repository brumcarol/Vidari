import { useEffect, useState } from 'react'
import { Navigate, useNavigate, useRouterState } from '@tanstack/react-router'
import { PAGES, pageByKey } from '@/config/navigation'
import type { SpiritNode } from '@/domain/entities'
import type { SpiritArea } from '@/domain/practices'
import { nodeRoute } from '@/domain/spirit'
import { PageHeader } from '../common/PageHeader'
import { SpiritPlanner } from './SpiritPlanner'
import { useSpirit, useSpiritActions, useSpiritSearch } from './data'
import { PracticeCatalog } from './Practices'
import { Properties } from './PropertiesPage'
import { PombagiraHome, WitchHome } from './SpiritHome'
import { SpiritLibrary } from './SpiritLibrary'
import { BookStudies } from './StudyBoard'
import { Loading, WRAP } from './ui'

/** Os endereços antigos (?parte=estudos, biblioteca e rotina) levam para as páginas que nasceram deles. */
const OLD: Record<string, string> = { estudos: 'estudos', biblioteca: 'biblioteca', rotina: 'praticas' }
export const WitchPage = () => <Tradition area="bruxaria" />
export const PombagiraPage = () => <Tradition area="pombagira" />
function Tradition({ area }: { area: SpiritArea }) {
  const [search] = useSpiritSearch()
  const to = OLD[search.parte ?? '']
  if (to) return <Navigate to={pageByKey(`${area}-${to}`)!.path as never} replace />
  return area === 'bruxaria' ? <WitchHome /> : <PombagiraHome />
}

/** As partes de Bruxaria e de Pombagira, e as que valem para as duas: a página é descoberta pelo endereço. */
export function TraditionPart() {
  const path = useRouterState({ select: (s) => s.location.pathname }).replace(/\/$/, '')
  // na saída da página o endereço já é outro: fica a última
  const [page, setPage] = useState(() => PAGES.find((p) => p.path === path)!)
  const here = PAGES.find((p) => p.path === path)
  if (here && here !== page && here.path.startsWith('/pilares/espiritualidade/') && /-(estudos|biblioteca|praticas|montar|propriedades)$/.test(here.key)) setPage(here)
  const [head, part] = page.key.split('-') as [SpiritArea | 'espiritual', string]
  const area = head === 'espiritual' ? undefined : head
  const data = useSpirit()
  const actions = useSpiritActions(data)
  const [search] = useSpiritSearch()
  const navigate = useNavigate()
  useEffect(() => void window.scrollTo({ top: 0 }), [page.key])
  const open = (n: SpiritNode) => void navigate(nodeRoute(n) as never)
  return (
    <>
      <PageHeader page={page} />
      <div className={`${WRAP} sp-area${area ? ` is-${area}` : ''}`}>
        {data.loading ? (
          <Loading data={data} />
        ) : part === 'estudos' ? (
          <BookStudies area={area!} data={data} actions={actions} onOpen={open} />
        ) : part === 'biblioteca' ? (
          <SpiritLibrary area={area} data={data} />
        ) : part === 'praticas' ? (
          <PracticeCatalog area={area} data={data} actions={actions} montar={pageByKey(`${head}-montar`)!.path} />
        ) : part === 'montar' ? (
          <SpiritPlanner area={area} data={data} />
        ) : (
          <Properties kind={search.parte === 'tipos' ? 'tipo' : 'propriedade'} part={search.parte === 'tipos' ? 'tipos' : 'propriedades'} area={area} data={data} actions={actions} tabs />
        )}
      </div>
    </>
  )
}
